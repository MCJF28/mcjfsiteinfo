// mcjf-status —— mcjf.site 的旁路状态页
//
// 放在和主站完全无关的地方（Infrlo 免费档），只做一件事：
// 主站或网盘打不开的时候，让你能判断是"哪一层"出问题。
//
// 设计约束（都是为了它自己别跟着挂）：
//   1. 零依赖，只用 Node 内置模块；
//   2. 页面完全自包含（见 page.mjs），不引用任何外部 CSS / JS / 字体 / 图片；
//   3. 只发 GET 探测，不写任何远端数据；
//   4. 连续失败 2 次才算 down，避免抖动误报；
//   5. 数据只存在内存里，重启即清空 —— 它不需要精确历史，只需要"现在通不通"。
//
// 环境变量：
//   PORT            平台注入；未注入时默认 5000（Infrlo 的反代指向 0.0.0.0:5000）
//   PROBE_INTERVAL  探测间隔秒，默认 60
//   TIMEOUT_MS      单次探测超时，默认 8000
//   TARGETS_JSON    覆盖默认目标（JSON 数组，见下方 DEFAULTS 结构）
//   PAGE_TITLE      页面标题，默认 "MCJF 状态"
//   PUBLIC          "0" 时不显示各目标的内部备注

import http from 'node:http';
import { renderHtml } from './page.mjs';

const PORT = Number(process.env.PORT || 5000); // Infrlo 把外部流量转到 0.0.0.0:5000
const INTERVAL = Math.max(15, Number(process.env.PROBE_INTERVAL || 60)) * 1000;
const TIMEOUT = Math.max(1000, Number(process.env.TIMEOUT_MS || 8000));
const TITLE = process.env.PAGE_TITLE || 'MCJF 状态';
const SHOW_NOTE = process.env.PUBLIC !== '0';
const KEEP = 240; // 每个目标保留最近 240 次探测（60s 间隔 ≈ 4 小时条带）

/** 默认监控目标。expect 里列出的状态码都算"通"。 */
const DEFAULTS = [
  { id: 'site', name: '主站', url: 'https://mcjf.site/', expect: [200], note: 'Pages · mcjfsite11' },
  { id: 'forum', name: '论坛', url: 'https://mcjf.site/mcjf/forum/', expect: [200], note: '主站内的路由' },
  { id: 'netdisk', name: '网盘', url: 'https://netdisk.mcjf.site/', expect: [200, 301, 302, 401], note: 'Cloudflare Tunnel' },
  { id: 'relay', name: '反代 relay', url: 'https://relay.mcjf.site/healthz', expect: [200], note: '独立 Pages 项目，可舍弃' },
  { id: 'b2', name: 'B2 存储', url: 'https://s3.us-west-004.backblazeb2.com/MCJFblog/', expect: [200, 403], note: '403 也算通（未带签名）' },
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
    }));
  } catch (err) {
    console.warn('[status] TARGETS_JSON 解析失败，回退默认目标：' + err.message);
    return DEFAULTS;
  }
}

const TARGETS = loadTargets();
const state = new Map(
  TARGETS.map((t) => [
    t.id,
    { target: t, samples: [], consecutiveFails: 0, lastError: '', checking: false, checkedAt: 0 },
  ]),
);

async function probe(t) {
  const started = Date.now();
  try {
    const res = await fetch(t.url, {
      method: 'GET',
      redirect: 'manual',
      headers: { 'user-agent': 'mcjf-status/1.0 (+uptime check)', 'cache-control': 'no-cache' },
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

async function runChecks() {
  for (const [, s] of state) {
    if (s.checking) continue;
    s.checking = true;
    const r = await probe(s.target);
    s.checking = false;
    s.checkedAt = Date.now();
    s.consecutiveFails = r.ok ? 0 : s.consecutiveFails + 1;
    s.lastError = r.err;
    s.samples.push({ t: s.checkedAt, ok: r.ok, ms: r.ms, code: r.code });
    if (s.samples.length > KEEP) s.samples.shift();
  }
}

function summarize() {
  const now = Date.now();
  const targets = [];
  for (const [, s] of state) {
    const snaps = s.samples;
    const last = snaps[snaps.length - 1] || null;
    const window = snaps.filter((x) => now - x.t <= 24 * 3600 * 1000);
    const okCount = window.filter((x) => x.ok).length;
    const okSnaps = window.filter((x) => x.ok && x.ms > 0);
    const avgMs = okSnaps.length ? Math.round(okSnaps.reduce((n, x) => n + x.ms, 0) / okSnaps.length) : null;
    const status = !last
      ? 'unknown'
      : last.ok
        ? s.consecutiveFails > 0 ? 'warn' : 'up'
        : s.consecutiveFails >= 2 ? 'down' : 'warn';
    targets.push({
      id: s.target.id,
      name: s.target.name,
      url: s.target.url,
      note: SHOW_NOTE ? s.target.note : '',
      status,
      code: last?.code ?? 0,
      ms: last?.ms ?? null,
      avgMs,
      lastError: s.lastError,
      checkedAt: s.checkedAt,
      uptime: window.length ? Number(((100 * okCount) / window.length).toFixed(1)) : null,
      samples: snaps.slice(-60).map((x) => ({ ok: x.ok, ms: x.ms, t: x.t })),
    });
  }
  const bad = targets.filter((t) => t.status === 'down').length;
  const warn = targets.filter((t) => t.status === 'warn').length;
  const overall = bad ? 'down' : warn ? 'warn' : targets.some((t) => t.status === 'unknown') ? 'unknown' : 'up';
  return { ok: true, page: 'mcjf-status', overall, down: bad, warn, intervalSec: INTERVAL / 1000, updatedAt: now, targets };
}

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

server.listen(PORT, '0.0.0.0', async () => {
  console.log(`[status] listening 0.0.0.0:${PORT} | targets=${TARGETS.length} | interval=${INTERVAL / 1000}s`);
  await runChecks();
  setInterval(() => runChecks().catch((e) => console.warn('[status] 探测出错：' + e.message)), INTERVAL);
});

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    console.log('[status] ' + sig + '，退出');
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 4000).unref();
  });
}
