// 状态页的渲染层：样式沿用主站 mcjf.site 的设计规范
//   · 主色 --accent:#ff6a1f（深色 #ff7a33）
//   · 卡片 14px 圆角 + 1px 细描边 + 柔阴影
//   · 深浅主题变量与主站同名，localStorage 共用 'mcjf-theme'
//   · 字体栈、等宽数字、focus 样式全部对齐主站
// 页面完全自包含：不引任何外部 CSS / JS / 字体 / 图片。

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderHtml(snap, title) {
  const data = JSON.stringify(snap).replace(/</g, '\\u003c');
  const bannerText =
    snap.overall === 'up'
      ? '全部正常'
      : snap.overall === 'down'
        ? `${snap.down} 项不可用`
        : snap.overall === 'warn'
          ? `${snap.warn} 项异常`
          : '正在首次探测…';

  return `<!doctype html>
<html lang="zh-CN" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f6f7f9">
<title>${esc(title)}</title>
<script>
  // 和主站共用同一个主题键，主站切过深色这里也跟着深色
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
    --wrap:980px;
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
    content:"";position:fixed;inset:0 0 auto 0;height:320px;pointer-events:none;z-index:0;
    background:radial-gradient(60% 100% at 50% 0%,var(--accent-soft),transparent 70%);
  }
  .wrap{position:relative;z-index:1;max-width:var(--wrap);margin:0 auto;padding:40px 20px 64px}
  header{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:22px}
  .brand{display:flex;align-items:center;gap:10px}
  .mark{
    width:30px;height:30px;border-radius:9px;flex:0 0 auto;
    background:linear-gradient(140deg,var(--accent),var(--accent-strong));
    box-shadow:0 6px 18px -8px rgba(255,106,31,.7);
  }
  h1{font-size:20px;line-height:1.3;margin:0;font-weight:650;letter-spacing:.2px}
  .sub{color:var(--muted);font-size:12.5px;margin-top:3px}
  .actions{display:flex;align-items:center;gap:8px}
  .btn{
    display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 13px;
    border:1px solid var(--line);border-radius:10px;background:var(--bg-card);
    color:var(--ink-2);font-size:12.5px;font-family:inherit;cursor:pointer;
    transition:border-color .18s,color .18s,background .18s,transform .18s;
  }
  .btn:hover{border-color:var(--accent);color:var(--accent);transform:translateY(-1px)}
  .btn:disabled{opacity:.55;cursor:default;transform:none}
  .btn.icon{width:34px;padding:0;justify-content:center}
  .btn svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
  .theme-sun{display:none}
  html[data-theme="dark"] .theme-sun{display:block}
  html[data-theme="dark"] .theme-moon{display:none}

  .banner{
    display:flex;align-items:center;gap:11px;padding:15px 18px;margin-bottom:14px;
    background:var(--bg-card);border:1px solid var(--line);border-radius:var(--r);
    box-shadow:var(--shadow-sm);font-weight:600;
  }
  .banner .dot{box-shadow:0 0 0 4px var(--soft-color)}
  .banner small{margin-left:auto;font-weight:400;color:var(--muted);font-size:12px}
  .dot{width:9px;height:9px;border-radius:50%;background:var(--muted);flex:0 0 auto}
  .dot.up{background:var(--ok);--soft-color:rgba(18,163,90,.14)}
  .dot.warn{background:var(--warn);--soft-color:rgba(184,121,26,.14)}
  .dot.down{background:var(--danger);--soft-color:rgba(214,69,69,.14)}
  .dot.unknown{background:var(--muted);--soft-color:rgba(107,116,128,.14)}

  .card{
    background:var(--bg-card);border:1px solid var(--line);border-radius:var(--r);
    padding:16px 18px;margin-bottom:10px;box-shadow:var(--shadow-sm);
    transition:border-color .2s,box-shadow .2s,transform .2s;
  }
  .card:hover{border-color:var(--line-strong);box-shadow:var(--shadow-md)}
  .row{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}
  .name{font-weight:650;font-size:14.5px;letter-spacing:.2px}
  .url{color:var(--muted);font-size:12px;font-family:var(--mono);word-break:break-all;margin-top:2px}
  .meta{display:flex;gap:16px;flex-wrap:wrap;color:var(--muted);font-size:12px;margin-top:9px}
  .meta b{color:var(--ink);font-weight:600;font-family:var(--mono);font-size:12px}
  .pill{
    flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;
    font-size:12px;padding:4px 11px;border-radius:999px;border:1px solid var(--line);
    color:var(--ink-2);background:var(--bg-soft);white-space:nowrap;
  }
  .pill.up{color:var(--ok);background:rgba(18,163,90,.1);border-color:rgba(18,163,90,.28)}
  .pill.warn{color:var(--warn);background:rgba(184,121,26,.1);border-color:rgba(184,121,26,.28)}
  .pill.down{color:var(--danger);background:rgba(214,69,69,.1);border-color:rgba(214,69,69,.28)}
  .pill.unknown{color:var(--muted);background:var(--bg-soft);border-color:var(--line)}
  .strip{display:flex;gap:2px;margin-top:13px;height:20px;align-items:stretch}
  .bar{flex:1 1 0;min-width:3px;border-radius:3px;background:var(--ok);opacity:.9}
  .bar.warn{background:var(--warn)}
  .bar.bad{background:var(--danger)}
  .bar.none{background:var(--bg-soft);opacity:1}
  .err{color:var(--danger);font-size:12px;margin-top:8px;font-family:var(--mono)}
  footer{
    display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;
    color:var(--muted);font-size:12px;margin-top:26px;padding-top:16px;border-top:1px solid var(--line);
  }
  a{color:var(--accent);text-decoration:none}
  a:hover{color:var(--accent-strong)}
  :where(button,a):focus-visible{outline:2px solid var(--accent);outline-offset:3px}
  @media (max-width:560px){
    .wrap{padding:26px 14px 48px}
    h1{font-size:18px}
    .meta{gap:12px}
  }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <div class="brand"><span class="mark" aria-hidden="true"></span><h1>${esc(title)}</h1></div>
      <div class="sub">旁路监控 · 每 ${snap.intervalSec}s 探测一轮 · 与主站不同平台，独立于 Cloudflare</div>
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
    <span id="overall-text">${esc(bannerText)}</span>
    <small id="updated">更新于 —</small>
  </div>

  <div id="cards"></div>

  <footer>
    <span>只读探测 · 不发写请求 · 数据仅存于本机内存</span>
    <span>与主站同款视觉：<a href="https://mcjf.site/" target="_blank" rel="noopener">mcjf.site</a></span>
  </footer>
</div>

<script>
const initial = ${data};
const NAME = { up: '正常', warn: '异常', down: '不可用', unknown: '待探测' };

function fmtTime(ts) {
  if (!ts) return '—';
  return new Date(ts).toLocaleTimeString('zh-CN', { hour12: false });
}
function fmtMs(ms) {
  if (ms == null) return '—';
  return ms >= 1000 ? (ms / 1000).toFixed(2) + ' s' : ms + ' ms';
}
function pad(n) { return n < 10 ? '0' + n : '' + n; }

function render(snap) {
  const cards = document.getElementById('cards');
  cards.innerHTML = snap.targets.map(function (t) {
    const samples = t.samples || [];
    const bars = samples.map(function (s) {
      const cls = s.ok ? (s.ms > 2500 ? 'warn' : '') : 'bad';
      return '<div class="bar ' + cls + '" title="' + fmtTime(s.t) + ' · ' + fmtMs(s.ms) + '"></div>';
    }).join('');
    const fill = samples.length < 60
      ? '<div class="bar none" style="flex:' + (60 - samples.length) + ' 1 0"></div>'
      : '';
    const err = t.status !== 'up' && t.lastError ? '<div class="err">' + t.lastError + '</div>' : '';
    const note = t.note ? '<span>' + t.note + '</span>' : '';
    return '<div class="card">'
      + '<div class="row"><div><div class="name">' + t.name + '</div>'
      + '<div class="url">' + t.url + '</div></div>'
      + '<span class="pill ' + t.status + '">' + (NAME[t.status] || t.status) + '</span></div>'
      + '<div class="meta">'
      + '<span>最近 <b>' + fmtMs(t.ms) + '</b></span>'
      + '<span>平均 <b>' + fmtMs(t.avgMs) + '</b></span>'
      + '<span>24h 可用率 <b>' + (t.uptime == null ? '—' : t.uptime + '%') + '</b></span>'
      + '<span>' + fmtTime(t.checkedAt) + '</span>' + note
      + '</div>'
      + err
      + '<div class="strip">' + bars + fill + '</div>'
      + '</div>';
  }).join('');

  document.getElementById('overall-dot').className = 'dot ' + snap.overall;
  document.getElementById('overall-text').textContent =
    snap.overall === 'up' ? '全部正常'
      : snap.overall === 'down' ? snap.down + ' 项不可用'
      : snap.overall === 'warn' ? snap.warn + ' 项异常' : '正在首次探测…';
  document.getElementById('updated').textContent = '更新于 ' + fmtTime(snap.updatedAt);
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
