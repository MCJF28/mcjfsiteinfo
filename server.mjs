// mcjf-status —— mcjf.site 的旁路状态页
//
// 放在和主站完全无关的地方（Infrlo 免费档），只做一件事：
// 主站或网盘打不开的时候，让你能判断是"哪一层"出问题。
//
// 形态：按时间轴组织的状态页
//   · 每个目标一行，横向 24 小时时间轴（15 分钟一格，共 96 格）
//   · 下方按时间倒序的事件流：谁在几点从什么状态变成什么状态
//   · 数据落盘到 ./data/state.json，容器重启后时间轴不会重置
//
// 设计约束（都是为了它自己别跟着挂）：
//   1. 零依赖，只用 Node 内置模块；
//   2. 页面完全自包含（见 page.mjs），不引用任何外部 CSS / JS / 字体 / 图片；
//   3. 对监控目标只发 GET 探测，不写任何远端数据；唯一的出站写入是"告警通知"发到你自己的 Webhook；
//   4. 连续失败 2 次才算 down，避免抖动误报；
//   5. 落盘失败不影响服务（退回纯内存）。
//
// 环境变量：
//   PORT            平台注入；未注入时默认 5000（Infrlo 的反代指向 0.0.0.0:5000）
//   PROBE_INTERVAL  探测间隔秒，默认 60
//   TIMEOUT_MS      单次探测超时，默认 8000
//   TARGETS_JSON    覆盖默认目标（JSON 数组，见下方 DEFAULTS 结构）
//   PAGE_TITLE      页面标题，默认 "MCJF 状态"
//   PUBLIC          "0" 时不显示各目标的内部备注
//   DATA_FILE       状态落盘路径，默认 ./data/state.json；设为 "" 关闭落盘
//   RECHECK_MS      某目标首次探测失败后，隔多少毫秒再确认一次，默认 15000（0 关闭）
//   告警相关（NOTIFY_WEBHOOK / ADMIN_TOKEN 等）见 notify.mjs 顶部注释

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { renderHtml } from './page.mjs';
import { notify, notifyConfig, notifyTest, adminOk } from './notify.mjs';

const PORT = Number(process.env.PORT || 5000); // Infrlo 把外部流量转到 0.0.0.0:5000
const INTERVAL = Math.max(15, Number(process.env.PROBE_INTERVAL || 60)) * 1000;
const RECHECK_MS = Math.max(0, Number(process.env.RECHECK_MS ?? 15000));
const TIMEOUT = Math.max(1000, Number(process.env.TIMEOUT_MS || 8000));
const TITLE = process.env.PAGE_TITLE || 'MCJF 状态';
const SHOW_NOTE = process.env.PUBLIC !== '0';
const DATA_FILE = process.env.DATA_FILE === '' ? '' : (process.env.DATA_FILE || path.join(process.cwd(), 'data', 'state.json'));

const BUCKET_MS = 15 * 60 * 1000; // 时间轴一格 15 分钟
const WINDOW_MS = 24 * 3600 * 1000; // 时间轴长度 24 小时
const BUCKETS = Math.round(WINDOW_MS / BUCKET_MS); // 96 格
const MAX_EVENTS = 120;

const LABEL = { up: '正常', warn: '异常', down: '不可用', unknown: '待探测' };

/** 同 group 的目标在页面上会折叠成一行，点击才展开明细。 */
const SITE_GROUP = 'MCJF 站点';

/**
 * 默认监控目标。expect 里列出的状态码都算"通"；link 是页面"进入"按钮跳转地址（留空则不显示按钮）。
 * 域名清单来自 Cloudflare API 实查（DNS 记录 + Pages 自定义域），已逐个探测确认可用：
 *   主站 mcjfsite11 绑了 6 个域名，全部指向同一份产物；
 *   vpn.mcjf.site → mcjf-locate2.pages.dev；netdisk → Tunnel；mail → Workers 自定义域。
 * 有意不监控：netdisk.mcjf.us.ci / netdisk.mcjfgo.cc.cd（Tunnel 只绑了 mcjf.site，本来就是 530）、
 * 2.mcjf.cc.cd（未开代理的旧 CNAME，522）、relay.mcjf.site（用户已要求换成 VPN）。
 */
const DEFAULTS = [
  { id: 'site', name: 'mcjf.site', url: 'https://mcjf.site/', expect: [200], group: SITE_GROUP, note: '主域名', link: 'https://mcjf.site/' },
  { id: 'site-2', name: 'mcjf1.us.ci', url: 'https://mcjf1.us.ci/', expect: [200], group: SITE_GROUP, note: '备用域名', link: 'https://mcjf1.us.ci/' },
  { id: 'site-3', name: 'mcjf.us.ci', url: 'https://mcjf.us.ci/', expect: [200], group: SITE_GROUP, note: '备用域名', link: 'https://mcjf.us.ci/' },
  { id: 'site-4', name: 'mcjf.cc.cd', url: 'https://mcjf.cc.cd/', expect: [200], group: SITE_GROUP, note: '备用域名', link: 'https://mcjf.cc.cd/' },
  { id: 'site-5', name: 'mcjf.ccwu.cc', url: 'https://mcjf.ccwu.cc/', expect: [200], group: SITE_GROUP, note: '备用域名', link: 'https://mcjf.ccwu.cc/' },
  { id: 'site-6', name: 'mcjfgo.cc.cd', url: 'https://mcjfgo.cc.cd/', expect: [200], group: SITE_GROUP, note: '备用域名', link: 'https://mcjfgo.cc.cd/' },
  { id: 'forum', name: '论坛', url: 'https://mcjf.site/mcjf/forum/', expect: [200], note: '主站内的路由', link: 'https://mcjf.site/mcjf/forum/' },
  { id: 'netdisk', name: '网盘', url: 'https://netdisk.mcjf.site/', expect: [200, 301, 302, 401], note: 'Cloudflare Tunnel', link: 'https://netdisk.mcjf.site/' },
  { id: 'vpn', name: 'VPN', url: 'https://vpn.mcjf.site/', expect: [200], note: '独立 Pages 项目 mcjf-locate2', link: 'https://vpn.mcjf.site/' },
  { id: 'mail', name: '邮箱', url: 'https://mail.mcjf.site/', expect: [200], note: 'Workers 自定义域', link: 'https://mail.mcjf.site/' },
  { id: 'live', name: '直播流', url: 'https://live.mcjf.site/', expect: [200], note: 'mcjf-live · 纯文本端点', link: '' },
  { id: 'b2', name: 'B2 存储', url: 'https://s3.us-west-004.backblazeb2.com/MCJFblog/', expect: [200, 403], note: '403 也算通（未带签名）', link: '' },
];

function loadTargets() {
  const raw = (process.env.TARGETS_JSON || '').trim();
  if (!raw) return DEFAULTS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.length) throw new Error('empty');
    return parsed.map((t, i) => ({
      id: t.id || 'target-' + i,
      name: t.name || t.url,
      url: t.url,
      expect: Array.isArray(t.expect) && t.expect.length ? t.expect : [200],
      note: t.note || '',
      link: typeof t.link === 'string' ? t.link : '',
      group: typeof t.group === 'string' ? t.group : '',
    }));
  } catch (err) {
    console.warn('[status] TARGETS_JSON 解析失败，回退默认目标：' + err.message);
    return DEFAULTS;
  }
}

const TARGETS = loadTargets();

/** 每个目标：时间轴桶（按 15 分钟聚合）+ 当前状态 + 连续失败数 */
const state = new Map(
  TARGETS.map((t) => [
    t.id,
    {
      target: t,
      buckets: new Map(), // key: 桶起点毫秒 → { ok, total, sumMs }
      status: 'unknown',
      consecutiveFails: 0,
      lastError: '',
      code: 0,
      ms: null,
      checkedAt: 0,
      checking: false,
      downSince: 0, // 本次故障开始时间（进入 warn/down 的时刻），用于算中断时长
    },
  ]),
);

/** 事件流：状态发生变化时才写一条 */
const events = [];

let recheckTimer = null;
/** 某目标刚失败一次时，提前补一轮探测，把"确认宕机"从 1 分钟缩到十几秒 */
function scheduleRecheck() {
  if (!RECHECK_MS || recheckTimer) return;
  const need = [...state.values()].some((s) => s.consecutiveFails >= 1 && s.status !== 'down');
  if (!need) return;
  recheckTimer = setTimeout(() => {
    recheckTimer = null;
    runChecks().catch((e) => console.warn('[status] 复检出错：' + e.message));
  }, RECHECK_MS).unref?.();
}

/* ------------------------------------------------------------------ 落盘 */

let saveTimer = null;

function scheduleSave() {
  if (!DATA_FILE) return;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveNow();
  }, 5000).unref?.();
}

function saveNow() {
  if (!DATA_FILE) return;
  try {
    const payload = {
      savedAt: Date.now(),
      targets: {},
      events: events.slice(-MAX_EVENTS),
    };
    for (const [id, s] of state) {
      payload.targets[id] = {
        status: s.status,
        consecutiveFails: s.consecutiveFails,
        buckets: [...s.buckets.entries()].map(([t, b]) => [t, b.ok, b.total, b.sumMs]),
      };
    }
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(payload));
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.warn('[status] 落盘失败（继续走内存）：' + err.message);
  }
}

function loadSaved() {
  if (!DATA_FILE || !fs.existsSync(DATA_FILE)) return;
  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    const cutoff = Math.floor((Date.now() - WINDOW_MS) / BUCKET_MS) * BUCKET_MS;
    for (const [id, s] of state) {
      const saved = data.targets?.[id];
      if (!saved) continue;
      for (const [t, ok, total, sumMs] of saved.buckets || []) {
        if (t >= cutoff) s.buckets.set(t, { ok, total, sumMs });
      }
      s.consecutiveFails = saved.consecutiveFails || 0;
    }
    for (const e of data.events || []) {
      if (e && e.t >= Date.now() - WINDOW_MS) events.push(e);
    }
    console.log(`[status] 已恢复历史：${events.length} 条事件，桶 ${[...state.values()].reduce((n, s) => n + s.buckets.size, 0)} 个`);
  } catch (err) {
    console.warn('[status] 读取历史失败，按空状态启动：' + err.message);
  }
}

/* ------------------------------------------------------------------ 探测 */

async function probe(t) {
  const started = Date.now();
  try {
    const res = await fetch(t.url, {
      method: 'GET',
      redirect: 'manual',
      headers: { 'user-agent': 'mcjf-status/1.1 (+uptime check)', 'cache-control': 'no-cache' },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const ms = Date.now() - started;
    const ok = t.expect.includes(res.status);
    try {
      await res.body?.cancel();
    } catch {}
    return { ok, ms, code: res.status, err: ok ? '' : `HTTP ${res.status}` };
  } catch (err) {
    const ms = Date.now() - started;
    const name = err?.name === 'TimeoutError' || err?.name === 'AbortError' ? '超时' : '连接失败';
    return { ok: false, ms, code: 0, err: name + (err?.cause?.code ? ` (${err.cause.code})` : '') };
  }
}

function bucketOf(s, t) {
  const key = Math.floor(t / BUCKET_MS) * BUCKET_MS;
  let b = s.buckets.get(key);
  if (!b) {
    b = { ok: 0, total: 0, sumMs: 0 };
    s.buckets.set(key, b);
  }
  return b;
}

function pruneBuckets(s) {
  const cutoff = Math.floor((Date.now() - WINDOW_MS) / BUCKET_MS) * BUCKET_MS;
  for (const key of s.buckets.keys()) {
    if (key < cutoff) s.buckets.delete(key);
  }
}

/** 由单次结果推当前状态：连续 2 次失败才算 down */
function nextStatus(prev, ok, fails) {
  if (ok) return fails > 0 ? 'warn' : 'up';
  return fails >= 2 ? 'down' : 'warn';
}

/** 并发上限：目标变多以后串行会跑不完一轮（12 个 × 8s 最坏就超 60s 周期了） */
const CONCURRENCY = Math.max(1, Number(process.env.PROBE_CONCURRENCY || 6));

async function checkOne(s) {
  if (s.checking) return;
  s.checking = true;
  const r = await probe(s.target);
  s.checking = false;

  const t = Date.now();
  s.checkedAt = t;
  s.consecutiveFails = r.ok ? 0 : s.consecutiveFails + 1;
  s.lastError = r.err;
  s.code = r.code;
  s.ms = r.ms;

  const b = bucketOf(s, t);
  b.total += 1;
  if (r.ok) {
    b.ok += 1;
    b.sumMs += r.ms;
  }

  const next = nextStatus(s.status, r.ok, s.consecutiveFails);
  if (next !== s.status) {
    // 首次探测不算"事件"，避免重启后刷一堆 未知→正常
    if (s.status !== 'unknown') {
      const wasDown = s.status === 'warn' || s.status === 'down';
      const evt = {
        t,
        id: s.target.id,
        name: s.target.name,
        from: s.status,
        to: next,
        code: r.code,
        ms: r.ms,
        err: r.err,
        fails: s.consecutiveFails,
        downSince: wasDown ? s.downSince : 0,
      };
      events.push(evt);
      if (events.length > MAX_EVENTS * 2) events.splice(0, events.length - MAX_EVENTS);
      if (next === 'warn' || next === 'down') s.downSince = s.downSince || t;
        if (next === 'up') s.downSince = 0;
        notify(evt).catch(() => {});
      } else if (next === 'warn' || next === 'down') {
        s.downSince = t;
      }
      s.status = next;
    }

    pruneBuckets(s);
}

async function runChecks() {
  const list = [...state.values()].filter((s) => !s.checking);
  for (let i = 0; i < list.length; i += CONCURRENCY) {
    await Promise.all(list.slice(i, i + CONCURRENCY).map((s) => checkOne(s).catch(() => {})));
  }
  scheduleSave();
  scheduleRecheck();
}

/* ------------------------------------------------------------------ 汇总 */

function buildTimeline(s) {
  const now = Date.now();
  const lastKey = Math.floor(now / BUCKET_MS) * BUCKET_MS;
  const out = [];
  for (let i = BUCKETS - 1; i >= 0; i--) {
    const key = lastKey - i * BUCKET_MS;
    const b = s.buckets.get(key);
    out.push({
      t: key,
      total: b ? b.total : 0,
      ok: b ? b.ok : 0,
      avgMs: b && b.ok ? Math.round(b.sumMs / b.ok) : null,
    });
  }
  return out;
}

function summarize() {
  const now = Date.now();
  const targets = [];
  for (const [, s] of state) {
    const timeline = buildTimeline(s);
    let total = 0;
    let ok = 0;
    let msSum = 0;
    let msCount = 0;
    for (const b of timeline) {
      total += b.total;
      ok += b.ok;
      if (b.avgMs != null) {
        msSum += b.avgMs * b.ok;
        msCount += b.ok;
      }
    }
    targets.push({
      id: s.target.id,
      name: s.target.name,
      url: s.target.url,
      link: s.target.link || '',
      group: s.target.group || '',
      note: SHOW_NOTE ? s.target.note : '',
      status: s.status,
      code: s.code,
      ms: s.ms,
      avgMs: msCount ? Math.round(msSum / msCount) : null,
      lastError: s.lastError,
      checkedAt: s.checkedAt,
      uptime: total ? Number(((100 * ok) / total).toFixed(2)) : null,
      probes: total,
      failures: total - ok,
      timeline,
    });
  }

  const bad = targets.filter((t) => t.status === 'down').length;
  const warn = targets.filter((t) => t.status === 'warn').length;
  const overall = bad ? 'down' : warn ? 'warn' : targets.some((t) => t.status === 'unknown') ? 'unknown' : 'up';

  return {
    ok: true,
    page: 'mcjf-status',
    overall,
    down: bad,
    warn,
    intervalSec: INTERVAL / 1000,
    bucketMinutes: BUCKET_MS / 60000,
    windowHours: WINDOW_MS / 3600000,
    updatedAt: now,
    targets,
    events: events.slice(-MAX_EVENTS).sort((a, b) => b.t - a.t),
    labels: LABEL,
    notify: notifyConfig(),
  };
}

/* ------------------------------------------------------------------ 路由 */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/healthz') {
    const snap = summarize();
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(JSON.stringify({ ok: true, service: 'mcjf-status', overall: snap.overall, updatedAt: snap.updatedAt }));
  }

  if (url.pathname === '/api/status') {
    res.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
    });
    return res.end(JSON.stringify(summarize()));
  }

  if (url.pathname === '/api/refresh') {
    if (req.method !== 'POST') {
      res.writeHead(405, { allow: 'POST' });
      return res.end();
    }
    await runChecks();
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(JSON.stringify(summarize()));
  }

  // 发一条测试通知：POST/GET /api/notify/test?token=<ADMIN_TOKEN>（或请求头 x-admin-token）
  if (url.pathname === '/api/notify/test') {
    const token = url.searchParams.get('token') || req.headers['x-admin-token'] || '';
    if (!adminOk(token)) {
      res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ ok: false, error: '未配置 ADMIN_TOKEN 或 token 不对' }));
    }
    const sent = await notifyTest();
    res.writeHead(sent ? 200 : 502, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(JSON.stringify({ ok: sent, notify: notifyConfig() }));
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    return res.end();
  }

  if (url.pathname === '/' || url.pathname === '/index.html') {
    const html = renderHtml(summarize(), TITLE);
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    });
    return res.end(req.method === 'HEAD' ? null : html);
  }

  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('not found\n');
});

loadSaved();

server.listen(PORT, '0.0.0.0', async () => {
  const n = notifyConfig();
  console.log(`[status] listening 0.0.0.0:${PORT} | targets=${TARGETS.length} | interval=${INTERVAL / 1000}s | data=${DATA_FILE || '(内存)'} | notify=${n.enabled ? n.channel : '关'}`);
  await runChecks();
  setInterval(() => runChecks().catch((e) => console.warn('[status] 探测出错：' + e.message)), INTERVAL);
});

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    console.log('[status] ' + sig + '，退出');
    saveNow();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 4000).unref();
  });
}
