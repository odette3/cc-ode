# 一键部署到 VPS

把 cc-ode 装到一台全新的 Ubuntu 24.04 VPS 上，用 Claude Code（`claude -p`）接官方订阅，不需要 API Key。
你只做三件事：租机器、在网页终端里粘贴一条命令、完成一次 Claude 官方登录。其余由 [`scripts/deploy.sh`](../scripts/deploy.sh) 处理。

## 买什么配置

| 项 | 建议 |
| --- | --- |
| 系统 | **Ubuntu 24.04 LTS**（x86 或 ARM 都行） |
| 规格 | **2 核 / 2 GB 内存 / 20 GB 以上 SSD**。1 GB 内存也能跑（脚本会自动加 2 GB 交换空间），但偏紧 |
| 网络 | 要有**公网 IPv4**；80 和 443 端口能从外面访问（有「安全组」的云厂商要在控制台里放行这两个端口和 SSH） |
| 地区 | 选 Claude 官方支持的国家或地区。机器要能直接访问 `claude.ai` 和 `api.anthropic.com` |
| 域名 | 不用买。脚本默认用 `<IP>.sslip.io` 这种免费域名签 HTTPS 证书 |

## 部署

在 VPS 的网页终端（或 SSH）里以 root 粘贴这一条：

```bash
curl -fsSL https://raw.githubusercontent.com/odette3/cc-ode/master/scripts/deploy.sh | bash
```

不是 root 的话，把末尾的 `bash` 换成 `sudo bash`。大约三到五分钟。

想用自己的域名或换时区（默认 `Asia/Shanghai`，主动消息的静默时段按它算），先把域名的 A 记录指到这台机器，再这样跑：

```bash
curl -fsSL https://raw.githubusercontent.com/odette3/cc-ode/master/scripts/deploy.sh | CC_DOMAIN=chat.example.com CC_TZ=Asia/Shanghai bash
```

## 登录 Claude

脚本装完会直接进入登录这一步（如果没有，执行 `cc-ode login`）：

1. 终端里出现一个 `https://claude.ai/oauth/authorize?...` 开头的长链接。把它**完整**复制到你自己手机或电脑的浏览器里打开。
2. 用有订阅的 Claude 账号登录，点「授权」。
3. 页面给出一串授权码。复制它，回到终端，在 `Paste code here if prompted >` 后面粘贴，回车。
4. 脚本会用订阅试发一句话，然后打印**访问地址**和**访问密码**。

手机上用 Safari（iPhone）或 Chrome（安卓）打开访问地址，输入访问密码，再「添加到主屏幕」。

## 之后常用的命令

装完以后机器上多一个 `cc-ode` 命令（都用 root 执行）：

| 命令 | 作用 |
| --- | --- |
| `cc-ode update` | **一键更新**：先备份数据，再拉最新代码、更新 Claude Code、重启 |
| `cc-ode info` | 再看一遍访问地址和访问密码 |
| `cc-ode login` | 登录 / 重新登录 Claude 订阅 |
| `cc-ode status` | 服务状态、登录状态、代码版本 |
| `cc-ode logs` | 实时日志，Ctrl+C 退出 |
| `cc-ode restart` | 重启 |

## 脚本做了什么

- 装 Node.js 22（NodeSource）、Caddy（官方源）、git、ufw；装 Claude Code（`npm i -g @anthropic-ai/claude-code`）。
- 建一个专门跑服务的普通用户 `ccode`。Claude 的登录凭据在它的家目录里。
- 代码放在 `/opt/cc-ode`，归 root；服务用户只能读，改不了。
- 生成 `/opt/cc-ode/.env`：48 位随机访问密码，SQLite 存储，Bridge 用 `print` 模式（即 `claude -p`）并只监听本机。**只在第一次生成**，重跑脚本和更新都不会改它。
- 两个 systemd 服务，开机自启、崩溃自动重启：`cc-ode`（应用，8787）和 `cc-ode-bridge`（Claude Code 桥，8788）。两个端口都只在本机，对外只有 Caddy。
- Caddy 自动申请和续期 HTTPS 证书，反代到应用。
- 防火墙只开 SSH、80、443。

| 东西 | 位置 |
| --- | --- |
| 数据（聊天、记忆、Space、上传的图片） | `/var/lib/cc-ode` |
| 更新前的自动备份（留最近 5 份） | `/var/backups/cc-ode` |
| 人设 | `/home/ccode/companion-home/CLAUDE.md`，改完下一条消息起生效 |
| 配置 | `/opt/cc-ode/.env`，改完执行 `cc-ode restart` |

脚本可以重复执行：中途失败了，修好原因后再跑同一条命令即可。

## 遇到问题

| 现象 | 处理 |
| --- | --- |
| 回复是「演示 AI 在私聊里收到了…」 | Claude 订阅没登录或登录已失效。执行 `cc-ode login` |
| 浏览器提示证书错误或打不开 | 确认云厂商的安全组放行了 80 和 443；等一两分钟让证书签下来；`journalctl -u caddy -n 50` 看原因。免费域名偶尔会撞上签发频率限制，换成自己的域名最稳 |
| 回复很慢或超时 | `cc-ode logs` 看 Bridge 的输出；订阅额度用完时也会这样 |
| 想换访问密码 | 改 `/opt/cc-ode/.env` 里的 `APP_AUTH_TOKEN`，然后 `cc-ode restart` |
| 想换一台机器 | 新机器部署好后，停掉服务，把旧机器的 `/var/lib/cc-ode` 整个拷过去（属主 `ccode`），再 `cc-ode restart` |

## 说明

- `print` 模式下不显示思考过程（订阅版 CLI 在这个模式里不返回思考内容），需要工具授权的操作会被直接拒绝。想要思考过程可以把 `.env` 里的 `BRIDGE_MODE` 改成 `interactive`，但全新环境要先手动过几道确认，见 [CC-CONNECT.md](CC-CONNECT.md)。
- 自动提炼记忆和主动消息默认关闭，因为它们会消耗订阅额度。要开就改 `.env` 里的 `MEMORY_EXTRACT_EVERY` 和 `HEARTBEAT_ENABLED`。
- 这是给个人自用的部署方式：订阅额度是你自己的账号的，访问密码不要给别人。
