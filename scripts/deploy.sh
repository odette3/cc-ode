#!/usr/bin/env bash
# cc-ode 一键部署 / 更新脚本(全新的 Ubuntu 24.04 VPS,Claude Code -p 接官方订阅)。
#
# 首次部署(用 root,或在命令前加 sudo):
#   curl -fsSL https://raw.githubusercontent.com/odette3/cc-ode/master/scripts/deploy.sh | bash
#
# 装完以后这台机器上多一个 `cc-ode` 命令:
#   cc-ode login     登录 Claude 官方订阅(首次部署结束时会自动进入这一步)
#   cc-ode update    一键更新:备份数据 → 拉最新代码 → 更新 Claude Code → 重启
#   cc-ode info      再看一遍访问地址和访问密码
#   cc-ode status    两个服务和登录状态
#   cc-ode logs      实时日志(Ctrl+C 退出)
#   cc-ode restart   重启两个服务
#
# 可选的环境变量(只在首次部署时读):
#   CC_DOMAIN=chat.example.com   用自己的域名(先把 A 记录指到这台机器);不填就用 <IP>.sslip.io
#   CC_TZ=Asia/Shanghai          服务的时区(主动消息的静默时段按它算)
#
# 这个脚本可以重复跑:已有的 .env(访问密码)和数据不会被覆盖。
set -Eeuo pipefail

REPO_URL="${CC_REPO_URL:-https://github.com/odette3/cc-ode.git}"
BRANCH="${CC_BRANCH:-master}"
APP_USER="ccode"
APP_HOME="/home/${APP_USER}"
APP_DIR="/opt/cc-ode"
DATA_DIR="/var/lib/cc-ode"
WORK_DIR="${APP_HOME}/companion-home"     # Claude Code 的工作目录,人设写在这里的 CLAUDE.md
BACKUP_DIR="/var/backups/cc-ode"
ENV_FILE="${APP_DIR}/.env"
CADDYFILE="/etc/caddy/Caddyfile"
CADDY_MARK="# managed by cc-ode deploy.sh"
APP_PORT=8787
BRIDGE_PORT=8788
NODE_MAJOR=22

say()  { printf '\n\033[1;34m==>\033[0m %s\n' "$*"; }
note() { printf '    %s\n' "$*"; }
warn() { printf '\033[1;33m[注意]\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31m[失败]\033[0m %s\n' "$*" >&2; exit 1; }
trap 'die "第 ${LINENO} 行的命令出错了(${BASH_COMMAND})。修好原因后重新跑同一条命令即可,已完成的步骤会自动跳过。"' ERR

need_root() { [ "$(id -u)" -eq 0 ] || die "请用 root 运行(在命令前加 sudo)。"; }
# 服务和登录用同一份 PATH:node 和 claude 实际装在哪,就把哪个目录放最前面。
svc_path() {
  local p="/usr/local/bin:/usr/bin:/bin" bin dir
  for bin in claude node; do
    dir=$(dirname "$(command -v "$bin" 2>/dev/null || echo /usr/bin/x)")
    case ":$p:" in *":$dir:"*) ;; *) p="$dir:$p" ;; esac
  done
  printf '%s' "$p"
}
as_app()    { runuser -u "$APP_USER" -- env HOME="$APP_HOME" PATH="$(svc_path)" "$@"; }
env_get()   { [ -f "$ENV_FILE" ] && sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1 || true; }

check_os() {
  [ -r /etc/os-release ] || die "认不出这个系统。"
  # shellcheck disable=SC1091
  . /etc/os-release
  [ "${ID:-}" = "ubuntu" ] || die "这个脚本只支持 Ubuntu(当前是 ${PRETTY_NAME:-未知})。"
  [ "${VERSION_ID:-}" = "24.04" ] || warn "脚本按 Ubuntu 24.04 写的,当前是 ${VERSION_ID:-未知},继续试。"
  command -v systemctl >/dev/null || die "这台机器没有 systemd。"
}

# 小内存机器加 2G 交换空间:1GB 内存装依赖和跑 Claude Code 时容易被系统杀掉。
ensure_swap() {
  local mem_mb
  mem_mb=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo)
  if [ "$mem_mb" -lt 1900 ] && [ "$(swapon --noheadings --show | wc -l)" -eq 0 ] && [ ! -e /swapfile ]; then
    say "内存 ${mem_mb}MB,加 2G 交换空间"
    fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  fi
}

install_packages() {
  say "安装系统依赖"
  export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a NEEDRESTART_SUSPEND=1
  apt-get update -qq </dev/null
  apt-get install -y -qq ca-certificates curl git gnupg openssl ufw util-linux debian-keyring debian-archive-keyring apt-transport-https </dev/null >/dev/null

  if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt "$NODE_MAJOR" ]; then
    say "安装 Node.js ${NODE_MAJOR}"
    curl -fsSL "https://deb.nodesource.com/setup_${NODE_MAJOR}.x" | bash - >/dev/null 2>&1
    apt-get install -y -qq nodejs </dev/null >/dev/null
  fi
  node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>22||(a===22&&b>=13)?0:1)' \
    || die "Node.js 版本是 $(node -v),需要 22.13 以上。"

  if ! command -v caddy >/dev/null; then
    say "安装 Caddy(自动签发 HTTPS 证书)"
    curl -fsSL 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -fsSL 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
    chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
    apt-get update -qq </dev/null
    apt-get install -y -qq caddy </dev/null >/dev/null
  fi
}

install_claude() {
  say "安装 / 更新 Claude Code"
  npm install -g --silent --no-fund --no-audit @anthropic-ai/claude-code@latest
  command -v claude >/dev/null || die "Claude Code 没装上(找不到 claude 命令)。"
  note "Claude Code $(claude --version 2>/dev/null | head -n 1)"
}

ensure_user_and_dirs() {
  if ! id "$APP_USER" >/dev/null 2>&1; then
    say "创建运行用户 ${APP_USER}(不用 root 跑服务)"
    useradd --create-home --home-dir "$APP_HOME" --shell /bin/bash "$APP_USER"
  fi
  install -d -o "$APP_USER" -g "$APP_USER" -m 750 "$DATA_DIR" "$WORK_DIR"
  install -d -m 700 "$BACKUP_DIR"
  if [ ! -f "${WORK_DIR}/CLAUDE.md" ]; then
    printf '%s\n' '# 人设' '' '(还没有写。把想让 TA 记住的身份、语气和相处方式写在这个文件里,保存后下一条消息起生效。)' > "${WORK_DIR}/CLAUDE.md"
    chown "$APP_USER:$APP_USER" "${WORK_DIR}/CLAUDE.md"
  fi
}

fetch_code() {
  if [ -d "${APP_DIR}/.git" ]; then
    say "更新代码"
    git -C "$APP_DIR" fetch --quiet origin "$BRANCH"
    git -C "$APP_DIR" checkout --quiet "$BRANCH"
    git -C "$APP_DIR" merge --ff-only --quiet "origin/${BRANCH}" \
      || die "代码拉不下来:${APP_DIR} 里有本地改动。用 git -C ${APP_DIR} status 看一下。"
  else
    say "拉取代码到 ${APP_DIR}"
    git clone --quiet --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
  fi
  note "当前版本 $(git -C "$APP_DIR" log -1 --format='%h %s')"
  # 代码目录归 root:服务用户(也就是 Claude Code)只读得到代码,改不了。
  # cc-ode 命令是一份 root 自己的拷贝,不是指进仓库的链接。
  install -m 755 "${APP_DIR}/scripts/deploy.sh" /usr/local/bin/cc-ode
}

public_ip() {
  local ip=""
  for url in https://api.ipify.org https://ifconfig.me/ip https://icanhazip.com; do
    ip=$(curl -4 -fsS --max-time 8 "$url" 2>/dev/null | tr -d '[:space:]') || true
    [[ "$ip" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] && { printf '%s' "$ip"; return 0; }
  done
  return 1
}

# .env 只在第一次生成。之后重跑脚本或更新都不动它 —— 访问密码不会变。
write_env() {
  if [ -f "$ENV_FILE" ]; then
    note "已有 .env,保留不动(访问密码不变)"
    return 0
  fi
  say "生成配置和访问密码"
  local host="${CC_DOMAIN:-}"
  if [ -z "$host" ]; then
    local ip
    ip=$(public_ip) || die "查不到这台机器的公网 IPv4。用 CC_DOMAIN=你的域名 重新运行。"
    host="${ip//./-}.sslip.io"
  fi
  local token
  token=$(openssl rand -hex 24)
  umask 077
  cat > "$ENV_FILE" <<ENVEOF
# 由 scripts/deploy.sh 生成。改完后执行 cc-ode restart 生效。
PORT=${APP_PORT}
DATA_DIR=${DATA_DIR}
STORE_BACKEND=sqlite

# 访问密码:手机上第一次打开时要输入。
APP_AUTH_TOKEN=${token}

# 模型走本机的 Claude Code(claude -p,用官方订阅,不需要 API Key)。
OPENAI_API_KEY=bridge
OPENAI_BASE_URL=http://127.0.0.1:${BRIDGE_PORT}/v1
OPENAI_MODEL=claude-code
BRIDGE_HOST=127.0.0.1
BRIDGE_PORT=${BRIDGE_PORT}
BRIDGE_MODE=print
BRIDGE_SESSION_MODE=resume
APP_URL=http://127.0.0.1:${APP_PORT}
CLAUDE_BIN=$(command -v claude)

# 自动提炼记忆和主动消息都会消耗订阅额度,默认关着。想开就改这里。
MEMORY_EXTRACT_EVERY=0
HEARTBEAT_ENABLED=false

# 部署脚本自己用的:对外的域名。
CC_PUBLIC_HOST=${host}
ENVEOF
  umask 022
  chown "root:$APP_USER" "$ENV_FILE"
  chmod 640 "$ENV_FILE"
}

write_units() {
  say "配置开机自启(systemd)"
  local tz="${CC_TZ:-}"
  # 重跑时沿用上次的时区。
  if [ -z "$tz" ] && [ -f /etc/systemd/system/cc-ode.service ]; then
    tz=$(sed -n 's/^Environment=TZ=//p' /etc/systemd/system/cc-ode.service | head -n 1) || true
  fi
  [ -n "$tz" ] || tz="Asia/Shanghai"
  local common
  common="User=${APP_USER}
Group=${APP_USER}
Environment=HOME=${APP_HOME}
Environment=PATH=$(svc_path)
Environment=TZ=${tz}
Environment=NODE_ENV=production
Restart=always
RestartSec=3
NoNewPrivileges=true"

  cat > /etc/systemd/system/cc-ode.service <<UNIT
[Unit]
Description=cc-ode web app
After=network-online.target
Wants=network-online.target

[Service]
WorkingDirectory=${APP_DIR}
ExecStart=$(command -v node) ${APP_DIR}/server.js
${common}

[Install]
WantedBy=multi-user.target
UNIT

  # Bridge 的工作目录是人设目录,不是仓库;它自己会去读仓库里的 .env。
  cat > /etc/systemd/system/cc-ode-bridge.service <<UNIT
[Unit]
Description=cc-ode Claude Code bridge (claude -p)
After=network-online.target
Wants=network-online.target

[Service]
WorkingDirectory=${WORK_DIR}
ExecStart=$(command -v node) ${APP_DIR}/bridge/index.js
${common}

[Install]
WantedBy=multi-user.target
UNIT

  systemctl daemon-reload
  systemctl enable --quiet cc-ode.service cc-ode-bridge.service
}

write_caddy() {
  local host
  host=$(env_get CC_PUBLIC_HOST)
  [ -n "$host" ] || die ".env 里没有 CC_PUBLIC_HOST。"
  if [ -f "$CADDYFILE" ] && ! grep -qF "$CADDY_MARK" "$CADDYFILE" && ! grep -q '^:80 {' "$CADDYFILE"; then
    warn "${CADDYFILE} 是别人写的配置,我没有覆盖。请自己加一段把 ${host} 反代到 127.0.0.1:${APP_PORT}。"
    return 0
  fi
  say "配置 HTTPS:${host}"
  install -d /etc/caddy
  cat > "$CADDYFILE" <<CADDY
${CADDY_MARK}
${host} {
    encode zstd gzip
    reverse_proxy 127.0.0.1:${APP_PORT} {
        flush_interval -1
    }
}
CADDY
  systemctl enable --quiet caddy
  systemctl reload caddy 2>/dev/null || systemctl restart caddy
}

# 防火墙:只开 SSH、80、443。SSH 端口按这台机器上 sshd 实际在听的来,免得把自己关在外面。
setup_firewall() {
  say "配置防火墙(只开 SSH / 80 / 443)"
  # 三处取并集:sshd 的生效配置、ssh.socket(24.04 默认由 systemd 代听)、当前这次 SSH 连接。
  local ports
  ports=$({
    echo 22
    sshd -T 2>/dev/null | awk '$1 == "port" {print $2}' || true
    systemctl show ssh.socket -p Listen --value 2>/dev/null | grep -oE ':[0-9]+ ' | tr -d ': ' || true
    [ -n "${SSH_CONNECTION:-}" ] && echo "${SSH_CONNECTION##* }" || true
  } | grep -E '^[0-9]+$' | sort -un)
  for p in $ports; do ufw allow "${p}/tcp" >/dev/null; done
  ufw allow 80/tcp >/dev/null
  ufw allow 443/tcp >/dev/null
  ufw --force enable >/dev/null
}

wait_http() {   # wait_http <url> <秒>;带上访问密码,因为应用的 /api/health 要验密码
  local i token
  token=$(env_get APP_AUTH_TOKEN)
  for ((i = 0; i < $2; i++)); do
    curl -fsS --max-time 3 -o /dev/null -H "x-app-token: ${token}" "$1" 2>/dev/null && return 0
    sleep 1
  done
  return 1
}

restart_services() {
  say "启动服务"
  systemctl restart cc-ode.service cc-ode-bridge.service
  wait_http "http://127.0.0.1:${APP_PORT}/api/health" 30 || die "应用没起来。看日志:journalctl -u cc-ode -n 50"
  wait_http "http://127.0.0.1:${BRIDGE_PORT}/health" 30 || die "Bridge 没起来。看日志:journalctl -u cc-ode-bridge -n 50"
  note "应用和 Bridge 都在运行"
}

# 有没有能输入的终端。只看 /dev/tty 的权限不够:没有控制终端时文件在,但打不开。
has_tty() { (: < /dev/tty) 2>/dev/null; }

logged_in() {
  local out
  out=$(as_app claude auth status 2>/dev/null) || true
  grep -q '"loggedIn": *true' <<<"$out"
}

backup_data() {
  [ -n "$(ls -A "$DATA_DIR" 2>/dev/null)" ] || return 0
  say "备份数据"
  local file
  file="${BACKUP_DIR}/data-$(date +%Y%m%d-%H%M%S).tar.gz"
  # 停一下应用再打包:SQLite 的 WAL 文件在写入中途复制出来可能不完整。
  systemctl stop cc-ode.service 2>/dev/null || true
  local rc=0
  tar -czf "$file" -C "$(dirname "$DATA_DIR")" "$(basename "$DATA_DIR")" || rc=$?
  systemctl start cc-ode.service 2>/dev/null || true   # 不管备份成没成,先把应用拉回来
  [ "$rc" -eq 0 ] || die "备份失败,更新已中止(应用照常运行)。"
  chmod 600 "$file"
  # 只留最近 5 份。
  # shellcheck disable=SC2012
  ls -1t "${BACKUP_DIR}"/data-*.tar.gz 2>/dev/null | tail -n +6 | xargs -r rm -f
  note "已备份到 ${file}"
}

cmd_info() {
  local host token
  host=$(env_get CC_PUBLIC_HOST)
  token=$(env_get APP_AUTH_TOKEN)
  printf '\n\033[1;32m────────────────────────────────────────────\033[0m\n'
  printf '  访问地址   https://%s\n' "$host"
  printf '  访问密码   %s\n' "$token"
  printf '\033[1;32m────────────────────────────────────────────\033[0m\n'
  note "手机上用 Safari(iPhone)或 Chrome(安卓)打开地址,输入访问密码,再「添加到主屏幕」。"
  note "人设文件:${WORK_DIR}/CLAUDE.md    数据:${DATA_DIR}    备份:${BACKUP_DIR}"
  if logged_in; then note "Claude 订阅:已登录"; else warn "Claude 订阅还没登录 —— 执行 cc-ode login"; fi
}

cmd_login() {
  need_root
  if logged_in; then
    note "Claude 订阅已经登录,不用再登。想换账号先执行:sudo -u ${APP_USER} -H claude auth logout"
  else
    has_tty || die "这一步要在能输入的终端里做。请直接执行:cc-ode login"
    say "登录 Claude 官方订阅"
    note "下面会出现一个以 https://claude.ai 开头的链接:"
    note "  1. 把链接复制到你自己手机或电脑的浏览器里打开,用有订阅的 Claude 账号登录并点「授权」;"
    note "  2. 页面会给一串授权码,复制回来粘贴到这里,按回车。"
    echo
    as_app claude auth login --claudeai < /dev/tty || true
    logged_in || die "还没登录成功。再执行一次 cc-ode login;如果一直没有出现链接,执行 sudo -iu ${APP_USER} claude 后输入 /login。"
  fi
  systemctl restart cc-ode-bridge.service
  say "用订阅试发一句"
  if as_app bash -c "cd '${WORK_DIR}' && echo '只回复两个字:在的' | timeout 120 claude -p" 2>&1 | sed 's/^/    /'; then
    note "Claude Code 能正常回复。"
  else
    warn "试发没有成功(可能是订阅额度或网络)。稍后在 App 里发一条消息再看;日志:cc-ode logs"
  fi
  cmd_info
}

cmd_install() {
  need_root
  check_os
  ensure_swap
  install_packages
  install_claude
  ensure_user_and_dirs
  fetch_code
  write_env
  write_units
  setup_firewall
  write_caddy
  restart_services
  if logged_in; then
    cmd_info
  elif has_tty; then
    cmd_login
  else
    cmd_info
  fi
}

cmd_update() {
  need_root
  [ -d "${APP_DIR}/.git" ] || die "还没部署过。先跑首次部署命令。"
  backup_data
  fetch_code
  # 代码更新后,换成新版脚本来做剩下的事(单元文件、重启的写法可能也变了)。
  exec bash "${APP_DIR}/scripts/deploy.sh" _apply
}

cmd_apply() {
  need_root
  install_claude
  write_units
  write_caddy
  restart_services
  say "更新完成"
  cmd_info
}

cmd_status() {
  systemctl --no-pager --lines=0 status cc-ode.service cc-ode-bridge.service caddy.service || true
  echo
  if logged_in; then note "Claude 订阅:已登录"; else warn "Claude 订阅:未登录(cc-ode login)"; fi
  [ -d "${APP_DIR}/.git" ] && note "代码版本:$(git -C "$APP_DIR" log -1 --format='%h %s (%cd)' --date=short 2>/dev/null || true)"
}

# 注意:用 curl | bash 运行时,bash 是边读边执行的。下面这个 case 必须是文件的最后一条命令,
# 这样执行到它时整份脚本已经读完,中途哪个命令读了标准输入也吃不掉脚本。
case "${1:-install}" in
  install)  cmd_install ;;
  update)   cmd_update ;;
  _apply)   cmd_apply ;;
  login)    cmd_login ;;
  info)     need_root; cmd_info ;;
  status)   need_root; cmd_status ;;
  logs)     exec journalctl -f -u cc-ode -u cc-ode-bridge ;;
  restart)  need_root; restart_services ;;
  *)        echo "用法:cc-ode [install|update|login|info|status|logs|restart]"; exit 1 ;;
esac
