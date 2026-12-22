// CSS 关键选择器闸门。
//
// 起因是一次真事故:一次「整段替换 CSS」的编辑用了 `s[:i] + 新 + s[j:]`,
// 而首屏那 87 行**正好夹在两个标记中间**,连带一起被删掉,推到线上成了裸 HTML。
//
// ★ 最难受的不是删错,是**它溜过了所有闸门**:
//   159 条测试全绿、`node --check` 也过 —— 因为 CSS **既没有语法检查、也没有测试**。
//   同一类错误当天犯了四次,前三次都被测试或 --check 当场逮住,只有落在 CSS 上的这次跑掉了。
//
// 所以这道闸只做一件很笨但很有效的事:**关键选择器少一个就红**。
// 它挡不住样式写歪,但能挡住「整块消失」—— 而整块消失正是最贵、最难在 review 里看出来的那种。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAW_CSS = fs.readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/styles.css'), 'utf8');
// ★ 扫描前先剥掉注释。
//   踩过:注释里为了解释"为什么不能再写 `.main{padding-bottom:58px}`",
//   把那段被禁的代码原样引了一遍 —— 正则扫的是纯文本,于是**解释触发了它自己解释的那条规则**。
//   (同一个形状今天第二次:脱敏那一发的 commit message 也把被脱敏的词原样引了一遍。)
//   闸门要读的是 CSS,不是散文。
const CSS = RAW_CSS.replace(/\/\*[\s\S]*?\*\//g, '');

// 每一条都对应「没了就有一整块界面变成裸 HTML」的地方。
// 加新界面时把它的根选择器加进来 —— 这份清单的价值全在于它被维护。
const REQUIRED = [
  // 骨架:透明玻璃卡片 + 悬浮顶栏/底栏 + 首页时钟、图标网格和底部组件行
  '.glass-card', '.glass', '.wgt', '.card', '.sec-label', '.meta-caps', '.tile-icon', '.sb-ic', '.round-btn', '.btn',
  '.topbar', '.dock', '.dock-btn', '.nav-menu',
  '.home-view', '.sbh-date', '.tp-time', '.tp-sh', '.sb-desk', '.sb-app', '.tile-grid', '.tile',
  '.home-widgets', '.player-w', '.pw-vinyl', '.pw-bar', '.pw-btn', '.anniv-w',
  '.mem-stacks', '.mem-stack', '.more-view', '.more-card',
  // Space:名片、发帖框、时间线、编辑页
  '.space-view', '.pf-card', '.pf-cover', '.pf-avatar', '.pf-gallery', '.pf-custom',
  '.bx-compose', '.bx-feed', '.bx-post', '.bx-imgs', '.sub', '.zone', '.gal-grid',
  // 各页面的根
  '.composer', '.bubble', '.message-list',
  '.cv-strip', '.console-view', '.memory-view', '.chat-view', '.term-view',
  '.event-list', '.memory-list', '.quota-panel', '.memory-reader',
];

test('关键选择器一个都不能少(挡「整块 CSS 消失」)', () => {
  const missing = REQUIRED.filter((sel) => !CSS.includes(sel));
  assert.deepEqual(missing, [], `styles.css 里少了这些选择器:${missing.join(' ')}`);
});

// ★ 这条第一版是**搭便车**的:它从 `.home-sky{` 往后 grep 第一个 aspect-ratio,
//   首屏改版后那个盒子已经不带比例了,它却顺手匹配到了后面别的盒子的比例,照样绿。
//   断言必须**点名**它真正要管的那个盒子。(星空首页已随旧主题退役,这条教训留着。)
//   (同一个坑今天第三次:断言卡在别人也满足的条件上,就永远不会红。)
function ruleFor(sel) {
  const i = CSS.indexOf(`${sel}{`);
  return i < 0 ? '' : CSS.slice(i, CSS.indexOf('}', i));
}

test('row-reverse 下不许再写 justify-content:flex-end —— 它俩会互相抵消', () => {
  // 真机上暴露过:自己的消息整行贴到了**左边**。
  // `flex-direction:row-reverse` 把主轴翻过来,main-end 因此在左;
  // 再写 `justify-content:flex-end` 就是"推到左边",正好抵消掉 row-reverse 想要的效果。
  // 头像确实到了气泡右侧(所以半对),可整行位置反了。row-reverse 下要靠右得用 flex-start。
  //
  // ★ 这个 bug **只有短消息看得出来** —— 长回复占满 76% 宽度,贴左贴右几乎没差别,
  //   而我自测用的正是长文本。**样本的形状把 bug 藏住了**:不是没验,是验的东西碰不到它。
  const rule = /\.message-row\.me\{([^}]*)\}/.exec(CSS);
  assert.ok(rule, '找不到 .message-row.me');
  const body = rule[1];
  if (/flex-direction:\s*row-reverse/.test(body)) {
    assert.ok(!/justify-content:\s*flex-end/.test(body),
      'row-reverse 配 flex-end 会把整行推到左边 —— 要靠右请用 flex-start');
  }
});

test('悬浮底栏:固定在底部、躲开 home indicator', () => {
  // 底栏是**悬浮胶囊**:position:fixed,离底边留一截。
  // ★ env() 在无头浏览器里恒等于 0,截图验不出来 —— 只能在这里钉住。
  const dock = ruleFor('.dock');
  assert.match(dock, /position:\s*fixed/, '.dock 必须是 fixed 悬浮');
  assert.match(dock, /bottom:[^;]*env\(safe-area-inset-bottom\)/, '.dock 的 bottom 没算底部安全区');
  const space = /--dock-space:([^;]+);/.exec(CSS);
  assert.ok(space, '缺 --dock-space(内容给底栏让出的高度)');
  assert.match(space[1], /var\(--dock-h\)/, '--dock-space 要包含底栏本身的高度');
  assert.match(space[1], /env\(safe-area-inset-bottom\)/, '--dock-space 要包含底部安全区');
});

test('给底栏让位只在 .main 一处:内容不从透明底栏下面穿过', () => {
  // 藏元素和撤空间是两件事,反过来,**加元素和留空间也是两件事**。两处都留就是双倍空白。
  // ★ 让位的地方从 .content 挪到了 .main:底栏现在是不带模糊的透明玻璃,
  //   内容要是还从它底下滚过去,字会直接穿出来。把这一段留在滚动区**外面**,就没有东西会到它下面。
  const mainPads = [...CSS.matchAll(/(^|[\n}])\.main\{[^}]*padding-bottom:\s*([^;}]+)/g)].map((m) => m[2].trim());
  assert.ok(mainPads.length, '找不到 .main 的 padding-bottom');
  assert.match(mainPads.at(-1), /var\(--dock-space\)/,
    `最后一条 .main 的 padding-bottom 是「${mainPads.at(-1)}」,没给悬浮底栏让位`);
  const contentRules = [...CSS.matchAll(/\.content\{([^}]*)\}/g)].map((m) => m[1]);
  assert.ok(contentRules.length, '找不到 .content');
  for (const body of contentRules) {
    assert.doesNotMatch(body, /--dock-space/, '.content 不该再留一份底栏的位置(.main 已经留了)');
  }
});

test('键盘弹起时底栏让开,给它留的那段空白也跟着收', () => {
  // 手机上输入框聚焦 = 软键盘弹起,悬浮底栏会被顶到输入框上面,挡住正在打的字。
  // 聊天输入栏和 Space 的发帖框都要管。
  for (const box of ['.composer-bar', '.bx-compose']) {
    const sel = `body:has(${box} textarea:focus)`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(CSS, new RegExp(`${sel} \\.dock\\{display:none\\}`), `${box} 输入时底栏没有让开`);
    assert.match(CSS, new RegExp(`${sel} \\.main\\{padding-bottom:[^}]*env\\(safe-area-inset-bottom\\)`),
      `${box} 输入时 .main 还留着 --dock-space 那么高的空白(或者丢了安全区)`);
  }
});

test('材质:白色底层 0.09、不做磨砂模糊;气泡和图标底座用定稿的透明度', () => {
  // 这套视觉和参考原版唯一的材质差别。数值是定稿,改动要有意为之。
  assert.match(CSS, /--glass:rgba\(255,255,255,0\.09\)/, '卡片/顶栏/底栏/输入栏的白色底层应为 0.09');
  // 同一个选择器在基础层和主题层各有一条,后写的那条才是生效的。
  const lastRule = (sel) => {
    const i = CSS.lastIndexOf(`\n${sel}{`);
    return i < 0 ? '' : CSS.slice(i, CSS.indexOf('}', i));
  };
  for (const sel of ['.topbar', '.dock', '.composer-bar', '.pf-card', '.bx-feed']) {
    assert.match(lastRule(sel), /background:var\(--glass\)/, `${sel} 没用 --glass 这层底`);
  }
  const bubbles = [...CSS.matchAll(/(^|[\n}])(\.message-row\.me )?\.bubble\{([^}]*)\}/g)];
  const them = bubbles.filter((m) => !m[2]).at(-1);
  const me = bubbles.filter((m) => m[2]).at(-1);
  assert.match(them[3], /background:rgba\(245,250,255,0\.09\)/, '对方气泡应为 0.09');
  assert.match(me[3], /background:rgba\(102,150,226,0\.06\)/, '自己气泡应为 0.06');
  assert.match(CSS, /\.sb-ic,\s*\.tile-icon\{[^}]*linear-gradient\(160deg,rgba\(255,255,255,0\.15\),rgba\(255,255,255,0\.06\)\)/,
    '图标底座应为 0.15→0.06 的渐变');
  // 没有任何一条规则还在做模糊。
  const blurs = [...CSS.matchAll(/backdrop-filter:\s*([^;}]+)/g)].map((m) => m[1].trim()).filter((v) => v !== 'none' && !v.startsWith('var(--glass-filter'));
  assert.deepEqual(blurs, [], `还有规则在做磨砂模糊:${blurs.join(' / ')}`);
  assert.match(CSS, /--glass-filter:none/, '--glass-filter 应为 none');
});

test('图标工艺:底座 38–53px 自适应,图案 43%,圆角 32%', () => {
  assert.match(CSS, /--dk-ic:clamp\(38px,calc\(var\(--dk-row\) - 28px\),53px\)/, '底座尺寸的 clamp 丢了');
  const base = /\.sb-ic,\s*\.tile-icon\{([^}]*)\}/.exec(CSS);
  assert.ok(base, '找不到图标底座');
  assert.match(base[1], /border-radius:calc\(var\(--ic\)\*\.32\)/, '圆角应为底座的 32%');
  const glyph = /\.sb-ic svg,\s*\.tile-icon svg\{([^}]*)\}/.exec(CSS);
  assert.ok(glyph, '找不到图标图案');
  assert.match(glyph[1], /width:calc\(var\(--ic\)\*\.43\)/, '图案应为底座的 43%');
  assert.match(glyph[1], /stroke:#fff/, '图案应为白线');
  assert.match(glyph[1], /drop-shadow/, '图案的浮雕投影丢了');
});

test('首屏:时钟到 App 行 44px;组件行间距 11px,纪念日是 clamp(112px,31vw,126px) 的正方形', () => {
  assert.match(CSS, /\.home-view \.sb-desk\{margin-top:44px\}/, '时钟与 App 行的间距应为 44px');
  const row = ruleFor('.home-widgets');
  assert.match(row, /--wg:clamp\(112px,31vw,126px\)/, '纪念日方块的边长不对');
  assert.match(row, /gap:11px/, '两个组件的间距应为 11px');
  assert.match(ruleFor('.home-widgets > .wgt'), /height:var\(--wg\)/, '两个组件应等高');
  assert.match(ruleFor('.anniv-w'), /width:var\(--wg\)/, '纪念日应为正方形');
  assert.match(ruleFor('.player-w'), /flex:1/, '音乐组件应吃掉剩余宽度');
});
