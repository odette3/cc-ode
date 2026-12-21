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
  // 雾蓝主题的骨架:玻璃卡片 + 悬浮顶栏/底栏 + 首页时钟和图标网格
  '.glass-card', '.meta-caps', '.gold-dot', '.tile-icon', '.round-btn',
  '.topbar', '.dock', '.dock-btn', '.nav-menu',
  '.home-view', '.home-date', '.home-clock', '.tile-grid', '.tile',
  '.companion-card', '.recent-card', '.mem-stacks', '.mem-stack', '.more-view', '.more-card',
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
  // 雾蓝主题把底栏请回来了,但形态变成**悬浮胶囊**:position:fixed,离底边留一截。
  // ★ env() 在无头浏览器里恒等于 0,截图验不出来 —— 只能在这里钉住。
  const dock = ruleFor('.dock');
  assert.match(dock, /position:\s*fixed/, '.dock 必须是 fixed 悬浮');
  assert.match(dock, /bottom:[^;]*env\(safe-area-inset-bottom\)/, '.dock 的 bottom 没算底部安全区');
  const space = /--dock-space:([^;]+);/.exec(CSS);
  assert.ok(space, '缺 --dock-space(内容给底栏让出的高度)');
  assert.match(space[1], /var\(--dock-h\)/, '--dock-space 要包含底栏本身的高度');
  assert.match(space[1], /env\(safe-area-inset-bottom\)/, '--dock-space 要包含底部安全区');
});

test('给底栏让位只在 .content 一处,而且排在所有 padding 简写之后', () => {
  // 藏元素和撤空间是两件事,反过来,**加元素和留空间也是两件事**。
  // 上一次栽在 .main 上留了 58px 没撤;这次只许 .content 一处留,.main 不再插手 —— 两处都留就是双倍空白。
  const mainPads = [...CSS.matchAll(/\.main\{[^}]*padding-bottom:\s*([^;}]+)/g)].map((m) => m[1].trim());
  const reserving = mainPads.filter((v) => !/^0$/.test(v));
  assert.deepEqual(reserving, [], `.main 不该再给底栏留位置:${reserving.join(' / ')}`);

  // ★ 前面那些 `padding: A B C` 简写会把 padding-bottom 一并重置 ——
  //   所以「最后一条裸 .content 的 padding 简写」必须带着 --dock-space。
  const shorthands = [...CSS.matchAll(/(^|[\n}])\.content\{[^}]*?padding:\s*([^;}]+)/g)].map((m) => m[2].trim());
  assert.ok(shorthands.length, '找不到 .content 的 padding');
  assert.match(shorthands.at(-1), /var\(--dock-space\)/,
    `最后一条 .content padding 是「${shorthands.at(-1)}」,没给悬浮底栏让位,底部内容会被盖住`);
});

test('键盘弹起时底栏让开,内容的底部留白也跟着收', () => {
  // 手机上输入框聚焦 = 软键盘弹起,悬浮底栏会被顶到输入框上面,挡住正在打的字。
  assert.match(CSS, /body:has\(\.composer-bar textarea:focus\) \.dock\{display:none\}/,
    '输入时底栏没有让开');
  assert.match(CSS, /body:has\(\.composer-bar textarea:focus\) \.content\{padding-bottom:[^}]*env\(safe-area-inset-bottom\)/,
    '底栏让开后 .content 还留着 --dock-space 那么高的空白(或者丢了安全区)');
});
