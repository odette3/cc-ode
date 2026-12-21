// 「更多」页的功能盘。
//
// 2026-12 换成雾蓝主题后,原来的北斗星盘(旋转换算 + 按星发位子)随旧素材一起退役,
// 盘面改成和首屏同款的四列磨砂方块。这份测试守的仍是**会安静错掉的事**:
//   ① 格子数不是 4 的倍数 —— 网格照样渲染,只是最后一行缺牙,看着像漏了一块;
//   ② 空位被吃光 —— 这一页的设计前提是「留白给开源的人自己加」,塞满了就等于把前提删了;
//   ③ 功能位挂了个**点不动**的入口 —— action 拼错、图标键拼错,都不报错,只是那一格是哑的。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// more-view 顺着 state.js 会碰到 localStorage(浏览器全局)。
// ★ 用**动态 import** 而不是顶上的静态 import:静态 import 会被提升到桩之前执行,
//   桩就白打了。这一步不是可选的写法偏好 —— 写成静态的,这份测试根本跑不起来。
globalThis.localStorage = { getItem: () => '', setItem: () => {}, removeItem: () => {} };
const { SLOTS, slotCount, renderMore } = await import('../public/js/more-view.js');
const { ICONS } = await import('../public/js/state.js');

test('格子数凑满整行(四列),而且至少留两个明摆的空位', () => {
  for (let n = 0; n <= 13; n++) {
    const total = slotCount(n);
    assert.equal(total % 4, 0, `${n} 个功能位时格子数 ${total} 不是 4 的倍数,最后一行会缺牙`);
    assert.ok(total - n >= 2, `${n} 个功能位时只剩 ${total - n} 个空位`);
    assert.ok(total >= 4, '至少一整行');
  }
});

test('当前的功能位:设置在第一格,空位真的渲染出来了', () => {
  assert.equal(SLOTS[0].tab, 'settings', '「更多」不再直接落进设置页,设置只是盘上的一格');
  const html = renderMore();
  const tiles = html.match(/class="tile[ "]/g) || [];
  assert.equal(tiles.length, slotCount(), '渲染出来的格子数和 slotCount() 对不上');
  const empties = html.match(/tile-empty/g) || [];
  assert.equal(empties.length, slotCount() - SLOTS.length);
  // 空位不是按钮:disabled 的按钮读屏会念出来又点不动,更迷惑
  assert.doesNotMatch(html, /<button[^>]*tile-empty/, '空位不该是按钮');
});

test('★ 每个功能位都点得动:图标键存在,action 在 app.js 里有人接', () => {
  const app = readFileSync(path.join(root, 'public/app.js'), 'utf8');
  for (const slot of SLOTS) {
    assert.ok(ICONS[slot.icon], `「${slot.title}」的图标键 ${slot.icon} 在 ICONS 里不存在,会退成「＋」`);
    assert.ok(slot.action, `「${slot.title}」没有 action`);
    if (slot.action === 'tab') {
      assert.ok(slot.tab, `「${slot.title}」是切页按钮却没写 tab`);
    } else {
      assert.match(app, new RegExp(`['"]${slot.action}['"]`),
        `「${slot.title}」的 action ${slot.action} 在 app.js 里没有分支,这一格是哑的`);
    }
  }
});

test('★ 删掉「换主题」那一格之后,设置页仍从服务端主题名单生成下拉', () => {
  // ★ 这条是「功能没丢」的**唯一证据**。删入口把主干一起带断,今天不是没见过 ——
  //   而且那种断法很安静:更多页少一格是看得见的,设置页下拉没了得有人专门去点。
  //   (现在名单里只有一套,下拉退化成隐藏字段;名单一旦变长,下拉自动回来。)
  const sv = readFileSync(path.join(root, 'public/js/settings-view.js'), 'utf8');
  assert.match(sv, /state\.themes/);
  // 反向:更多页不许再有主题入口(否则等于没删)
  const mv = readFileSync(path.join(root, 'public/js/more-view.js'), 'utf8');
  assert.doesNotMatch(mv, /more-theme/, '「换主题」那一格还在(或它的 action 还留着)');
  const app = readFileSync(path.join(root, 'public/app.js'), 'utf8');
  assert.doesNotMatch(app, /'more-theme'/, "app.js 里 'more-theme' 的分支是死代码,该清掉");
});
