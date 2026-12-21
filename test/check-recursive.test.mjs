import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const CHECK = path.join(ROOT, 'scripts', 'check.mjs');

test('syntax check recursively includes nested public modules', () => {
  const run = spawnSync(process.execPath, [CHECK], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr || run.stdout);
  const count = Number(/checked (\d+) files/.exec(run.stdout)?.[1] || 0);
  // ★ 不写死「至少 N 个」:删模块(比如 2026-12 换皮删掉 9 个旧主题模块)会让一个固定下限误报。
  //   改成和一次**独立的递归遍历**对账 —— 体检漏掉任何一个嵌套文件都会不相等。
  const isJs = (name) => /\.(?:js|mjs)$/.test(name);
  let expected = fs.readdirSync(ROOT, { withFileTypes: true }).filter((e) => e.isFile() && isJs(e.name)).length;
  for (const dir of ['lib', 'public', 'adapters', 'bridge', 'scripts']) {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) continue;
    expected += fs.readdirSync(abs, { recursive: true }).filter((rel) => isJs(String(rel))
      && fs.statSync(path.join(abs, String(rel))).isFile()).length;
  }
  assert.equal(count, expected, `checked ${count} files, but the runtime dirs hold ${expected}`);
  const nested = fs.readdirSync(path.join(ROOT, 'public', 'js')).filter(isJs).length;
  assert.ok(nested > 0 && count > nested, 'public/js 下的嵌套模块必须被体检覆盖');
});

test('syntax check fails on a nested invalid module', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ccc-check-'));
  try {
    const nested = path.join(root, 'public', 'js');
    fs.mkdirSync(nested, { recursive: true });
    fs.writeFileSync(path.join(nested, 'broken.js'), 'function broken( {\n');
    const run = spawnSync(process.execPath, [CHECK, '--root', root], { encoding: 'utf8' });
    assert.notEqual(run.status, 0, run.stdout);
    assert.match(run.stdout + '\n' + run.stderr, /public[\\/]js[\\/]broken\.js/);
    assert.match(run.stdout, /checked 1 files, 1 failed/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
