// 状态页渲染层：按时间轴组织，样式沿用主站 mcjf.site 的设计规范
//   · 主色 --accent:#ff6a1f（深色 #ff7a33）
//   · 卡片 14px 圆角 + 1px 细描边 + 柔阴影
//   · 深浅主题变量与主站同名，localStorage 共用 'mcjf-theme'
//   · 页面完全自包含：不引任何外部 CSS / JS / 字体 / 图片
//   · 每个目标带"进入"按钮（targets[].link 为空则不显示），顶部带"返回主站"
// 注意：本文件整体是一个模板字符串，客户端脚本里不要出现反斜杠（如正则 \/），会被外层转义。

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const HOME_URL = 'https://mcjf.site/';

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
  const okCount = snap.targets.filter((t) => t.status === 'up').length;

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
    --bg:#f6f7f9;--bg-card:#fff;--bg-soft:#eef0f3;--bg-tint:#fff5ec;--bg-hover:#fafbfc;
    --line:#e3e6ea;--line-strong:#c9cfd7;
    --ink:#15181d;--ink-2:#3f454e;--muted:#6b7480;
    --accent:#ff6a1f;--accent-strong:#e25510;--accent-soft:rgba(255,106,31,.12);
    --ok:#12a35a;--ok-soft:rgba(18,163,90,.12);--warn:#b8791a;--warn-soft:rgba(184,121,26,.14);--danger:#d64545;--danger-soft:rgba(214,69,69,.12);
    --r:14px;--r-lg:20px;
    --shadow-sm:0 4px 16px rgba(21,24,29,.05);
    --shadow-md:0 12px 34px rgba(21,24,29,.09);
    --sans:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
    --mono:"SFMono-Regular",Consolas,"Liberation Mono",monospace;
    --wrap:1040px;
    color-scheme:light;
  }
  html[data-theme="dark"]{
    --bg:#0b0e14;--bg-card:#141926;--bg-soft:#1b2231;--bg-tint:#251710;--bg-hover:#171d2c;
    --line:#242e3e;--line-strong:#3a4763;
    --ink:#eef3fa;--ink-2:#c6d0dd;--muted:#97a2b6;
    --accent:#ff7a33;--accent-strong:#ff9a63;--accent-soft:rgba(255,122,51,.14);
    --ok:#3fdc97;--ok-soft:rgba(63,220,151,.14);--warn:#ffc53d;--warn-soft:rgba(255,197,61,.15);--danger:#ff6b6b;--danger-soft:rgba(255,107,107,.15);
    --shadow-sm:0 8px 22px -12px rgba(0,0,0,.65),0 1px 0 rgba(255,255,255,.045) inset;
    --shadow-md:0 18px 42px -18px rgba(0,0,0,.8),0 0 24px -10px rgba(255,122,51,.16);
    color-scheme:dark;
  }
  *{box-sizing:border-box}
  [hidden]{display:none!important}
  html,body{margin:0;padding:0}
  body{
    background:var(--bg);color:var(--ink);font-family:var(--sans);
    font-size:14px;line-height:1.6;-webkit-font-smoothing:antialiased;
    text-rendering:optimizeLegibility;min-height:100vh;
  }
  body::before{
    content:"";position:fixed;inset:0 0 auto 0;height:360px;pointer-events:none;z-index:0;
    background:
      radial-gradient(55% 90% at 50% 0%,var(--accent-soft),transparent 70%),
      radial-gradient(circle at 1px 1px,var(--line) 1px,transparent 0);
    background-size:auto,22px 22px;
    -webkit-mask-image:linear-gradient(#000 0%,transparent 100%);
            mask-image:linear-gradient(#000 0%,transparent 100%);
  }
  .wrap{position:relative;z-index:1;max-width:var(--wrap);margin:0 auto;padding:40px 22px 60px}

  /* 顶栏 */
  header{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:22px}
  .brand{display:flex;align-items:center;gap:13px;min-width:0}
  .mark{width:40px;height:40px;border-radius:12px;flex:0 0 auto;position:relative;overflow:hidden;
    background:linear-gradient(140deg,var(--accent),var(--accent-strong));
    box-shadow:0 10px 24px -10px rgba(255,106,31,.75)}
  .mark::before{content:"";position:absolute;left:10px;right:10px;bottom:11px;height:3px;border-radius:2px;background:#fff;opacity:.55}
  .mark::after{content:"";position:absolute;left:10px;top:11px;width:12px;height:12px;border-radius:50%;
    border:3px solid #fff;background:transparent}
  h1{font-size:21px;line-height:1.25;margin:0;font-weight:700;letter-spacing:.2px}
  h1 small{font-size:11px;font-weight:600;color:var(--accent);background:var(--accent-soft);
    padding:2px 8px;border-radius:999px;margin-left:8px;vertical-align:middle;letter-spacing:.6px}
  .sub{color:var(--muted);font-size:12.5px;margin-top:4px}
  .actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .btn{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 14px;
    border:1px solid var(--line);border-radius:11px;background:var(--bg-card);
    color:var(--ink-2);font-size:13px;font-weight:500;font-family:inherit;cursor:pointer;text-decoration:none;
    box-shadow:var(--shadow-sm);
    transition:border-color .18s,color .18s,transform .18s,box-shadow .18s}
  .btn:hover{border-color:var(--accent);color:var(--accent);transform:translateY(-1px);box-shadow:var(--shadow-md)}
  .btn:active{transform:translateY(0)}
  .btn:disabled{opacity:.55;cursor:default;transform:none;box-shadow:var(--shadow-sm)}
  .btn.icon{width:36px;padding:0;justify-content:center}
  .btn.primary{background:linear-gradient(140deg,var(--accent),var(--accent-strong));border-color:transparent;color:#fff;
    box-shadow:0 10px 24px -10px rgba(255,106,31,.8)}
  .btn.primary:hover{color:#fff;filter:brightness(1.06);border-color:transparent}
  .btn svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:0 0 auto}
  .theme-sun{display:none}
  html[data-theme="dark"] .theme-sun{display:block}
  html[data-theme="dark"] .theme-moon{display:none}

  /* 总览横幅 */
  .banner{position:relative;overflow:hidden;display:flex;align-items:center;gap:14px;padding:18px 22px;margin-bottom:14px;
    background:var(--bg-card);border:1px solid var(--line);border-radius:var(--r-lg);
    box-shadow:var(--shadow-sm)}
  .banner::after{content:"";position:absolute;inset:0 0 auto 0;height:3px;
    background:linear-gradient(90deg,var(--ok),var(--ok));opacity:.9}
  .banner.warn::after{background:linear-gradient(90deg,var(--warn),var(--accent))}
  .banner.down::after{background:linear-gradient(90deg,var(--danger),#ff8a5b)}
  .banner.unknown::after{background:linear-gradient(90deg,var(--line-strong),var(--accent))}
  .dot{width:12px;height:12px;border-radius:50%;background:var(--muted);flex:0 0 auto}
  .dot.up{background:var(--ok);box-shadow:0 0 0 5px var(--ok-soft);animation:pulse 2.4s ease-out infinite}
  .dot.warn{background:var(--warn);box-shadow:0 0 0 5px var(--warn-soft)}
  .dot.down{background:var(--danger);box-shadow:0 0 0 5px var(--danger-soft);animation:pulse 1.4s ease-out infinite}
  .dot.unknown{background:var(--muted);box-shadow:0 0 0 5px var(--bg-soft)}
  @keyframes pulse{0%{box-shadow:0 0 0 0 var(--ok-soft)}70%{box-shadow:0 0 0 10px transparent}100%{box-shadow:0 0 0 0 transparent}}
  .banner .txt{font-weight:700;font-size:16px;letter-spacing:.2px;min-width:0}
  .banner .txt small{display:block;font-weight:400;color:var(--muted);font-size:12px;margin-top:1px}
  .banner .right{margin-left:auto;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}
  .chip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 11px;border-radius:999px;
    font-size:12px;font-weight:600;font-family:var(--mono);border:1px solid var(--line);background:var(--bg-soft);color:var(--ink-2)}
  .chip i{width:7px;height:7px;border-radius:50%;background:var(--muted)}
  .chip.ok{color:var(--ok);background:var(--ok-soft);border-color:transparent}
  .chip.ok i{background:var(--ok)}
  .chip.warn{color:var(--warn);background:var(--warn-soft);border-color:transparent}
  .chip.warn i{background:var(--warn)}
  .chip.bad{color:var(--danger);background:var(--danger-soft);border-color:transparent}
  .chip.bad i{background:var(--danger)}
  .chip.time{font-family:var(--mono);font-weight:500;color:var(--muted)}

  .sec-title{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:24px 0 10px}
  .sec-title h2{font-size:13px;margin:0;font-weight:700;letter-spacing:.5px;color:var(--ink-2)}
  .sec-title h2::before{content:"";display:inline-block;width:3px;height:12px;border-radius:2px;background:var(--accent);margin-right:9px;vertical-align:-1px}
  .sec-title span{font-size:12px;color:var(--muted)}

  .panel{background:var(--bg-card);border:1px solid var(--line);border-radius:var(--r);
    box-shadow:var(--shadow-sm);padding:6px 20px 14px;margin-bottom:14px}

  /* 时间轴 */
  .tl-head{display:flex;align-items:center;gap:16px;padding:12px 12px 8px;color:var(--muted);font-size:11.5px}
  .tl-head .spacer{flex:0 0 216px}
  .ticks{flex:1 1 auto;display:flex;justify-content:space-between;font-family:var(--mono)}
  .tl-head .spacer2{flex:0 0 90px;text-align:right}
  .tl-head .spacer3{flex:0 0 64px}
  .tl-row{display:flex;align-items:center;gap:16px;padding:11px 12px;border-top:1px solid var(--line);border-radius:10px;
    transition:background .15s}
  .tl-row:hover{background:var(--bg-hover)}
  .tl-name{flex:0 0 216px;min-width:0;display:flex;align-items:center;gap:8px}
  .tl-ico{width:34px;height:34px;border-radius:10px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;
    background:var(--bg-soft);color:var(--muted)}
  .tl-ico svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
  .tl-row.up .tl-ico{color:var(--ok);background:var(--ok-soft)}
  .tl-row.warn .tl-ico{color:var(--warn);background:var(--warn-soft)}
  .tl-row.down .tl-ico{color:var(--danger);background:var(--danger-soft)}
  .tl-name .txt{min-width:0}
  .tl-name b{display:flex;align-items:center;gap:7px;font-weight:600;font-size:13.5px;letter-spacing:.2px;white-space:nowrap;flex:0 1 auto}
  .nm{color:inherit}
  .nm:hover{color:var(--accent)}
  .tl-name i{display:block;color:var(--muted);font-size:11.5px;font-style:normal;font-family:var(--mono);
    overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .bars{flex:1 1 auto;display:flex;gap:2px;height:30px;align-items:stretch;min-width:120px}
  .b{flex:1 1 0;min-width:2px;border-radius:3px;background:var(--bg-soft);transition:transform .12s,filter .12s}
  .b:hover{transform:scaleY(1.18);filter:brightness(1.08)}
  .b.ok{background:linear-gradient(180deg,color-mix(in srgb,var(--ok) 78%,#fff),var(--ok))}
  html[data-theme="dark"] .b.ok{background:linear-gradient(180deg,var(--ok),color-mix(in srgb,var(--ok) 72%,#000))}
  .b.partial{background:linear-gradient(180deg,color-mix(in srgb,var(--warn) 78%,#fff),var(--warn))}
  .b.bad{background:linear-gradient(180deg,color-mix(in srgb,var(--danger) 78%,#fff),var(--danger))}
  .tl-stat{flex:0 0 90px;text-align:right;font-family:var(--mono);font-size:11.5px;color:var(--muted)}
  .tl-stat b{display:block;font-size:13px;color:var(--ink);font-weight:600}
  .tl-go{flex:0 0 64px;display:flex;justify-content:flex-end}
  .go{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:30px;min-width:58px;padding:0 10px;
    border:1px solid var(--line);border-radius:9px;background:var(--bg-card);color:var(--ink-2);
    font-size:12px;font-weight:600;font-family:inherit;cursor:pointer;text-decoration:none;
    transition:border-color .15s,color .15s,background .15s,transform .15s}
  .go:hover{border-color:var(--accent);color:var(--accent);background:var(--accent-soft);transform:translateY(-1px)}
  .go svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .go.none{visibility:hidden}

  /* 分组折叠：主站有 6 个域名，默认收成一行，点开才看明细 */
  .tl-row.group{cursor:pointer;user-select:none;-webkit-user-select:none}
  .tl-row.group .tl-name b{gap:8px}
  .tl-row.group:hover{background:var(--bg-hover)}
  /* 箭头槽位所有行都占同样宽度，保证图标与名字左对齐 */
  .chev{width:14px;height:14px;flex:0 0 14px;display:flex;align-items:center;justify-content:center;color:var(--muted);transition:transform .22s,color .22s}
  .chev svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;display:block}
  .tl-row.group.open .chev{transform:rotate(90deg);color:var(--accent)}
  .badge{font-family:var(--mono);font-size:10.5px;font-weight:600;letter-spacing:.02em;color:var(--muted);
    background:var(--bg-soft);border:1px solid var(--line);border-radius:999px;padding:0 7px;line-height:17px;white-space:nowrap}
  .tl-name .txt{flex:1 1 auto;overflow:hidden}
  .tl-name b{overflow:hidden}
  .tl-name b .nmname{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
  .tl-sub{background:color-mix(in srgb,var(--bg-soft) 45%,transparent);border-radius:10px;margin:2px 0 6px}
  .tl-sub[hidden]{display:none}
  .tl-row.sub{border-top:1px solid color-mix(in srgb,var(--line) 55%,transparent);background:transparent}
  .tl-row.sub:first-child{border-top:0}
  .tl-row.sub .tl-name b{font-weight:500;font-size:12.5px;color:var(--ink-2)}
  .tl-row.sub .bars{height:20px}
  .tl-row.sub .tl-stat b{font-size:12px}
  .legend{display:flex;flex-wrap:wrap;gap:16px;color:var(--muted);font-size:11.5px;margin:6px 12px 0;
    padding-top:12px;border-top:1px solid var(--line)}
  .legend span{display:inline-flex;align-items:center;gap:6px}
  .legend i{display:inline-block;width:16px;height:9px;border-radius:3px;background:var(--bg-soft)}
  .legend i.ok{background:var(--ok)}
  .legend i.partial{background:var(--warn)}
  .legend i.bad{background:var(--danger)}
  .legend .r{margin-left:auto}
  .pill{display:inline-flex;align-items:center;gap:5px;font-size:11px;padding:1px 8px;border-radius:999px;
    border:1px solid var(--line);color:var(--ink-2);background:var(--bg-soft);white-space:nowrap;font-weight:600}
  .pill.up{color:var(--ok);background:var(--ok-soft);border-color:transparent}
  .pill.warn{color:var(--warn);background:var(--warn-soft);border-color:transparent}
  .pill.down{color:var(--danger);background:var(--danger-soft);border-color:transparent}
  .pill.unknown{color:var(--muted);background:var(--bg-soft);border-color:var(--line)}

  /* 事件流 */
  .ev-empty{color:var(--muted);font-size:12.5px;padding:14px 12px 12px;display:flex;align-items:center;gap:10px}
  .ev-empty svg{width:18px;height:18px;fill:none;stroke:var(--ok);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:0 0 auto}
  .ev{position:relative;padding:2px 12px 18px 36px}
  .ev:last-child{padding-bottom:8px}
  .ev::before{content:"";position:absolute;left:14px;top:11px;width:9px;height:9px;border-radius:50%;
    background:var(--ok);box-shadow:0 0 0 4px var(--ok-soft)}
  .ev.down::before{background:var(--danger);box-shadow:0 0 0 4px var(--danger-soft)}
  .ev.warn::before{background:var(--warn);box-shadow:0 0 0 4px var(--warn-soft)}
  .ev::after{content:"";position:absolute;left:18px;top:22px;bottom:0;width:1px;background:var(--line)}
  .ev:last-child::after{display:none}
  .ev-time{font-family:var(--mono);font-size:11.5px;color:var(--muted)}
  .ev-body{font-size:13px;margin-top:1px}
  .ev-body b{font-weight:600}
  .ev-body em{font-style:normal;color:var(--muted)}
  .ev-detail{font-family:var(--mono);font-size:11.5px;color:var(--danger);margin-top:3px;
    background:var(--danger-soft);padding:3px 8px;border-radius:6px;display:inline-block}

  footer{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;
    color:var(--muted);font-size:12px;margin-top:24px;padding-top:16px;border-top:1px solid var(--line);align-items:center}
  footer .links{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
  a{color:var(--accent);text-decoration:none}
  a:hover{color:var(--accent-strong)}
  :where(button,a):focus-visible{outline:2px solid var(--accent);outline-offset:3px}

  @media (max-width:860px){
    .tl-head .spacer,.tl-name{flex-basis:170px}
  }
  @media (max-width:720px){
    .wrap{padding:26px 14px 44px;max-width:100vw;overflow-x:hidden}
    header{align-items:flex-start}
    .tl-head .spacer,.tl-name{flex-basis:112px}
    .tl-name b{white-space:normal;flex-wrap:wrap;row-gap:2px}
    .tl-name .txt{min-width:0}
    .tl-head .spacer2,.tl-stat{flex-basis:54px;font-size:10.5px}
    .tl-stat b{font-size:11.5px}
    .tl-head .spacer3,.tl-go{flex-basis:0;display:none}
    .tl-ico{display:none}
    .bars{height:24px;gap:0;min-width:0}
    .bars .b{min-width:1px;border-radius:1.5px}
    .tl-row{gap:8px;padding:10px 6px}
    .tl-head,.panel{padding-left:8px;padding-right:8px}
    .banner{padding:16px 16px}
    .banner .right{margin-left:0}
    .ticks span:nth-child(even){visibility:hidden}
  }
  @media (prefers-reduced-motion:reduce){.dot.up,.dot.down{animation:none}.btn,.go,.b{transition:none}}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="brand">
      <span class="mark" aria-hidden="true"></span>
      <div>
        <h1>${esc(title)}<small>STATUS</small></h1>
        <div class="sub">旁路监控 · 每 ${snap.intervalSec}s 探测一轮 · 时间轴每格 ${snap.bucketMinutes} 分钟 · 与主站不同平台</div>
      </div>
    </div>
    <div class="actions">
      <a class="btn primary" href="${HOME_URL}" target="_blank" rel="noopener">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11.2 12 4l8.5 7.2"/><path d="M5.5 10.2V20h13v-9.8"/><path d="M10 20v-5.5h4V20"/></svg>
        返回主站
      </a>
      <button class="btn" id="refresh" type="button">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.3h-4.3"/></svg>
        立即探测
      </button>
      <button class="btn icon" id="theme" type="button" aria-label="切换深浅色" title="切换深浅色">
        <svg class="theme-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.1"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/></svg>
        <svg class="theme-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.2 14.4a7.6 7.6 0 0 1-10.6-9 8.2 8.2 0 1 0 10.6 9z"/></svg>
      </button>
    </div>
  </header>

  <div class="banner ${snap.overall}" id="banner">
    <span class="dot ${snap.overall}" id="overall-dot"></span>
    <div class="txt"><span id="overall-text">${esc(bannerText(snap))}</span><small id="overall-sub">最近 ${hours} 小时</small></div>
    <div class="right" id="overall-chips">
      <span class="chip ok"><i></i><b id="c-ok">${okCount}</b>&nbsp;正常</span>
      <span class="chip warn" id="c-warn-w" hidden><i></i><b id="c-warn">0</b>&nbsp;异常</span>
      <span class="chip bad" id="c-bad-w" hidden><i></i><b id="c-bad">0</b>&nbsp;不可用</span>
      <span class="chip time" id="c-time">—</span>
    </div>
  </div>

  <div class="sec-title">
    <h2>最近 ${hours} 小时</h2>
    <span id="probe-count"></span>
  </div>
  <div class="panel">
    <div class="tl-head">
      <span class="spacer">服务</span>
      <span class="ticks">${ticks.map((t) => `<span>${esc(t)}</span>`).join('')}</span>
      <span class="spacer2">可用率</span>
      <span class="spacer3"></span>
    </div>
    <div id="rows"></div>
    <div class="legend">
      <span><i class="ok"></i>全部探测通过</span>
      <span><i class="partial"></i>部分失败</span>
      <span><i class="bad"></i>全部失败</span>
      <span><i></i>无数据</span>
      <span class="r">点带 ⌄ 的组名可展开明细 · 悬停格子看每秒级数据</span>
    </div>
  </div>

  <div class="sec-title">
    <h2>事件时间轴</h2>
    <span id="event-count"></span>
  </div>
  <div class="panel" id="events"></div>

  <footer>
    <span>只读探测 · 不发写请求 · 历史落盘于本机 · <span id="notify-state"></span></span>
    <span class="links">
      <a href="https://mcjf.site/" target="_blank" rel="noopener">主站</a>
      <a href="https://mcjf.site/mcjf/forum/" target="_blank" rel="noopener">论坛</a>
      <a href="https://netdisk.mcjf.site/" target="_blank" rel="noopener">网盘</a>
      <span>与主站同款视觉</span>
    </span>
  </footer>
</div>

<script>
const initial = ${data};
const NAME = { up: '正常', warn: '异常', down: '不可用', unknown: '待探测' };
const ICON = {
  site: '<path d="M3.5 11.2 12 4l8.5 7.2"/><path d="M5.5 10.2V20h13v-9.8"/><path d="M10 20v-5.5h4V20"/>',
  forum: '<path d="M4 5.5h16v10.5H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  netdisk: '<ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6"/><path d="M4.5 12v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6"/>',
  vpn: '<path d="M12 3.2 5 6v5.4c0 4.3 2.9 7.6 7 9.4 4.1-1.8 7-5.1 7-9.4V6z"/><path d="M9.4 12.1 11.4 14l3.4-3.6"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
  live: '<circle cx="12" cy="12" r="2.6"/><path d="M7.4 7.4a6.5 6.5 0 0 0 0 9.2M16.6 16.6a6.5 6.5 0 0 0 0-9.2"/><path d="M4.6 4.6a10.5 10.5 0 0 0 0 14.8M19.4 19.4a10.5 10.5 0 0 0 0-14.8"/>',
  b2: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h4a2 2 0 0 1 0 4H8zM8 13h4.5a2 2 0 0 1 0 4H8z"/>',
};
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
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

const OPEN_KEY = 'mcjf-status-open-groups';
function loadOpen() {
  let base = [];
  try {
    const v = JSON.parse(localStorage.getItem(OPEN_KEY) || '[]');
    if (Array.isArray(v)) base = v;
  } catch (e) {}
  // ?open=组名1,组名2 可强制展开（分享链接、通知里直达明细用）
  try {
    const q = new URLSearchParams(location.search).get('open');
    if (q) q.split(',').forEach(function (n) { n = n.trim(); if (n && base.indexOf(n) < 0) base.push(n); });
  } catch (e) {}
  return base;
}
function saveOpen(list) {
  try { localStorage.setItem(OPEN_KEY, JSON.stringify(list)); } catch (e) {}
}

function barsHtml(timeline, bucketMinutes) {
  return timeline.map(function (b) {
    let cls = 'none';
    if (b.total > 0) cls = b.ok === b.total ? 'ok' : (b.ok === 0 ? 'bad' : 'partial');
    const tip = fmtTime(b.t) + ' 起 ' + bucketMinutes + ' 分钟 · ' + b.total + ' 次探测 · '
      + (b.total - b.ok) + ' 次失败 · 平均 ' + fmtMs(b.avgMs);
    return '<div class="b ' + cls + '" title="' + tip + '"></div>';
  }).join('');
}

function statsOf(timeline) {
  let total = 0, ok = 0, msSum = 0, msCnt = 0;
  for (const b of timeline) {
    total += b.total; ok += b.ok;
    if (b.avgMs != null) { msSum += b.avgMs * b.ok; msCnt += b.ok; }
  }
  return { total: total, ok: ok, uptime: total ? Number((100 * ok / total).toFixed(2)) : null,
    avgMs: msCnt ? Math.round(msSum / msCnt) : null };
}

// 组的时间轴 = 组内所有目标的逐格合并（任一处失败即算该格不全通）
function aggregate(list) {
  const out = [];
  const n = list[0].timeline.length;
  for (let i = 0; i < n; i++) {
    let t = 0, total = 0, ok = 0, msSum = 0, msCnt = 0;
    for (const x of list) {
      const b = x.timeline[i];
      if (!b) continue;
      t = b.t; total += b.total; ok += b.ok;
      if (b.avgMs != null) { msSum += b.avgMs * b.ok; msCnt += b.ok; }
    }
    out.push({ t: t, total: total, ok: ok, avgMs: msCnt ? Math.round(msSum / msCnt) : null });
  }
  return out;
}

function worstOf(list) {
  if (list.some(function (t) { return t.status === 'down'; })) return 'down';
  if (list.some(function (t) { return t.status === 'warn'; })) return 'warn';
  if (list.every(function (t) { return t.status === 'unknown'; })) return 'unknown';
  return 'up';
}

function iconOf(id) {
  return ICON[id] || ICON[id.replace(/-\d+$/, '')] || ICON.site;
}

function rowHtml(o) {
  const uptime = o.uptime == null ? '—' : o.uptime + '%';
  const nameText = '<span class="nmname">' + esc(o.name) + '</span>';
  const name = (o.link && !o.group && !o.sub
      ? '<a class="nm" href="' + esc(o.link) + '" target="_blank" rel="noopener" title="打开 ' + esc(o.host) + '">' + nameText + '</a>'
      : nameText)
    + (o.badge ? '<span class="badge">' + esc(o.badge) + '</span>' : '')
    + '<span class="pill ' + o.status + '">' + (NAME[o.status] || esc(o.status)) + '</span>'
    + (o.code ? '<span style="font-family:var(--mono);font-weight:500;color:var(--muted);font-size:11px">' + esc(o.code) + '</span>' : '');
  const chev = '<span class="chev">' + (o.group
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>' : '') + '</span>';
  const go = o.link
    ? '<a class="go" href="' + esc(o.link) + '" target="_blank" rel="noopener" title="打开 ' + esc(o.host) + '">进入<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7"/><path d="M9 7h8v8"/></svg></a>'
    : '<span class="go none" aria-hidden="true"></span>';
  const cls = ['tl-row', o.status];
  if (o.group) cls.push('group');
  if (o.group && o.open) cls.push('open');
  if (o.sub) cls.push('sub');
  return '<div class="' + cls.join(' ') + '"'
    + (o.group ? ' data-group="' + esc(o.group) + '" role="button" tabindex="0" aria-expanded="' + (o.open ? 'true' : 'false') + '"' : '')
    + (o.tip ? ' title="' + esc(o.tip) + '"' : '')
    + '>'
    + '<div class="tl-name">' + chev
    + '<span class="tl-ico"><svg viewBox="0 0 24 24" aria-hidden="true">' + iconOf(o.icon || 'site') + '</svg></span>'
    + '<span class="txt"><b>' + name + '</b><i title="' + esc(o.url || '') + '">' + esc(o.host) + '</i></span></div>'
    + '<div class="bars">' + barsHtml(o.timeline, o.bucketMinutes) + '</div>'
    + '<div class="tl-stat"><b>' + uptime + '</b>' + fmtMs(o.ms != null ? o.ms : o.avgMs) + '</div>'
    + '<div class="tl-go">' + (o.group ? '' : go) + '</div>'
    + '</div>';
}

function hostOf(url) {
  return String(url).replace('https://', '').replace('http://', '');
}

function targetRow(t, snap, extra) {
  const sub = extra && extra.sub;
  return rowHtml({
    status: t.status, name: t.name, url: t.url,
    host: sub && t.note ? t.note : hostOf(t.url),
    link: t.link, code: t.code,
    timeline: t.timeline, bucketMinutes: snap.bucketMinutes,
    uptime: t.uptime, ms: t.ms, icon: t.id, sub: sub,
  });
}

function renderRows(snap) {
  const host = document.getElementById('rows');
  const open = loadOpen();
  const groups = new Map();
  const order = [];
  snap.targets.forEach(function (t) {
    if (t.group) {
      if (!groups.has(t.group)) { groups.set(t.group, []); order.push({ kind: 'group', name: t.group }); }
      groups.get(t.group).push(t);
    } else {
      order.push({ kind: 'one', t: t });
    }
  });

  host.innerHTML = order.map(function (item) {
    if (item.kind === 'one') return targetRow(item.t, snap);
    const list = groups.get(item.name);
    const timeline = aggregate(list);
    const st = statsOf(timeline);
    const isOpen = open.indexOf(item.name) >= 0;
    const head = rowHtml({
      status: worstOf(list), name: item.name, host: list.length + ' 个网址 · ' + list.map(function (x) { return hostOf(x.url).replace(/[/]$/, ''); }).join(' · '),
      url: '', link: '', code: '', timeline: timeline, bucketMinutes: snap.bucketMinutes,
      uptime: st.uptime, avgMs: st.avgMs, icon: list[0].id, badge: '',
      group: item.name, open: isOpen,
    });
    const subs = list.map(function (t) { return targetRow(t, snap, { sub: true }); }).join('');
    return head + '<div class="tl-sub" data-sub="' + esc(item.name) + '"' + (isOpen ? '' : ' hidden') + '>' + subs + '</div>';
  }).join('');
}

document.addEventListener('click', function (e) {
  const row = e.target.closest ? e.target.closest('.tl-row.group') : null;
  if (!row) return;
  if (e.target.closest('a')) return;
  const name = row.getAttribute('data-group');
  const sub = document.querySelector('.tl-sub[data-sub="' + name + '"]');
  const open = loadOpen();
  const i = open.indexOf(name);
  const nowOpen = i < 0;
  if (nowOpen) open.push(name); else open.splice(i, 1);
  saveOpen(open);
  row.classList.toggle('open', nowOpen);
  row.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
  if (sub) sub.hidden = !nowOpen;
});
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const row = e.target.closest ? e.target.closest('.tl-row.group') : null;
  if (!row) return;
  e.preventDefault();
  row.click();
});

function renderEvents(snap) {
  const host = document.getElementById('events');
  const evs = snap.events || [];
  if (!evs.length) {
    host.innerHTML = '<div class="ev-empty"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.6 2.6L16 9.5"/></svg>最近 ' + snap.windowHours + ' 小时内没有状态变化，一切平稳。</div>';
    return;
  }
  host.innerHTML = evs.map(function (e) {
    const cls = e.to === 'down' ? 'down' : e.to === 'warn' ? 'warn' : '';
    const detail = (e.to === 'down' || e.to === 'warn') && e.err
      ? '<div class="ev-detail">' + esc(e.err) + (e.ms ? ' · ' + fmtMs(e.ms) : '') + '</div>'
      : '';
    return '<div class="ev ' + cls + '">'
      + '<div class="ev-time">' + fmtDayTime(e.t) + '</div>'
      + '<div class="ev-body"><b>' + esc(e.name) + '</b> <em>由</em> ' + (NAME[e.from] || esc(e.from))
      + ' <em>转为</em> ' + (NAME[e.to] || esc(e.to)) + '</div>'
      + detail
      + '</div>';
  }).join('');
}

function render(snap) {
  renderRows(snap);
  renderEvents(snap);
  const overall = snap.overall;
  document.getElementById('banner').className = 'banner ' + overall;
  const dot = document.getElementById('overall-dot');
  dot.className = 'dot ' + overall;
  document.getElementById('overall-text').textContent =
    overall === 'up' ? '全部服务正常'
      : overall === 'down' ? snap.down + ' 项服务不可用'
      : overall === 'warn' ? snap.warn + ' 项服务异常' : '正在首次探测…';
  const okCount = snap.targets.filter(function (t) { return t.status === 'up'; }).length;
  document.getElementById('c-ok').textContent = okCount;
  document.getElementById('c-warn').textContent = snap.warn || 0;
  document.getElementById('c-bad').textContent = snap.down || 0;
  document.getElementById('c-warn-w').hidden = !snap.warn;
  document.getElementById('c-bad-w').hidden = !snap.down;
  document.getElementById('c-time').textContent = '更新于 ' + fmtTime(snap.updatedAt);
  const siteCount = snap.targets.filter(function (t) { return t.group; }).length;
  const svcCount = snap.targets.length - siteCount;
  document.getElementById('overall-sub').textContent = '最近 ' + snap.windowHours + ' 小时 · '
    + (siteCount ? siteCount + ' 个网址 + ' + svcCount + ' 个服务' : snap.targets.length + ' 个目标');
  const probes = snap.targets.reduce(function (n, t) { return n + (t.probes || 0); }, 0);
  document.getElementById('probe-count').textContent = probes + ' 次探测 · ' + snap.targets.length + ' 个目标';
  document.getElementById('event-count').textContent = (snap.events || []).length + ' 条';
  const ns = document.getElementById('notify-state');
  if (ns) ns.textContent = snap.notify && snap.notify.enabled ? '异常告警：' + snap.notify.channel : '异常告警：未配置';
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
  btn.disabled = true; btn.lastChild.textContent = '探测中…';
  try { await fetch('/api/refresh', { method: 'POST' }); } catch (e) {}
  await tick();
  btn.disabled = false; btn.lastChild.textContent = '立即探测';
});

render(initial);
setInterval(tick, 20000);
</script>
</body>
</html>`;
}
