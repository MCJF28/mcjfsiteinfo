// 状态页渲染层：按时间轴组织，样式沿用主站 mcjf.site 的设计规范
//   · 主色 --accent:#ff6a1f（深色 #ff7a33）
//   · 卡片 14px 圆角 + 1px 细描边 + 柔阴影
//   · 深浅主题变量与主站同名，localStorage 共用 'mcjf-theme'
//   · 页面完全自包含：不引任何外部 CSS / JS / 字体 / 图片

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function bannerText(snap) {
  if (snap.overall === 'up') return '全部服务正常';
  if (snap.overall === 'down') return `${snap.down} 项服务不可用`;
  if (snap.overall === 'warn') return `${snap.warn} 项服务异常`;
  return '正在首次探测…';
}

export function renderHtml(snap, title) {
  const data = JSON.stringify(snap).replace(/</g, '\\u003c');
  const hours = snap.windowHours;
  const ticks = [hours + ' 小时前', hours * 0.75 + 'h', hours * 0.5 + 'h', hours * 0.25 + 'h', '现在'];

  return `<!doctype html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f6f7f9">
<title>${esc(title)}</title>
<script>
  (function () {
    var saved = null;
    try { saved = localStorage.getItem('mcjf-theme'); } catch (e) {}
    var q = new URLSearchParams(location.search).get('theme');
    var dark = q ? q === 'dark' : saved === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  })();
</script>
<style>
  :root{
    --bg:#f6f7f9;--bg-card:#fff;--bg-soft:#eef0f3;--bg-tint:#fff5ec;
    --line:#e3e6ea;--line-strong:#c9cfd7;
    --ink:#15181d;--ink-2:#3f454e;--muted:#6b7480;
    --accent:#ff6a1f;--accent-strong:#e25510;--accent-soft:rgba(255,106,31,.12);
    --ok:#12a35a;--warn:#b8791a;--danger:#d64545;
    --r:14px;--r-lg:20px;
    --shadow-sm:0 4px 16px rgba(21,24,29,.05);
    --shadow-md:0 12px 34px rgba(21,24,29,.09);
    --sans:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
    --mono:"SFMono-Regular",Consolas,"Liberation Mono",monospace;
    --wrap:1000px;
    color-scheme:light;
  }
  html[data-theme="dark"]{
    --bg:#0b0e14;--bg-card:#141926;--bg-soft:#1b2231;--bg-tint:#251710;
    --line:#242e3e;--line-strong:#3a4763;
    --ink:#eef3fa;--ink-2:#c6d0dd;--muted:#97a2b6;
    --accent:#ff7a33;--accent-strong:#ff9a63;--accent-soft:rgba(255,122,51,.14);
    --ok:#3fdc97;--warn:#ffc53d;--danger:#ff6b6b;
    --shadow-sm:0 8px 22px -12px rgba(0,0,0,.65),0 1px 0 rgba(255,255,255,.045) inset;
    --shadow-md:0 18px 42px -18px rgba(0,0,0,.8),0 0 24px -10px rgba(255,122,51,.16);
    color-scheme:dark;
  }
  *{box-sizing:border-box}
  html,body{margin:0;padding:0}
  body{
    background:var(--bg);color:var(--ink);font-family:var(--sans);
    font-size:14px;line-height:1.6;-webkit-font-smoothing:antialiased;
    text-rendering:optimizeLegibility;min-height:100vh;
  }
  body::before{
    content:"";position:fixed;inset:0 0 auto 0;height:300px;pointer-events:none;z-index:0;
    background:radial-gradient(60% 100% at 50% 0%,var(--accent-soft),transparent 70%);
  }
  .wrap{position:relative;z-index:1;max-width:var(--wrap);margin:0 auto;padding:38px 20px 56px}
  header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px}
  .brand{display:flex;align-items:center;gap:10px}
  .mark{width:30px;height:30px;border-radius:9px;flex:0 0 auto;
    background:linear-gradient(140deg,var(--accent),var(--accent-strong));
    box-shadow:0 6px 18px -8px rgba(255,106,31,.7)}
  h1{font-size:20px;line-height:1.3;margin:0;font-weight:650;letter-spacing:.2px}
  .sub{color:var(--muted);font-size:12.5px;margin-top:3px}
  .actions{display:flex;align-items:center;gap:8px}
  .btn{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 13px;
    border:1px solid var(--line);border-radius:10px;background:var(--bg-card);
    color:var(--ink-2);font-size:12.5px;font-family:inherit;cursor:pointer;
    transition:border-color .18s,color .18s,transform .18s}
  .btn:hover{border-color:var(--accent);color:var(--accent);transform:translateY(-1px)}
  .btn:disabled{opacity:.55;cursor:default;transform:none}
  .btn.icon{width:34px;padding:0;justify-content:center}
  .btn svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
  .theme-sun{display:none}
  html[data-theme="dark"] .theme-sun{display:block}
  html[data-theme="dark"] .theme-moon{display:none}

  .panel{background:var(--bg-card);border:1px solid var(--line);border-radius:var(--r);
    box-shadow:var(--shadow-sm);padding:18px 20px;margin-bottom:14px}
  .banner{display:flex;align-items:center;gap:11px;padding:15px 20px;margin-bottom:14px;
    background:var(--bg-card);border:1px solid var(--line);border-radius:var(--r);
    box-shadow:var(--shadow-sm);font-weight:600}
  .dot{width:9px;height:9px;border-radius:50%;background:var(--muted);flex:0 0 auto}
  .dot.up{background:var(--ok);box-shadow:0 0 0 4px rgba(18,163,90,.14)}
  .dot.warn{background:var(--warn);box-shadow:0 0 0 4px rgba(184,121,26,.14)}
  .dot.down{background:var(--danger);box-shadow:0 0 0 4px rgba(214,69,69,.14)}
  .dot.unknown{background:var(--muted);box-shadow:0 0 0 4px rgba(107,116,128,.14)}
  .banner small{margin-left:auto;font-weight:400;color:var(--muted);font-size:12px}

  .sec-title{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:22px 0 10px}
  .sec-title h2{font-size:13px;margin:0;font-weight:650;letter-spacing:.4px;color:var(--ink-2);text-transform:uppercase}
  .sec-title span{font-size:12px;color:var(--muted)}

  /* 时间轴 */
  .tl-head{display:flex;align-items:center;gap:14px;padding:0 2px 8px;color:var(--muted);font-size:11.5px}
  .tl-head .spacer{flex:0 0 168px}
  .ticks{flex:1 1 auto;display:flex;justify-content:space-between;font-family:var(--mono)}
  .tl-head .spacer2{flex:0 0 96px}
  .tl-row{display:flex;align-items:center;gap:14px;padding:9px 2px;border-top:1px solid var(--line)}
  .tl-row:first-of-type{border-top:0}
  .tl-name{flex:0 0 168px;min-width:0}
  .tl-name b{display:block;font-weight:600;font-size:13.5px;letter-spacing:.2px}
  .tl-name i{display:block;color:var(--muted);font-size:11.5px;font-style:normal;font-family:var(--mono);
    overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .bars{flex:1 1 auto;display:flex;gap:1px;height:28px;align-items:stretch;min-width:120px}
  .b{flex:1 1 0;min-width:2px;border-radius:2.5px;background:var(--bg-soft);transition:transform .12s}
  .b:hover{transform:scaleY(1.16)}
  .b.ok{background:var(--ok);opacity:.92}
  .b.partial{background:var(--warn)}
  .b.bad{background:var(--danger)}
  .tl-stat{flex:0 0 96px;text-align:right;font-family:var(--mono);font-size:12px;color:var(--ink-2)}
  .tl-stat b{display:block;font-size:12.5px;color:var(--ink)}
  .tl-stat.dim{color:var(--muted)}
  .legend{display:flex;flex-wrap:wrap;gap:14px;color:var(--muted);font-size:11.5px;margin-top:12px;
    padding-top:11px;border-top:1px solid var(--line)}
  .legend span{display:inline-flex;align-items:center;gap:5px}
  .legend i{display:inline-block;width:14px;height:8px;border-radius:2px;background:var(--bg-soft)}
  .legend i.ok{background:var(--ok)}
  .legend i.partial{background:var(--warn)}
  .legend i.bad{background:var(--danger)}
  .pill{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;padding:2px 9px;border-radius:999px;
    border:1px solid var(--line);color:var(--ink-2);background:var(--bg-soft);white-space:nowrap}
  .pill.up{color:var(--ok);background:rgba(18,163,90,.1);border-color:rgba(18,163,90,.26)}
  .pill.warn{color:var(--warn);background:rgba(184,121,26,.1);border-color:rgba(184,121,26,.26)}
  .pill.down{color:var(--danger);background:rgba(214,69,69,.1);border-color:rgba(214,69,69,.26)}
  .pill.unknown{color:var(--muted);background:var(--bg-soft);border-color:var(--line)}

  /* 事件流 */
  .ev-empty{color:var(--muted);font-size:12.5px;padding:6px 0 2px}
  .ev{position:relative;padding:0 0 16px 26px}
  .ev:last-child{padding-bottom:0}
  .ev::before{content:"";position:absolute;left:4px;top:6px;width:8px;height:8px;border-radius:50%;
    background:var(--ok);box-shadow:0 0 0 3px rgba(18,163,90,.12)}
  .ev.down::before{background:var(--danger);box-shadow:0 0 0 3px rgba(214,69,69,.12)}
  .ev.warn::before{background:var(--warn);box-shadow:0 0 0 3px rgba(184,121,26,.12)}
  .ev::after{content:"";position:absolute;left:7.5px;top:16px;bottom:0;width:1px;background:var(--line)}
  .ev:last-child::after{display:none}
  .ev-time{font-family:var(--mono);font-size:11.5px;color:var(--muted)}
  .ev-body{font-size:13px;margin-top:1px}
  .ev-body b{font-weight:600}
  .ev-body em{font-style:normal;color:var(--muted)}
  .ev-detail{font-family:var(--mono);font-size:11.5px;color:var(--danger);margin-top:2px}

  footer{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;
    color:var(--muted);font-size:12px;margin-top:22px;padding-top:14px;border-top:1px solid var(--line)}
  a{color:var(--accent);text-decoration:none}
  a:hover{color:var(--accent-strong)}
  :where(button,a):focus-visible{outline:2px solid var(--accent);outline-offset:3px}

  @media (max-width:720px){
    .wrap{padding:26px 14px 44px}
    .tl-head .spacer,.tl-name{flex-basis:104px}
    .tl-head .spacer2,.tl-stat{flex-basis:72px;font-size:11px}
    .bars{height:22px;gap:1px}
    .tl-row{gap:10px}
  }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <div class="brand"><span class="mark" aria-hidden="true"></span><h1>${esc(title)}</h1></div>
      <div class="sub">旁路监控 · 每 ${snap.intervalSec}s 探测一轮 · 时间轴每格 ${snap.bucketMinutes} 分钟 · 与主站不同平台</div>
    </div>
    <div class="actions">
      <button class="btn icon" id="theme" type="button" aria-label="切换深浅色" title="切换深浅色">
        <svg class="theme-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.1"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/></svg>
        <svg class="theme-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.4a7.6 7.6 0 0 1-10.6-9 8.2 8.2 0 1 0 10.6 9z"/></svg>
      </button>
      <button class="btn" id="refresh" type="button">立即探测</button>
    </div>
  </header>

  <div class="banner">
    <span class="dot ${snap.overall}" id="overall-dot"></span>
    <span id="overall-text">${esc(bannerText(snap))}</span>
    <small id="overall-sub">最近 ${hours} 小时</small>
  </div>

  <div class="sec-title">
    <h2>最近 ${hours} 小时</h2>
    <span id="probe-count"></span>
  </div>
  <div class="panel">
    <div class="tl-head">
      <span class="spacer">服务</span>
      <span class="ticks">${ticks.map((t) => `<span>${esc(t)}</span>`).join('')}</span>
      <span class="spacer2" style="text-align:right">可用率</span>
    </div>
    <div id="rows"></div>
    <div class="legend">
      <span><i class="ok"></i>全部探测通过</span>
      <span><i class="partial"></i>部分失败</span>
      <span><i class="bad"></i>全部失败</span>
      <span><i></i>无数据</span>
    </div>
  </div>

  <div class="sec-title">
    <h2>事件时间轴</h2>
    <span id="event-count"></span>
  </div>
  <div class="panel" id="events"></div>

  <footer>
    <span>只读探测 · 不发写请求 · 历史落盘于本机</span>
    <span>与主站同款视觉：<a href="https://mcjf.site/" target="_blank" rel="noopener">mcjf.site</a></span>
  </footer>
</div>

<script>
const initial = ${data};
const NAME = { up: '正常', warn: '异常', down: '不可用', unknown: '待探测' };

function fmtTime(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (n) { return (n < 10 ? '0' : '') + n; }).join(':');
}
function fmtDayTime(ts) {
  const d = new Date(ts);
  return (d.getMonth() + 1) + '-' + d.getDate() + ' ' + fmtTime(ts);
}
function fmtMs(ms) {
  if (ms == null) return '—';
  return ms >= 1000 ? (ms / 1000).toFixed(2) + ' s' : ms + ' ms';
}

function renderRows(snap) {
  const host = document.getElementById('rows');
  host.innerHTML = snap.targets.map(function (t) {
    const bars = t.timeline.map(function (b) {
      let cls = 'none';
      if (b.total > 0) cls = b.ok === b.total ? 'ok' : (b.ok === 0 ? 'bad' : 'partial');
      const tip = fmtTime(b.t) + ' 起 ' + snap.bucketMinutes + ' 分钟 · ' + b.total + ' 次探测 · '
        + (b.total - b.ok) + ' 次失败 · 平均 ' + fmtMs(b.avgMs);
      return '<div class="b ' + cls + '" title="' + tip + '"></div>';
    }).join('');
    const uptime = t.uptime == null ? '—' : t.uptime + '%';
    return '<div class="tl-row">'
      + '<div class="tl-name"><b>' + t.name + ' <span class="pill ' + t.status + '">' + (NAME[t.status] || t.status) + '</span></b>'
      + '<i title="' + t.url + '">' + t.url.replace('https://', '').replace('http://', '') + '</i></div>'
      + '<div class="bars">' + bars + '</div>'
      + '<div class="tl-stat"><b>' + uptime + '</b>' + fmtMs(t.ms) + '</div>'
      + '</div>';
  }).join('');
}

function renderEvents(snap) {
  const host = document.getElementById('events');
  const evs = snap.events || [];
  if (!evs.length) {
    host.innerHTML = '<div class="ev-empty">最近 ' + snap.windowHours + ' 小时内没有状态变化。</div>';
    return;
  }
  host.innerHTML = evs.map(function (e) {
    const cls = e.to === 'down' ? 'down' : e.to === 'warn' ? 'warn' : '';
    const detail = (e.to === 'down' || e.to === 'warn') && e.err
      ? '<div class="ev-detail">' + e.err + (e.ms ? ' · ' + fmtMs(e.ms) : '') + '</div>'
      : '';
    return '<div class="ev ' + cls + '">'
      + '<div class="ev-time">' + fmtDayTime(e.t) + '</div>'
      + '<div class="ev-body"><b>' + e.name + '</b> <em>由</em> ' + (NAME[e.from] || e.from)
      + ' <em>转为</em> ' + (NAME[e.to] || e.to) + '</div>'
      + detail
      + '</div>';
  }).join('');
}

function render(snap) {
  renderRows(snap);
  renderEvents(snap);
  const dot = document.getElementById('overall-dot');
  dot.className = 'dot ' + snap.overall;
  document.getElementById('overall-text').textContent =
    snap.overall === 'up' ? '全部服务正常'
      : snap.overall === 'down' ? snap.down + ' 项服务不可用'
      : snap.overall === 'warn' ? snap.warn + ' 项服务异常' : '正在首次探测…';
  document.getElementById('overall-sub').textContent = '更新于 ' + fmtTime(snap.updatedAt);
  const probes = snap.targets.reduce(function (n, t) { return n + (t.probes || 0); }, 0);
  document.getElementById('probe-count').textContent = probes + ' 次探测 · ' + snap.targets.length + ' 个目标';
  document.getElementById('event-count').textContent = (snap.events || []).length + ' 条';
}

async function tick() {
  try {
    const r = await fetch('/api/status', { cache: 'no-store' });
    if (r.ok) render(await r.json());
  } catch (e) {}
}

document.getElementById('theme').addEventListener('click', function () {
  const root = document.documentElement;
  const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  try { localStorage.setItem('mcjf-theme', next); } catch (e) {}
});

document.getElementById('refresh').addEventListener('click', async function () {
  const btn = document.getElementById('refresh');
  btn.disabled = true; btn.textContent = '探测中…';
  try { await fetch('/api/refresh', { method: 'POST' }); } catch (e) {}
  await tick();
  btn.disabled = false; btn.textContent = '立即探测';
});

render(initial);
setInterval(tick, 20000);
</script>
</body>
</html>`;
}
