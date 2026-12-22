// Space:个人主页 + 图文动态的存储规则。
//
// 这块数据的三条底线:
//   ① 图片只收已上传资源的引用(/uploads/…)—— 和头像同一个口径,外链和 data URL 一律落成空;
//   ② 名字和头像**不在 Space 里另存一份**,它们就是 settings.userName / user_avatar;
//   ③ 两个存储后端都得把它原样带过重启,而且发过的动态 id 不会被第二次发出去。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 每个场景起一个干净的子进程:lib/state.js 在模块顶层读库,同一进程里换不了 DATA_DIR。
function run(dataDir, backend, body) {
  const script = `
    const { store, flushStore } = await import('./lib/state.js');
    const space = await import('./lib/space.js');
    const out = await (async () => { ${body} })();
    flushStore();
    console.log('RESULT' + JSON.stringify(out));
  `;
  const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: REPO, encoding: 'utf8',
    env: { ...process.env, CC_SKIP_DOTENV: '1', DATA_DIR: dataDir, STORE_BACKEND: backend, APP_AUTH_TOKEN: '' },
  });
  const line = res.stdout.split('\n').find((l) => l.startsWith('RESULT'));
  assert.ok(line, `子进程没有结果:\n${res.stdout}\n${res.stderr}`);
  return JSON.parse(line.slice(6));
}

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cc-space-'));

for (const backend of ['json', 'sqlite']) {
  test(`[${backend}] 主页和动态过得了重启,删掉的 id 不会被再发一次`, () => {
    const dir = tmp();
    try {
      const first = run(dir, backend, `
        space.updateSpaceProfile({ bio: '喜欢冬天的早晨', custom_text: 'Stay warm.', cover: '/uploads/c.png',
          cover_ar: '16/9', cover_pos: '50%', gallery: ['/uploads/a.png', '', '/uploads/b.png'] });
        const a = space.createSpacePost({ text: '第一条' });
        const b = space.createSpacePost({ text: '第二条', images: ['/uploads/p.png'] });
        space.deleteSpacePost(b.id);
        return { a: a.id, b: b.id };
      `);
      assert.equal(first.b, first.a + 1);
      const second = run(dir, backend, `
        const before = space.publicSpace();
        const c = space.createSpacePost({ text: '第三条' });
        return { before, c: c.id, after: space.publicSpace().posts.map((p) => p.text) };
      `);
      assert.deepEqual(second.before.profile, {
        bio: '喜欢冬天的早晨', custom_text: 'Stay warm.', cover: '/uploads/c.png',
        cover_ar: '16/9', cover_pos: '50%', gallery: ['/uploads/a.png', '', '/uploads/b.png'],
      });
      assert.deepEqual(second.before.posts.map((p) => p.text), ['第一条'], '被删的那条不该回来');
      assert.ok(second.c > first.b, `新动态拿到了 ${second.c},撞上了已经发过的 ${first.b}`);
      assert.deepEqual(second.after, ['第三条', '第一条'], '时间线应当新的在上');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
}

test('图片只收 /uploads/ 引用;比例和裁切位置只收名单里的值', () => {
  const dir = tmp();
  try {
    const out = run(dir, 'json', `
      const p = space.updateSpaceProfile({
        cover: 'https://example.com/x.png', cover_ar: '99/1', cover_pos: 'calc(1px)',
        gallery: ['data:image/png;base64,AAAA', '/uploads/../secret', '/uploads/ok.png', '/uploads/extra.png'],
        bio: 'x'.repeat(5000),
      }).profile;
      const post = space.createSpacePost({ text: '  带图  ', images: ['javascript:alert(1)', '/uploads/1.png', 'http://a/b.png'] });
      let empty = '';
      try { space.createSpacePost({ text: '   ', images: ['https://nope'] }); } catch (err) { empty = err.code || err.message; }
      return { p, post, empty, missing: space.deleteSpacePost(9999) };
    `);
    assert.equal(out.p.cover, '');
    assert.equal(out.p.cover_ar, '16/6');
    assert.equal(out.p.cover_pos, '42%');
    assert.deepEqual(out.p.gallery, ['', '', '/uploads/ok.png'], '作品集固定三格,坏引用落成空');
    assert.equal(out.p.bio.length, 600);
    assert.equal(out.post.text, '带图');
    assert.deepEqual(out.post.images, ['/uploads/1.png']);
    assert.match(String(out.empty), /empty_post|动态/, '空动态应当被拒绝');
    assert.equal(out.missing, false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('只改一个字段时,其余字段原样保留', () => {
  const dir = tmp();
  try {
    const out = run(dir, 'json', `
      space.updateSpaceProfile({ bio: '简介', cover: '/uploads/c.png', gallery: ['/uploads/a.png', '', ''] });
      return space.updateSpaceProfile({ custom_text: '只改这一句' }).profile;
    `);
    assert.equal(out.bio, '简介');
    assert.equal(out.cover, '/uploads/c.png');
    assert.deepEqual(out.gallery, ['/uploads/a.png', '', '']);
    assert.equal(out.custom_text, '只改这一句');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('Space 不另存名字和头像;老库没有 space 字段也照常打开', () => {
  const dir = tmp();
  try {
    fs.writeFileSync(path.join(dir, 'app-data.json'), JSON.stringify({
      settings: { userName: '小满', user_avatar: '/uploads/me.png' },
      chat_messages: [{ id: 1, scope: 'chat', sender: '小满', role: 'user', content: '在吗', created_at: '2026-01-01T00:00:00.000Z' }],
      counters: { message: 2, memory: 1, console: 1 },
    }));
    const out = run(dir, 'json', `
      const s = space.publicSpace();
      return { s, keys: Object.keys(s.profile).sort(), messages: store.chat_messages.length, name: store.settings.userName };
    `);
    assert.deepEqual(out.s.posts, []);
    assert.deepEqual(out.keys, ['bio', 'cover', 'cover_ar', 'cover_pos', 'custom_text', 'gallery']);
    assert.equal(out.messages, 1, '老库的聊天记录不该受影响');
    assert.equal(out.name, '小满');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('前端:名片读的是设置里的名字和头像;动态里的文字都经过转义', async () => {
  globalThis.localStorage = { getItem: () => '', setItem: () => {}, removeItem: () => {} };
  const { state } = await import('../public/js/state.js');
  const { renderSpace, postTime } = await import('../public/js/space-view.js');
  state.settings = { appName: 'CC Companion', userName: '<b>Sui</b>', user_avatar: '/uploads/me.png' };
  state.space = {
    profile: { bio: '<script>x</script>', custom_text: '', cover: '', cover_ar: '16/6', cover_pos: '42%', gallery: ['', '', ''] },
    posts: [{ id: 3, text: '<img src=x onerror=alert(1)>', images: ['/uploads/p.png'], created_at: '2026-12-22T23:00:00.000Z' }],
  };
  state.spaceLoaded = true;
  const html = renderSpace();
  assert.ok(html.includes('&lt;b&gt;Sui&lt;/b&gt;'), '昵称没有转义');
  assert.ok(!html.includes('<script>x</script>') && !html.includes('<img src=x'), '简介或动态正文原样进了 HTML');
  assert.ok(html.includes('/uploads/me.png'), '名片头像没有用设置里的 user_avatar');
  assert.match(html, /data-action="space-post-delete"|data-action="space-post-menu"/, '动态没有删除入口');
  assert.ok(!html.includes('pf-gallery'), '作品集一张都没有时不该占一行空格子');
  const now = new Date('2026-12-23T07:08:00');
  assert.equal(postTime(new Date(now.getTime() - 20 * 1000).toISOString(), now), '刚刚');
  assert.equal(postTime(new Date(now.getTime() - 5 * 60 * 1000).toISOString(), now), '5 分钟前');
});
