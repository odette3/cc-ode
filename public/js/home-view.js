// 首屏:日期 + 大时钟,下面一排四个 App,最底下一行等高组件 ——
// 左边黑胶音乐(js/music.js),右边纪念日方块。
// 版式、字号和图标工艺移植自 InternalBeyond-Mobile(见 THIRD-PARTY-NOTICES.md)。
//
// ★ 这一页只读 state,不碰 DOM。时钟每秒走一格靠 tickHomeClock():
//   壳(app.js)开一个定时器调它,它只改两段文字,不触发整页重绘 ——
//   整页 render() 会重建输入框、打断滚动,为了一个秒针不值得。
// ★ 纪念日方块用的是**已有的真数据**(设置里的 companion_since),
//   没填就如实留一道横线,不摆一个假数字。
import { esc, daysTogether, pad2 } from './util.js';
import { state, ICONS } from './state.js';
import { renderMusicWidget, renderMusicList } from './music.js';

const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

// 首屏的 App。★ 想在首屏加一个入口,在这里加一行 —— 四列网格会自己换行,
//   图标大小由 fitHomeGrid() 按可用高度重新算。
const TILES = [
  { tab: 'chat',     label: '私聊',   icon: 'chat' },
  { tab: 'memory',   label: '记忆库', icon: 'memory' },
  { tab: 'settings', label: '设置',   icon: 'settings' },
  { tab: 'more',     label: '更多',   icon: 'more' },
];

function homeDateLabel(d = new Date()) {
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()} / ${WEEKDAYS[d.getDay()]}`;
}

// 日期行分成两段,中间那道斜线由样式画(半透明、往里收一点),不是一个字符。
function homeDateHtml(d = new Date()) {
  return `<span>${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}</span><i aria-hidden="true"></i><span>${WEEKDAYS[d.getDay()]}</span>`;
}

function clockText(d = new Date()) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 白天 6–18 点给「云后的太阳」,其余给月牙。顶栏右侧那枚小图用的也是它。
function isDaytime(d = new Date()) {
  const h = d.getHours();
  return h >= 6 && h < 18;
}

// 壳每秒调一次。只在文字真的变了时才写 DOM,省得每秒触发一次排版。
function tickHomeClock(root = globalThis.document) {
  if (!root) return;
  const now = new Date();
  // 时钟是叠着的两层字(上面渐变字面、下面一层只出投影),两层要一起改。
  for (const clock of root.querySelectorAll('[data-home-clock]')) {
    if (clock.textContent !== clockText(now)) clock.textContent = clockText(now);
  }
  const date = root.querySelector('[data-home-date]');
  if (date && date.dataset.label !== homeDateLabel(now)) {
    date.dataset.label = homeDateLabel(now);
    date.innerHTML = homeDateHtml(now);
  }
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// 图标行的自适应尺寸。移植自 InternalBeyond-Mobile 桌面网格的算法(_dkOsFlow),
// 去掉了那边的分页和拖拽,留下「按格宽和可用高度定行高」这一段:
//   格宽      cellW = (网格内宽 - 列距×3) / 4
//   行距      rg    = round(clamp(cellW × 0.11, 8, 12))
//   理想行高  ROW   = clamp(round(cellW × 0.92), 76, 86),半行 U0 = (ROW - rg) / 2
//   可用高度里放得下的半行数  R  = max(需要的半行数, floor((avail + rg) / (U0 + rg)))
//   把可用高度均分给这些半行  uH = max(16, floor((avail - rg × (R - 1)) / R))
//   行高      --dk-row = 2 × uH + rg
// 样式里图标底座 = clamp(38px, 行高 - 28px, 53px),图案 = 底座 × 43%,圆角 = 底座 × 32%。
function homeGridMetrics({ gridWidth, available, rows = 1, columnGap = 9 }) {
  const cellW = (gridWidth - columnGap * 3) / 4;
  const rg = Math.round(clamp(cellW * 0.11, 8, 12));
  const ideal = clamp(Math.round(cellW * 0.92), 76, 86);
  const u0 = (ideal - rg) / 2;
  if (!Number.isFinite(available) || available <= 0) return { row: ideal, rg, icon: clamp(ideal - 28, 38, 53) };
  const units = Math.max(rows * 2, Math.floor((available + rg) / (u0 + rg)));
  const uH = Math.max(16, Math.floor((available - rg * (units - 1)) / units));
  const row = 2 * uH + rg;
  return { row, rg, icon: clamp(row - 28, 38, 53) };
}

// 壳在每次重绘和窗口变尺寸之后调。量不到(页面不在首屏、或者不在浏览器里)就什么都不做,
// 样式里有同一套数的回落值(--dk-row:84px)。
function fitHomeGrid(root = globalThis.document) {
  if (!root || typeof root.querySelector !== 'function') return null;
  const view = root.querySelector('.home-view');
  const grid = view && view.querySelector('.sb-desk');
  if (!grid || typeof grid.getBoundingClientRect !== 'function') return null;
  const style = globalThis.getComputedStyle ? globalThis.getComputedStyle(grid) : null;
  const padX = style ? parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) : 8;
  const padY = style ? parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) : 6;
  const rows = Math.max(1, Math.ceil(grid.children.length / 4));
  const widgets = view.querySelector('.home-widgets');
  const gridTop = grid.getBoundingClientRect().top;
  const limit = widgets ? widgets.getBoundingClientRect().top : view.getBoundingClientRect().bottom;
  const metrics = homeGridMetrics({
    gridWidth: grid.clientWidth - padX,
    // 组件行钉在底部;图标和它之间至少留 12px。
    available: limit - gridTop - padY - 12,
    rows,
  });
  view.style.setProperty('--dk-row', `${metrics.row}px`);
  view.style.setProperty('--dk-rg', `${metrics.rg}px`);
  return metrics;
}


// 纪念日方块:只有两行居中的字 —— 「A & B」和「N Days」。数据就是设置里的 companion_since。
function renderAnniversary(s) {
  const days = daysTogether(s.companion_since);
  const user = s.userName || '你';
  const ai = s.assistantName || 'AI';
  return `
    <button type="button" class="wgt anniv-w" data-action="tab" data-tab="settings" aria-label="${esc(user)} 和 ${esc(ai)}${days ? `,第 ${days} 天` : ',还没有记下纪念日'}">
      <span class="anniv-names"><span>${esc(user)}</span><em>&amp;</em><span>${esc(ai)}</span></span>
      <span class="anniv-days">${days ? `<b>${days}</b> ${days === 1 ? 'Day' : 'Days'}` : '<b aria-hidden="true">—</b> Days'}</span>
    </button>`;
}

function renderHome() {
  const s = state.settings || {};
  const now = new Date();
  return `
    <div class="home-view">
      <header class="sbh">
        <p class="sbh-date" data-home-date data-label="${esc(homeDateLabel(now))}">${homeDateHtml(now)}</p>
        <p class="tp-time"><span class="tp-face" data-home-clock>${clockText(now)}</span><span class="tp-sh" data-home-clock aria-hidden="true">${clockText(now)}</span></p>
      </header>
      <ul class="sb-desk" aria-label="应用">
        ${TILES.map((t) => `
          <li><button type="button" class="sb-app" data-action="tab" data-tab="${t.tab}">
            <span class="sb-ic">${ICONS[t.icon] || ''}</span>
            <span class="sb-t">${esc(t.label)}</span>
          </button></li>`).join('')}
      </ul>
      <div class="home-widgets">
        ${renderMusicWidget()}
        ${renderAnniversary(s)}
      </div>
    </div>
    ${renderMusicList()}`;
}

export { renderHome, tickHomeClock, fitHomeGrid, homeGridMetrics, homeDateLabel, clockText, isDaytime, TILES };
