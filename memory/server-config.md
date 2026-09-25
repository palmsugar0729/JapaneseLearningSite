---
name: server-config
description: 腾讯云轻量服务器配置信息 + 部署操作要点（PM2 跑在 root、目录归属、scp 流程、密钥注入与 pm2 save）
metadata:
  type: project
---

# 腾讯云轻量服务器

**配置：** 4 核 4GB 内存 40GB SSD

**当前状态：** 网页版已上线（HTTPS，2026-09-04）；v2.6 前后端已于 2026-09-15 部署并线上验证；v2.6.1（教科书词库换代）于 2026-09-19 部署；v2.6.3 于 2026-09-23、**v2.6.4（注销账户 + 改名限频）于 2026-09-25 部署并线上验证**（`/api/health` 200）

**IP：** 124.221.0.238
**实例 ID：** lhins-keecg7lu
**系统：** Ubuntu 24.04 LTS

**SSH 登录：** 用户 `ubuntu`（**不是 root**），密钥 `~/Downloads/jplearning.pem`，本地已配 ssh config 别名 `jplearning`，有免密 sudo。⚠️ 部署指南里写的 `root@` 是错的

**域名：** palmsugar.cn，子域名 `jplearning.palmsugar.cn` → 已解析到服务器 IP

**代码路径：** `/opt/japanese-learning/JapaneseLearningSite/`
**Web root：** `/opt/japanese-learning/JapaneseLearningSite/codes/web/dist`（ubuntu 所有，可直接 scp）
**数据库：** `/opt/japanese-learning/JapaneseLearningSite/server/data/japanese.db`

---

## ⚠️ 部署操作要点（血泪，别再踩）

**1. PM2 跑在 root 下，且 `pm2` 不在 ubuntu 的 PATH 里**（连 `bash -lc` 都找不到）。必须显式指定 node 路径：

```bash
sudo env PATH=/root/.nvm/versions/node/v20.20.2/bin:$PATH pm2 list
sudo env PATH=/root/.nvm/versions/node/v20.20.2/bin:$PATH pm2 restart japanese-api
```

裸跑 `pm2` 会报 `/usr/bin/env: 'node': No such file or directory`，看起来像 pm2 没装，其实是 PATH 问题。

**2. `server/src/` 是 root 所有，`codes/web/dist` 是 ubuntu 所有。**
→ 前端可以直接 scp；后端必须先传到 `/tmp/`，再 `sudo cp` 进目标目录（并 `chown root:root` 保持权限一致）。

**3. 用 scp 部署，不要 `git pull`。** 服务器拉不到 GitHub（国内网络），本机直连 GitHub 也不通。传文件用 tar 打包再 scp，比逐个文件快且可靠。

**4. 服务器上的 git 仓库报 "dubious ownership"**（仓库是 root 所有）。要看状态得先 `sudo git config --global --add safe.directory /opt/japanese-learning/JapaneseLearningSite`。

**5. 验证接口别访问 `http://127.0.0.1/api/health`** —— nginx 的 80 端口 server 块对 `jplearning.palmsugar.cn` 是 `return 404`，用 IP/Host 直接 curl 会拿到 nginx 的 404 页面，**看起来像后端挂了，其实不是**。要从公网用 `https://jplearning.palmsugar.cn/api/health` 验证。

**6. 回滚素材：** 每次部署都留了备份 —— `server/src/routes/auth.ts.bak-<时间戳>`、`codes/web/dist.bak-<时间戳>`（2026-09-25 那次前端留的是 `codes/web/dist.prev`，命名没统一）。后端回滚也可以直接 `git show <上一个提交>:server/src/xxx.ts` 取回。

**7. `node` / `pm2` 都不在 ubuntu 的 PATH 里**，所以 `pm2 jlist | node -e ...` 这类管道会在后半段报 `node: command not found`。要跑 node 脚本一律 `sudo env PATH=/root/.nvm/versions/node/v20.20.2/bin:$PATH node ...`。

**8. 后端是 PM2 直跑 tsx，改完源码不用编译。** `pm2 describe japanese-api` 显示 `script path` 是 `server/node_modules/.bin/tsx`、`script args` 是 `src/index.ts` —— **直接执行 TS 源码**。`server/package.json` 里的 `"build": "tsc"` / `"start": "node dist/index.js"` **线上完全没在用**，别照着它去 `npm run build` 或去找 `dist/index.js`。改 `server/src/*.ts` 的正确做法就是：传 `/tmp` → `sudo cp` → `sudo chown root:root` → `pm2 restart`。

**9. 服务器上没有 `sqlite3` CLI**，查库要借 server 自带的 better-sqlite3。⚠️ 脚本放 `/tmp` 时 `require('better-sqlite3')` 会失败（模块解析按**脚本所在目录**找 node_modules，不是 cwd），必须写绝对路径：

```js
const BASE = "/opt/japanese-learning/JapaneseLearningSite/server"
const D = require(BASE + "/node_modules/better-sqlite3")
const db = new D(BASE + "/data/japanese.db", { readonly: true })
```

**更省事的办法（2026-09-25 用这招，连脚本文件都不用落盘）**：把脚本从 stdin 喂给 `node`，并让 **cwd = server 目录** —— `node` 读 stdin 时按 cwd 解析模块：

```bash
ssh jplearning 'cd /opt/japanese-learning/JapaneseLearningSite/server && sudo env PATH=/root/.nvm/versions/node/v20.20.2/bin:$PATH node' <<'EOF'
const Database = require('better-sqlite3')
const db = new Database('data/japanese.db', { readonly: true })
console.log(db.prepare('SELECT COUNT(*) n FROM users').get().n)
db.close()
EOF
```

只读探查一律加 `{ readonly: true }`。

**10. 看 pm2 日志别只看尾巴就下结论。** `pm2 logs --nostream` 把 out 和 error 两个文件的尾部拼在一起，**不是时间顺序**。曾出现「error 尾部是崩溃、out 尾部是启动成功」的假象，实际那条崩溃是 2026-08-29 的陈旧内容（2026-09-25 又被这条骗了一次：`Cannot add a UNIQUE column` 是 8 月 29 的）。判定方法：`sudo stat -c "%y" /root/.pm2/logs/japanese-api-error.log` 比对进程启动时间（`ps -o lstart= -p $(pm2 pid japanese-api)`）。

**11. ⚠️ `scp` 多个同名文件会在 `/tmp` 里互相覆盖 —— 用的是 basename。** 2026-09-25 踩到：`scp server/src/auth.ts ... server/src/routes/auth.ts jplearning:/tmp/` 两个源文件都叫 `auth.ts`，落成同一个 `/tmp/auth.ts`，后传的覆盖先传的；接着 `sudo cp /tmp/auth.ts $S/auth.ts` 就把 **routes 的内容写进了后端入口**，`pm2 restart` 后会直接起不来。**修法**：每个文件在 `/tmp` 用互不重名的名字（如 `/tmp/v264-src-auth.ts`）。**重启前必须核对**：①`ls -la` 的文件大小对不对（`auth.ts` 该是 ~1.8 KB 而不是 14 KB）②`md5sum` 与本地 `git show HEAD:<path> | md5sum` 逐个对齐。别指望「传上去了」。

---

## 🔐 密钥（JWT_SECRET 已于 2026-09-15 轮换）

**背景：** 线上**从来没有 `.env`**（依赖里也没有 `dotenv`，只能靠进程环境变量注入），所以后端一直回退到源码里硬编码的 `'japanese-learning-dev-secret'`。而源码在 GitHub 上公开 —— 等于**任何看过源码的人都能伪造任意用户的登录态**。

**现状：** 密钥文件 `/root/.jplearning-secrets.env`（权限 600，属主 root），由 PM2 注入进程环境：

```bash
set -a; . /root/.jplearning-secrets.env; set +a
sudo env PATH=/root/.nvm/versions/node/v20.20.2/bin:$PATH pm2 restart japanese-api --update-env
sudo env PATH=/root/.nvm/versions/node/v20.20.2/bin:$PATH pm2 save   # 不 save 重启后会丢
```

**验证结果（2026-09-15）：** 用旧默认密钥伪造的 token 访问 `GET /api/progress/srs` → **401 拒绝**；用新密钥签发 → **200 放行**。`/root/.pm2/dump.pm2` 中已含 64 位新密钥且与密钥文件一致，`pm2-root.service` 为 enabled，**重启后不会退回默认值**。

**回滚方式：** 旧值就是源码默认值，所以「回滚」= 把 `JWT_SECRET` 从环境里去掉，进程会自己回退 —— 但那样等于恢复漏洞，只在排查故障时临时用。

**教训：** 换密钥会让**所有已登录用户掉线**（token 签名对不上），要挑没人用的时候做。

**待办：** `WX_SECRET` 同样不能进仓库（见 `docs/2026-08-16-todo-list.md`）；`WX_APPID`/`WX_SECRET` 尚未配置，微信登录接口还没真正跑通。

---

**已部署：**
- Node.js 20 + nvm、PM2（进程名 `japanese-api`，开机自启，restarts 计数会累积）
- Nginx 静态托管 + `/api` 反代（localhost:3001）+ SPA fallback + gzip + `/assets` immutable 缓存
- 站点配置在 `/etc/nginx/sites-available/japanese-api`（仓库里有副本 `nginx-jplearning.conf`），签名证书由 certbot 管理
- Express 后端（PM2 守护，稳定 online）

**Nginx 踩坑：** `gzip_types` 必须显式含 `application/javascript` 等，否则 JS 不压缩（nginx 默认只压 text/html）—— 2026-09-05 已修，词库 chunk 3.2MB→654KB。

**备案：** ✅ ICP 已通过（2026-09-04）备案号 **沪ICP备2026043380号-1**；✅ 公安联网备案已通过，**沪公网安备31011302009700号**。两者均已加到 web footer（公安备案另配 `beian.png` 图标）。

**待办：**
- 小程序端 API 地址换成正式域名 `https://jplearning.palmsugar.cn/api`（当前是服务器 IP，测试阶段）
- 微信登录：`/api/auth/wx-login` 接口已实现（2026-08-16），待配 `WX_APPID`/`WX_SECRET` 环境变量
- ~~数据库备份 crontab~~ ✅ 2026-09-19 已挂（每天 03:17，脚本 `server/scripts/backup-db.mjs`，产出 `/opt/japanese-learning/backups/` 留 14 份，日志 `/var/log/jplearning-backup.log`）。见 [[v2.6.2-plan]]

---

## 本机 git push 的前提

本机 git 配了代理 `http.proxy=http://127.0.0.1:7897`（Clash 之类）。**代理没开时 `git push`/`fetch` 会失败**，直连 GitHub 也不通。报错形如 `Failed to connect to github.com port 443 via 127.0.0.1`。此时 commit 本地照常，push 交给用户手动做即可。

**部署指南：** [[docs/服务器部署指南]]，见项目 `docs/服务器部署指南.md` —— **已于 2026-09-15 按线上实测重写**，上面这些坑都固化进去了，日常部署看它的第 1 节即可。
