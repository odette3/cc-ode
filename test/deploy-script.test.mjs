// scripts/deploy.sh 的静态检查。脚本本身要在真机上跑,这里只钉住几条一旦坏了就会出事的性质。
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FILE = path.join(REPO, 'scripts', 'deploy.sh');
const src = fs.readFileSync(FILE, 'utf8');
const hasBash = spawnSync('bash', ['--version']).status === 0;

test('deploy.sh 语法正确', { skip: !hasBash }, () => {
  const r = spawnSync('bash', ['-n', FILE], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});

test('deploy.sh 不认识的子命令只打印用法,不动系统', { skip: !hasBash }, () => {
  const r = spawnSync('bash', [FILE, 'no-such-command'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /用法/);
});

test('deploy.sh 的分发 case 是文件最后一条命令(curl | bash 时脚本要先读完再执行)', () => {
  const lines = src.trimEnd().split('\n');
  assert.equal(lines.at(-1), 'esac');
  const start = lines.findIndex((l) => l.startsWith('case "${1:-install}" in'));
  assert.ok(start > 0);
  // case 之前只有函数定义和变量赋值,没有顶层就执行的安装动作。
  const top = lines.slice(0, start).filter((l) => /^[a-z_]+ /.test(l) && !/^[a-z_]+\(\)/.test(l));
  assert.deepEqual(top.filter((l) => !/^(set|trap) /.test(l)), []);
});

test('deploy.sh:.env 只生成一次,访问密码不外泄到命令行参数', () => {
  const fn = /write_env\(\) \{[\s\S]*?\n\}/.exec(src)[0];
  assert.match(fn, /if \[ -f "\$ENV_FILE" \]; then[\s\S]*?return 0/, '已有 .env 时必须原样保留');
  assert.match(fn, /openssl rand -hex 24/);
  assert.match(fn, /chmod 640 "\$ENV_FILE"/);
  assert.match(fn, /BRIDGE_MODE=print/);
  assert.match(fn, /BRIDGE_HOST=127\.0\.0\.1/);
});

test('deploy.sh:更新前先备份,服务不以 root 运行,cc-ode 命令不是指进仓库的链接', () => {
  const update = /cmd_update\(\) \{[\s\S]*?\n\}/.exec(src)[0];
  assert.ok(update.indexOf('backup_data') < update.indexOf('fetch_code'), '先备份再拉代码');
  assert.match(src, /User=\$\{APP_USER\}/);
  assert.match(src, /install -m 755 "\$\{APP_DIR\}\/scripts\/deploy\.sh" \/usr\/local\/bin\/cc-ode/);
  assert.doesNotMatch(src, /ln -s[a-z]* .*cc-ode/);
});

test('部署文档里的命令和脚本对得上', () => {
  const doc = fs.readFileSync(path.join(REPO, 'docs', 'DEPLOY-VPS.md'), 'utf8');
  assert.ok(doc.includes('https://raw.githubusercontent.com/odette3/cc-ode/master/scripts/deploy.sh | bash'));
  for (const cmd of ['update', 'info', 'login', 'status', 'logs', 'restart']) {
    assert.ok(doc.includes(`cc-ode ${cmd}`), `文档缺 cc-ode ${cmd}`);
    assert.match(src, new RegExp(`^  ${cmd}\\)`, 'm'), `脚本缺子命令 ${cmd}`);
  }
});
