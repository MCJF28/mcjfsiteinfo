// notify.mjs —— 状态翻转时给管理员推一条通知（零依赖，只用 Node 内置模块）
//
// 用哪个渠道由环境变量决定，不配就不发：
//   NOTIFY_WEBHOOK   一个 Webhook 地址，按域名自动识别渠道：
//                      open.feishu.cn / open.larksuite.com  → 飞书群机器人（自定义机器人）
//                      qyapi.weixin.qq.com                  → 企业微信群机器人
//                      oapi.dingtalk.com                     → 钉钉群机器人
//                      discord.com / discordapp.com          → Discord Webhook
//                      hooks.slack.com                       → Slack Incoming Webhook
//                      api.day.app                           → Bark（iOS），填 https://api.day.app/<key>
//                      sctapi.ftqq.com                       → Server酱（微信），填 https://sctapi.ftqq.com/<SendKey>.send
//                      其他                                  → 通用：POST JSON { title, text }
//   NOTIFY_TYPE      可选，强制指定渠道（feishu/wecom/dingtalk/discord/slack/bark/serverchan/generic），
//                    Webhook 走了中转域名、自动识别不出来时用
//   NOTIFY_SECRET    飞书"签名校验"的密钥 / 钉钉"加签"的密钥（没开就不填）
//   NOTIFY_TELEGRAM_BOT_TOKEN + NOTIFY_TELEGRAM_CHAT_ID   额外再推一份到 Telegram（可选，与 WEBHOOK 并存）
//   NOTIFY_MIN_LEVEL "down"（默认，只有不可用才报）| "warn"（单次失败也报）
//   NOTIFY_RECOVER   "1"（默认）恢复时也发一条；"0" 关闭
//   NOTIFY_REPEAT_MIN 目标一直挂着时，每隔多少分钟重复提醒一次，默认 30；0 = 只报一次
//   ADMIN_TOKEN      自己随便定一串，之后用 POST /api/notify/test?token=xxx 发测试消息；不设则该接口关闭
//   STATUS_URL       通知里附带的"查看状态页"链接
//
// 防抖策略：
//   · 只在状态"翻转"时发（up→down、down→up），持续 down 不刷屏；
//   · 同一目标的重复提醒按 NOTIFY_REPEAT_MIN 节流；
//   · 任何一个渠道失败只打日志，绝不影响探测主循环。

import crypto from 'node:crypto';

const cfg = {
  webhook: (process.env.NOTIFY_WEBHOOK || '').trim(),
  secret: (process.env.NOTIFY_SECRET || '').trim(),
  tgToken: (process.env.NOTIFY_TELEGRAM_BOT_TOKEN || '').trim(),
  tgChat: (process.env.NOTIFY_TELEGRAM_CHAT_ID || '').trim(),
  minLevel: process.env.NOTIFY_MIN_LEVEL === 'warn' ? 'warn' : 'down',
  recover: process.env.NOTIFY_RECOVER !== '0',
  repeatMs: Math.max(0, Number(process.env.NOTIFY_REPEAT_MIN ?? 30)) * 60000,
  adminToken: (process.env.ADMIN_TOKEN || '').trim(),
  statusUrl: (process.env.STATUS_URL || '').trim(),
};

export function channelName(u) {
  if (/open\.feishu\.cn|open\.larksuite\.com/.test(u)) return 'feishu';
  if (/qyapi\.weixin\.qq\.com/.test(u)) return 'wecom';
  if (/oapi\.dingtalk\.com/.test(u)) return 'dingtalk';
  if (/discord(app)?\.com/.test(u)) return 'discord';
  if (/hooks\.slack\.com/.test(u)) return 'slack';
  if (/api\.day\.app/.test(u)) return 'bark';
  if (/sctapi\.ftqq\.com/.test(u)) return 'serverchan';
  return 'generic';
}
const CN = { feishu: '飞书', wecom: '企业微信', dingtalk: '钉钉', discord: 'Discord', slack: 'Slack', bark: 'Bark', serverchan: 'Server酱', generic: 'Webhook' };
const OVERRIDES = { feishu: 'feishu', lark: 'feishu', 飞书: 'feishu', wecom: 'wecom', wechat: 'wecom', 企业微信: 'wecom', dingtalk: 'dingtalk', 钉钉: 'dingtalk', discord: 'discord', slack: 'slack', bark: 'bark', serverchan: 'serverchan', server酱: 'serverchan', generic: 'generic', webhook: 'generic' };
/** NOTIFY_TYPE 可强制指定渠道（走中转地址时用），否则按域名识别 */
function channelOf() {
  const ov = OVERRIDES[(process.env.NOTIFY_TYPE || '').trim().toLowerCase()];
  return ov || channelName(cfg.webhook);
}

export function notifyConfig() {
  let channel = 'none';
  if (cfg.webhook) channel = CN[channelOf()];
  if (cfg.tgToken && cfg.tgChat) channel = channel === 'none' ? 'Telegram' : channel + '+Telegram';
  return { enabled: channel !== 'none', channel };
}

function shanghaiTime(ts) {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai', hour12: false,
      month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    }).format(new Date(ts)).replace(/\//g, '-');
  } catch {
    return new Date(ts).toISOString();
  }
}

function fmtDur(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return '不到 1 分钟';
  if (m < 60) return m + ' 分钟';
  const h = Math.floor(m / 60);
  return h + ' 小时' + (m % 60 ? (m % 60) + ' 分' : '');
}

/** 把一次翻转翻译成 { title, text } */
export function compose(evt) {
  const when = shanghaiTime(evt.t);
  const link = cfg.statusUrl ? '\n状态页：' + cfg.statusUrl : '';
  if (evt.to === 'up') {
    const dur = evt.downSince ? '，中断约 ' + fmtDur(evt.t - evt.downSince) : '';
    return {
      title: `🟢 恢复：${evt.name}`,
      text: `${evt.name} 已恢复正常${dur}\n时间：${when}\n延迟：${evt.ms == null ? '—' : evt.ms + ' ms'}${link}`,
    };
  }
  const icon = evt.to === 'down' ? '🔴' : '🟠';
  const level = evt.to === 'down' ? '不可用' : '异常';
  return {
    title: `${icon} ${level}：${evt.name}`,
    text: `${evt.name} ${level}\n原因：${evt.err || '未知'}${evt.code && !/^HTTP/.test(evt.err || '') ? '（HTTP ' + evt.code + '）' : ''}\n连续失败：${evt.fails} 次\n时间：${when}${link}`,
  };
}

async function postJson(url, body, headers) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(headers || {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
}

function feishuSign() {
  if (!cfg.secret) return null;
  const ts = String(Math.floor(Date.now() / 1000));
  const sign = crypto.createHmac('sha256', `${ts}\n${cfg.secret}`).update('').digest('base64');
  return { timestamp: ts, sign };
}

async function sendWebhook(msg) {
  const u = cfg.webhook;
  const ch = channelOf();
  if (ch === 'feishu') {
    const body = { msg_type: 'text', content: { text: `${msg.title}\n${msg.text}` } };
    const sign = feishuSign();
    if (sign) Object.assign(body, sign);
    return postJson(u, body);
  }
  if (ch === 'wecom') return postJson(u, { msgtype: 'text', text: { content: `${msg.title}\n${msg.text}` } });
  if (ch === 'dingtalk') {
    let url = u;
    if (cfg.secret) {
      const ts = String(Date.now());
      const sign = crypto.createHmac('sha256', cfg.secret).update(`${ts}\n${cfg.secret}`).digest('base64');
      url += (url.includes('?') ? '&' : '?') + 'timestamp=' + ts + '&sign=' + encodeURIComponent(sign);
    }
    return postJson(url, { msgtype: 'text', text: { content: `${msg.title}\n${msg.text}` } });
  }
  if (ch === 'discord') return postJson(u, { content: `**${msg.title}**\n${msg.text}` });
  if (ch === 'slack') return postJson(u, { text: `${msg.title}\n${msg.text}` });
  if (ch === 'bark') return postJson(u.replace(/\/+$/, ''), { title: msg.title, body: msg.text, group: 'MCJF 状态' });
  if (ch === 'serverchan') {
    const res = await fetch(u, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ title: msg.title, desp: msg.text.replace(/\n/g, '\n\n') }).toString(),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return;
  }
  return postJson(u, msg);
}

async function sendTelegram(msg) {
  if (!cfg.tgToken || !cfg.tgChat) return;
  await postJson(`https://api.telegram.org/bot${cfg.tgToken}/sendMessage`, {
    chat_id: cfg.tgChat,
    text: `${msg.title}\n${msg.text}`,
    disable_web_page_preview: true,
  });
}

const lastSent = new Map(); // id → 上次发送时间（用于持续故障时的重复提醒节流）

function shouldSend(evt) {
  if (evt.to === 'up') {
    // 之前没报过警（只是单次抖动）就不发"恢复"，免得莫名其妙来一条
    if (!cfg.recover) return false;
    return evt.from === 'down' || lastSent.has(evt.id);
  }
  if (evt.to === 'warn' && cfg.minLevel !== 'warn') return false;
  const last = lastSent.get(evt.id) || 0;
  if (last && cfg.repeatMs === 0) return false;
  if (last && Date.now() - last < cfg.repeatMs) return false;
  return true;
}

/** 发一条通知。永不抛错，只打日志。返回是否真的发出去了。 */
export async function notify(evt) {
  const { enabled } = notifyConfig();
  if (!enabled) return false;
  if (!shouldSend(evt)) return false;
  const msg = compose(evt);
  const results = await Promise.allSettled([
    cfg.webhook ? sendWebhook(msg) : Promise.resolve(),
    sendTelegram(msg),
  ]);
  const failed = results.filter((r) => r.status === 'rejected');
  for (const r of failed) console.warn('[notify] 发送失败：' + (r.reason?.message || r.reason));
  const okAny = results.some((r) => r.status === 'fulfilled') && failed.length < results.length;
  if (okAny && evt.to !== 'up') lastSent.set(evt.id, evt.t);
  if (okAny && evt.to === 'up') lastSent.delete(evt.id);
  if (okAny) console.log(`[notify] 已发送：${msg.title}`);
  return okAny;
}

/** 发一条测试消息（给 /api/notify/test 用） */
export function notifyTest() {
  const t = Date.now();
  return notify({ id: '__test__', name: '测试', from: 'up', to: 'down', err: '这是一条测试消息，收到说明告警链路通了', code: 0, fails: 1, ms: null, t, downSince: null });
}

export function adminOk(token) {
  return Boolean(cfg.adminToken) && token === cfg.adminToken;
}
