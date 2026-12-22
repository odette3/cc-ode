// 主题白名单。
// 主题名是**存储 / 首帧 HTML / 浏览器**三层之间的协议:后端放行了、前端没认,或者反过来 ——
// 两边口径一漂,用户就会拿到一个没有 CSS 的主题名,整页裸奔。
// 所以这份测试同时钉住**后端归一化**和**前端那张表**,两边必须是同一份名单。
//
// 2026-12:四套旧主题(light/dark/starry/island)下线,只剩雾蓝(mist)。
// 老库里存着旧名字的用户不能裸奔 —— 这里也钉住「旧名字一律回落到默认主题」。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// ★ lib/state.js 在 import 时就会建库。DATA_DIR 不设 = 仓库里的 data/(部署树里就是用户的活库),
//   而且 posttest 的 data-guard 会因此报红。必须在**动态** import 之前设好 ——
//   静态 import 会被提升到这一行之前执行。
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'theme-whitelist-'));
const { THEMES, DEFAULT_THEME, normalizeSettings } = await import('../lib/state.js');
const RETIRED = ['light', 'dark', 'starry', 'island'];

test('后端主题白名单:只剩雾蓝,而且它就是默认主题', () => {
  assert.deepEqual([...THEMES], ['mist']);
  assert.equal(DEFAULT_THEME, 'mist');
  assert.ok(THEMES.includes(DEFAULT_THEME), '默认主题必须在白名单里');
});

test('老库里的旧主题名(以及任何未知值)回落到默认主题,合法值原样保留', () => {
  for (const legacy of [...RETIRED, 'unknown', '', undefined]) {
    assert.equal(normalizeSettings({ theme: legacy }).theme, DEFAULT_THEME, `旧值 ${String(legacy)} 没有回落`);
  }
  for (const t of THEMES) assert.equal(normalizeSettings({ theme: t }).theme, t);
  assert.equal(normalizeSettings({}).theme, DEFAULT_THEME, '新库的默认值必须是默认主题');
  assert.ok(!('skyIcons' in normalizeSettings({ skyIcons: 'badge' })), '星空专用的 skyIcons 已下线,不该再落库');
});

test('health 和 bootstrap 共用同一份主题协议,轮换表已下线', () => {
  const src = fs.readFileSync(path.join(REPO, 'server.js'), 'utf8');
  assert.match(src, /route === '\/api\/health'[\s\S]*?themes:\s*THEMES,/, 'health 必须下发主题名单');
  assert.match(src, /route === '\/api\/bootstrap'[\s\S]*?themes:\s*THEMES,/, 'bootstrap 必须下发主题名单,浏览器启动只读这条');
  const app = fs.readFileSync(path.join(REPO, 'public', 'app.js'), 'utf8');
  for (const [name, text] of [['server.js', src], ['app.js', app]]) {
    assert.doesNotMatch(text, /theme_cycle|THEME_CYCLE|themeCycle|cycle-theme/, `${name} 里还留着换主题轮换的残片`);
  }
});

test('前端 applyTheme 用的是同一份名单,不另抄一份', () => {
  const src = fs.readFileSync(path.join(REPO, 'public', 'app.js'), 'utf8');
  assert.match(src, /state\.themes/);
  assert.doesNotMatch(src, /\[['"](?:mist|dark|light|starry|island)['"]/,
    '前端不应再复制一份主题白名单');
});

test('服务端首帧注入也用同一份主题名单和默认值', () => {
  const src = fs.readFileSync(path.join(REPO, 'server.js'), 'utf8');
  assert.match(src, /THEMES\.includes\(theme\)\s*\?\s*theme\s*:\s*DEFAULT_THEME/);
  assert.doesNotMatch(src, /\|\|\s*'dark'|:\s*'dark'/, '首帧不该再回落到已下线的 dark');
});

test('每个主题在 CSS 里都真的有一套变量,旧主题一条选择器都不剩', () => {
  const css = fs.readFileSync(path.join(REPO, 'public', 'styles.css'), 'utf8');
  for (const t of THEMES) {
    // 默认主题的变量写在 :root 上;其余主题各自一块 body[data-theme="x"]{…}
    if (t === DEFAULT_THEME) { assert.match(css, /^:root\{/m, `${t} 是默认主题,变量应当写在 :root 上`); continue; }
    assert.ok(css.includes(`body[data-theme="${t}"]{`), `${t} 没有自己的变量块`);
  }
  for (const t of RETIRED) {
    assert.ok(!css.includes(`data-theme="${t}"`), `styles.css 里还有已下线主题 ${t} 的选择器`);
  }
});

test('设置页给每个主题都有显示名,并且按服务端名单生成', () => {
  const src = fs.readFileSync(path.join(REPO, 'public', 'js', 'settings-view.js'), 'utf8');
  for (const t of THEMES) {
    assert.match(src, new RegExp(`(?:^|[,{ ])${t}:`), `设置页缺 ${t} 的显示名称`);
  }
  assert.match(src, /state\.themes/, '设置页必须按服务端名单生成主题选项');
});

test('旧主题的模块和素材都删干净了,也没有代码再引用它们', () => {
  const gone = ['starry', 'luopan', 'luopan-home', 'orrery', 'orrery-home', 'orbit-controller', 'river', 'isles'];
  for (const m of gone) assert.ok(!fs.existsSync(path.join(REPO, 'public', 'js', `${m}.js`)), `js/${m}.js 还在`);
  assert.ok(!fs.existsSync(path.join(REPO, 'public', 'js', 'actions', 'theme.js')), '换主题按钮的 action 还在');
  // public/assets/ 现在只放一张壁纸(移植来的那张);旧主题的素材一张都不该回来。
  const assets = fs.existsSync(path.join(REPO, 'public', 'assets')) ? fs.readdirSync(path.join(REPO, 'public', 'assets')) : [];
  assert.deepEqual(assets, ['ib-wallpaper.jpg'], `public/assets/ 里多了别的东西:${assets.join(' ')}`);
  const files = ['app.js', 'sw.js', 'styles.css', 'index.html', ...fs.readdirSync(path.join(REPO, 'public', 'js')).map((f) => `js/${f}`)];
  for (const f of files) {
    const text = fs.readFileSync(path.join(REPO, 'public', f), 'utf8');
    assert.doesNotMatch(text.replace(/assets\/ib-wallpaper\.jpg/g, ''), /assets\//, `public/${f} 还在引用 assets/ 下的旧素材`);
    for (const m of gone) assert.ok(!text.includes(`/${m}.js'`), `public/${f} 还在 import ${m}.js`);
  }
});

test('样式表和 Service Worker 引用的本地静态文件都真实存在', () => {
  const css = fs.readFileSync(path.join(REPO, 'public', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const urls = [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]).filter((u) => !/^(?:data:|https?:|#)/.test(u));
  assert.ok(urls.some((u) => u.includes('fonts/')), 'styles.css 应当引用自托管字体');
  assert.ok(urls.includes('assets/ib-wallpaper.jpg'), 'styles.css 应当引用壁纸');
  for (const u of urls) assert.ok(fs.existsSync(path.join(REPO, 'public', u.replace(/^\//, ''))), `styles.css 引用的 ${u} 不存在`);

  const sw = fs.readFileSync(path.join(REPO, 'public', 'sw.js'), 'utf8');
  const block = /const STATIC_ASSETS\s*=\s*\[([\s\S]*?)\];/.exec(sw);
  assert.ok(block, '找不到 STATIC_ASSETS');
  for (const [, u] of block[1].matchAll(/'([^']+)'/g)) {
    if (u === '/') continue;
    assert.ok(fs.existsSync(path.join(REPO, 'public', u.replace(/^\//, ''))), `sw.js 预缓存清单里的 ${u} 不存在`);
  }
});
