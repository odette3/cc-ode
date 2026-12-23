// 首屏:四个 App + 底部一行组件(黑胶音乐 / 纪念日),以及图标行的自适应尺寸。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// state.js 一加载就读 localStorage(浏览器全局),先放一个桩;必须在动态 import 之前。
globalThis.localStorage = { getItem: () => '', setItem: () => {}, removeItem: () => {} };
const { state } = await import('../public/js/state.js');
const { renderHome, homeGridMetrics, TILES } = await import('../public/js/home-view.js');
const { trackLabel, fmtTime, MODES } = await import('../public/js/music.js');

const settings = (extra = {}) => ({ appName: 'CC', userName: 'Sui', assistantName: 'Beyond', companion_since: '', ...extra });
const isoDaysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

test('首屏保留日期、时钟和四个 App;最近记忆小组件已删除', () => {
  state.settings = settings();
  state.memories = [{ id: 1, title: '不该出现在首屏', content: 'x', created_at: '2026-01-01T00:00:00Z' }];
  const html = renderHome();
  assert.deepEqual(TILES.map((t) => t.tab), ['chat', 'memory', 'settings', 'more']);
  for (const t of TILES) assert.ok(html.includes(`data-tab="${t.tab}"`), `少了 ${t.label}`);
  assert.match(html, /data-home-date/);
  assert.equal((html.match(/data-home-clock/g) || []).length, 2, '时钟是两层字(字面 + 投影),两层都要跟着走');
  assert.ok(!html.includes('不该出现在首屏') && !html.includes('recent-card'), '最近记忆小组件还在');
});

test('纪念日方块只有两行字:「A & B」和「N Day/Days」,没有头像、爱心和别的文案', () => {
  const block = (html) => /<button[^>]*class="wgt anniv-w"[\s\S]*?<\/button>/.exec(html)[0];
  const text = (html) => block(html).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

  state.settings = settings({ companion_since: isoDaysAgo(282) });
  let html = renderHome();
  assert.equal(text(html), 'Sui & Beyond 283 Days');
  assert.ok(!/<img|<svg|mono|heart|Together/i.test(block(html)), '方块里多了头像、图标或别的文案');

  state.settings = settings({ companion_since: isoDaysAgo(0) });
  assert.equal(text(renderHome()), 'Sui & Beyond 1 Day', '第一天是单数 Day');

  // 没填纪念日:如实留一道横线,不编一个数字。
  state.settings = settings({ companion_since: '' });
  assert.equal(text(renderHome()), 'Sui & Beyond — Days');
});

test('音乐组件:五个控制键和可拖的进度条都在;没有歌时如实说没有', () => {
  state.settings = settings();
  const html = renderHome();
  for (const action of ['music-mode', 'music-prev', 'music-toggle', 'music-next', 'music-add']) {
    assert.ok(html.includes(`data-action="${action}"`), `少了 ${action}`);
  }
  assert.match(html, /data-music-bar[^>]*role="slider"/, '进度条应当可操作');
  assert.ok(html.includes('尚未添加音乐'));
  assert.deepEqual(MODES, ['all', 'one', 'shuffle']);
});

test('歌名从文件名里拆:「歌手 - 歌名.mp3」分两行,拆不出就整个当歌名', () => {
  assert.deepEqual(trackLabel('Sui - Winter Morning.mp3'), { title: 'Winter Morning', artist: 'Sui' });
  assert.deepEqual(trackLabel('Blue Hour.flac'), { title: 'Blue Hour', artist: '' });
  assert.deepEqual(trackLabel(''), { title: '未命名', artist: '' });
  assert.equal(fmtTime(0), '0:00');
  assert.equal(fmtTime(125.9), '2:05');
  assert.equal(fmtTime(NaN), '--:--');
});

test('图标行的自适应:底座始终在 38–53px 之间,行高不超过可用高度', () => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  for (const gridWidth of [300, 354, 394, 520]) {
    for (const available of [900, 600, 421, 200, 120, 80, 60]) {
      const m = homeGridMetrics({ gridWidth, available, rows: 1 });
      assert.equal(m.icon, clamp(m.row - 28, 38, 53));
      assert.ok(m.icon >= 38 && m.icon <= 53, `available=${available} 时底座是 ${m.icon}px`);
      assert.ok(m.rg >= 8 && m.rg <= 12);
      assert.ok(m.row <= available, `宽 ${gridWidth}:行高 ${m.row} 超过了可用高度 ${available}`);
    }
  }
  // 390 宽:格宽 81.75 → 行距 9、理想行高 76;421px 的可用高度按半行均分后行高 77。
  assert.deepEqual(homeGridMetrics({ gridWidth: 354, available: 421, rows: 1 }), { row: 77, rg: 9, icon: 49 });
  // 量不到可用高度(不在浏览器里)时退回理想行高。
  assert.deepEqual(homeGridMetrics({ gridWidth: 354, available: NaN }), { row: 76, rg: 9, icon: 48 });
});

test('底栏五格:首页、Space、私聊、记忆、设置', () => {
  const src = fs.readFileSync(path.join(REPO, 'public', 'app.js'), 'utf8');
  const block = /const DOCK = \[([\s\S]*?)\];/.exec(src);
  assert.ok(block, '找不到 DOCK');
  const items = [...block[1].matchAll(/\['([^']+)',\s*'([^']+)'\]/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(items, [['home', '首页'], ['space', 'Space'], ['chat', '私聊'], ['memory', '记忆'], ['settings', '设置']]);
});

test('新模块进了 Service Worker 的「每次拿最新」清单', () => {
  const sw = fs.readFileSync(path.join(REPO, 'public', 'sw.js'), 'utf8');
  for (const f of ['/js/space-view.js', '/js/music.js']) assert.ok(sw.includes(`'${f}'`), `${f} 不在 ALWAYS_FRESH 里`);
});

test('设置页不再有群聊三项,保存设置也不会改动库里已有的值', async () => {
  const { renderSettings } = await import('../public/js/settings-view.js');
  state.settings = settings({ groupName: '小群', agentMention: 'assistant', autoReplyGroup: true, user_avatar: '', assistant_avatar: '', agent: { model: '', mode: '' } });
  state.themes = ['mist'];
  const html = renderSettings({ notifySupported: () => false, notifyEnabled: () => false });
  for (const name of ['groupName', 'agentMention', 'autoReplyGroup']) {
    assert.ok(!html.includes(`name="${name}"`), `设置页还有 ${name}`);
  }
  assert.ok(html.includes('name="userName"') && html.includes('name="featureCopyAll"'), '其余设置项不该受影响');
  // 表单提交不再碰这三项(以前 autoReplyGroup 没勾就会被提交成 false)。
  const app = fs.readFileSync(path.join(REPO, 'public', 'app.js'), 'utf8');
  const submit = /async function submitSettings\(form\) \{[\s\S]*?\n\}/.exec(app)[0].replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(submit, /autoReplyGroup|groupName|agentMention/);
  // 服务端:不送这三项时保留原值;老客户端送来时仍然接受。
  process.env.DATA_DIR = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'cc-settings-'));
  process.env.CC_SKIP_DOTENV = '1';
  const { normalizeSettings } = await import('../lib/state.js');
  const stored = normalizeSettings({ groupName: '我们的群', agentMention: 'ode', autoReplyGroup: true });
  const merged = normalizeSettings({ ...stored, userName: '新名字' });
  assert.deepEqual([merged.groupName, merged.agentMention, merged.autoReplyGroup], ['我们的群', 'ode', true]);
  assert.equal(normalizeSettings({ ...stored, autoReplyGroup: false }).autoReplyGroup, false);
});
