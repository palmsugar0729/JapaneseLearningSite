# AGENTS.md — JapaneseLearning 项目 AI 开发指南

> 本文档面向后续接手的 AI（Claude、Copilot 等），说明项目结构、开发约定和注意事项。

---

## 1. 项目概述

**JapaneseLearning** 是一款日语学习工具，支持 **Web SPA** + **微信小程序** 双端。

- **单词卡 SRS 系统** — SM-2 间隔重复算法，按 JLPT 级别（N5~N1）复习
- **练习题库** — 语法选择 + 翻译题，错题本 + 级别筛选
- **学习仪表盘** — 今日概览、快捷入口、学习动态

技术栈：uni-app (Vue 3 + TypeScript + Vite) 小程序 + Vue 3 SPA Web 版，Express + SQLite 后端。

---

## 2. 目录结构

```
JapaneseLearning/
├── docs/                  # 产品文档区
│   ├── PRD.md             # 产品需求文档
│   └── 开发日志.md
├── assets/
│   ├── design/            # 设计素材：效果图、UI参考图
│   ├── bug/               # 测试报错截图
│   └── reference/         # 参考图、灵感收集
├── notes/                 # 开发笔记：踩坑记录、技术方案
├── codes/
│   ├── web/               # 👈 Web 版 (Vue 3 + Vite SPA)
│   │   ├── src/
│   │   │   ├── types/     # TypeScript 类型定义
│   │   │   ├── utils/     # 工具函数（storage、shuffle）
│   │   │   ├── api/       # 数据加载 + HTTP 客户端
│   │   │   ├── composables/ # useSRS、useExerciseProgress、useStudyHistory
│   │   │   ├── views/     # 页面组件
│   │   │   ├── components/ # 图表等可复用组件
│   │   │   ├── content/   # 静态数据：JLPT 词库 16,427 词 + 教科书 LEVEL 1 920 词
│   │   │   ├── styles/    # SCSS 样式
│   │   │   └── router/    # Vue Router 路由
│   │   └── package.json
│   └── miniprogram/       # 👈 微信小程序版 (uni-app Vue 3)
│       ├── src/
│       │   ├── types/     # 类型定义（与 web 共享）
│       │   ├── utils/     # storage（uni.xxx 适配）、shuffle
│       │   ├── api/       # client（uni.request）+ vocabulary + exercise
│       │   ├── composables/ # 与 web 共享逻辑
│       │   ├── pages/     # 页面（index, word, exercise, login, user）
│       │   ├── components/ # 可复用组件
│       │   ├── content/   # 开发阶段只放 N5 词库
│       │   └── styles/    # 小程序适配样式（无 backdrop-filter）
│       ├── pages.json     # uni-app 路由配置
│       ├── manifest.json  # 微信小程序配置
│       └── package.json
├── server/                # Express + SQLite 后端
├── memory/                # AI 持久记忆
├── AGENTS.md              # 本文件
└── README.md              # 项目说明
```

---

## 3. 开发规则

### 3.1 代码区隔离
- **所有代码必须在 `codes/` 目录下**，不得在项目根目录编写代码
- **Web 版** → `codes/web/`，独立 Vue 3 + Vite 项目：`cd codes/web && npm run dev`
- **小程序版** → `codes/miniprogram/`，uni-app 项目：`cd codes/miniprogram && npm run dev:mp-weixin`
- 两端共享相同的类型定义、SRS 算法、练习进度等核心逻辑

### 3.2 文档规则
- 产品文档（PRD、迭代记录、需求变更）→ `docs/`
- 设计素材、效果图 → `assets/design/`
- 测试报错截图 → `assets/bug/`
- 参考图、灵感 → `assets/reference/`
- 开发笔记、踩坑记录 → `notes/`（建议文件名用日期前缀如 `2026-06-21-fisher-yates-shuffle.md`）

### 3.3 代码引用规则
- **代码文件不得引用 `codes/` 外部的文件**
- 所有 import 路径应保持在 `codes/web/src/`（或 `codes/miniprogram/src/`）内部
- 路径别名 `@/` → `src/`（如需要可在 vite.config.ts 配置）

### 3.4 数据格式

**两套词库，互不相干：**

| 词库 | 路径 | ID 格式 | 组织维度 |
|------|------|---------|----------|
| JLPT | `codes/web/src/content/japanese/words/{N5..N1}.json` | `n5-001` | JLPT 级别 N5~N1 |
| 教科书 | `codes/web/src/content/japanese/textbook/level-N/unit-NN.json` | `tb1-01-001`（= `tb{级别}-{课}-{序号}`） | 教材 LEVEL + 单元 |

- ⚠️ **两套词库的维度不同，不要混着统计。** `N5~N1` 是 JLPT 的维度，教科书按「LEVEL + 课」组织；教科书单词的 `level` 字段虽然填了 `N5`（难度参考），但**不能拿它去做 JLPT 级别统计**。级别进度卡片和统计页详情表都已拆成两组。
- 教科书条目额外字段：`source: "textbook"` / `textbook: "LEVEL 1"`（展示名）/ `textbookLevel: 1`（筛选用）/ `unit: 1`
- **加一本新教材**：把词表放进 `docs/vocabulary_files/LEVEL N/`，跑 `python codes/import_textbook_excel.py N` 即可（现有 level-1~4）。前端 LEVEL 按钮、进度分组、单元列表全部由 `getTextbookLevels()` 自动生成，**无需改代码**
- **教科书 JSON 不要手写**，用 `codes/import_textbook_excel.py` 从 Excel 导入（格式见 `DATA_TEMPLATE.md` 1.5 节）。手写容易漏字段、词性忘了剥方括号
- ⚠️ **教科书没有单元标题数据**。早先代码里硬编码过 16 条课次标题，核对后发现只有前 6 课与本课生词吻合、第 7~16 课零重合，判定为凭空生成，已删除。**不要再往代码里塞标题**，要用只能从书上抄
- ⚠️ **改教科书单词 ID 或内容会让旧学习进度错位**。进度按 `word_id` 存（服务端 `srs_progress` 表 / 前端 localStorage），ID 复用但词换了 = 「已学过」标记跑到别的词上。v2.6.1 换代时是用 `server/src/db.ts` 里的一次性迁移 + `meta` 表标记清的，见该文件注释
- 练习 ID 格式：demo 为 `ex-{序号}`；批量导入的专项题为 `ex-{level}-{序号}`（如 `ex-n5-001`）。**改 ID 会让错题本错位**，同词库道理
- 词性写法：不带方括号（`名`、`名・他動3`）—— 来源 Excel 带 `[]`，入库时要剥掉，与 JLPT 词库保持一致
- 日文特殊字符注意全角/半角区分

#### 词库懒加载（v2.6.3 起）

**词条不进首屏 chunk，进哪级拉哪级。** 两套词库合计 5 MB 原始 / 588 KB gzip（光 `N1.json` 就 1.98 MB，比整个教科书还大），全打进首屏的话一个 N5 水平的学生要先下完 N1 的 9185 个词。

分两层：

| 层 | 位置 | 获取方式 |
|---|---|---|
| **清单** | `codes/web/src/content/japanese/vocabulary-index.json` | 同步 import，1.7 KB |
| **词条** | `words/*.json`、`textbook/level-N/unit-NN.json` | `import.meta.glob` 非 eager，动态 `import()` |

- **清单是构建期生成的，且不进仓库**。生成脚本 `codes/web/scripts/gen-vocab-index.mjs`，挂在 `package.json` 的 `predev` / `prebuild` 上，`npm run dev` / `build` 自动重跑。`.gitignore` 掉了它，这样它不可能和实际词库对不上
- **清单只存「条数」不存 ID 列表**（1.7 KB vs 20,774 个字符串）。前提是**两套词库的 ID 都连续无缺号**，所以条数足以推出全部 ID，进而查 `progressMap` 算进度，一个词条都不用读进内存
- ⚠️ **但补零宽度存了，也必须存**（清单里是 `{count, pad}`）。宽度是每个文件的历史遗留：N4 有 1229 条却是 3 位宽（`n4-001`…`n4-1229`），N2 有 4386 条反而是 4 位（`n2-0001`）。**只存 count 会静默生成错 ID、把所有人的学习进度错位**
- ⚠️ **改词库 ID 或删词条后必须重新生成清单**（跑一次 `npm run dev` 即可）。`gen-vocab-index.mjs` 里有断言逐条核对「按 `{count,pad}` 推出来的 ID」和文件里真实的 ID，对不上就直接报错退出，不会让错 ID 悄悄流到线上
- **前端怎么用**：仪表盘/统计这些只要数字的地方走**清单 + ID**（`getJlptIds()` / `getTextbookIds()` / `getAllStudyIds()`，配 `useSRS` 的 `getStatusCounts` / `getStatsFromIds`），一个词条都不加载；要渲染 `word/reading/meaning` 的地方（复习卡片、浏览列表）才 `await loadJlptLevel()` / `loadTextbookUnit()` / `loadTextbookLevel()`
- ⚠️ **`Word.level` 和 `source: 'jlpt'` 是从 glob 的 key 路径合成的**，数据里没有这两个字段（见 [memory/word-data-level-field.md](memory/word-data-level-field.md)）。`extractLevelFromPath()` 丢了，级别筛选会**静默返回空**而不是报错

### 3.5 SRS 算法
- 实现在 `codes/web/src/composables/useSRS.ts`（小程序端同构一份于 `codes/miniprogram/src/composables/useSRS.ts`）
- 基于 SM-2 算法，反馈质量映射：known=5, vague=3, unknown=0
- 每日新词上限：10（`MAX_NEW_PER_DAY` 常量）
- 学习进度存储在 localStorage key `japanese-learning:srs-progress`
- ⚠️ **初始化必须无条件调用**：`App.vue` 的 `onMounted` 里不分登录与否都调 `initSRS()` / `initExercise()`。匿名用户只有 localStorage 一个数据来源，若只在有 token 时初始化，刷新后内存里是空的，下一次 `saveAll()` 会用空 map 把本地进度整个覆盖掉（表现就是「刷新一次进度全没」）。
- ⚠️ **但登录/注册成功后不要再调这两个 init**：新账号服务端是空的，会把内存里匿名试用的进度覆盖掉。现状是登录后不调用，匿名进度会在下次 `saveAll()` 时随登录态推到服务端，等于天然继承。要动这块务必先看 `useSRS.ts` 里 `initSRS` 的注释。
- ⚠️ **小程序端与 web 相反**：`codes/miniprogram/src/pages/login/login.vue` 在登录后**会**调 init，所以小程序踩的是反向的坑（匿名进度被新账号覆盖）。小程序暂缓上线故未改，恢复开发时要一并处理。

### 3.6 账号校验规则（v2.6）

校验规则的**唯一定义处是 `server/src/validation.ts`**，前端在 `codes/web/src/utils/validation.ts` 镜像同一份常量、正则与错误文案，避免两端漂移。改规则时**两边都要改**。

- **用户名**：5~32 字符，仅允许 汉字/平假名/片假名/字母/数字/`_`/`-`，禁空格与标点
- **密码**：≥8 字符，数字/小写/大写/特殊字符 四类中至少三类
- **改名**：改 `username` 后必须**重新签发 JWT 返回给前端**，否则导航栏仍显示旧名
- **违禁词**：⚠️ 本期未实现，仅预留 `contentFilter(text)` 空实现于注册与改名的调用点。接入时只改函数体，不动业务代码

> 后端校验改严会**同时影响小程序注册**（走同一 `/api/auth/register` 接口）。

### 3.6.1 账号删除与改名配额（v2.6.4）

**改名限频**：滚动 **30 天**内最多 **3** 次，记账表 `username_changes`。

- 配额常量（`USERNAME_CHANGE_LIMIT` / `USERNAME_CHANGE_WINDOW_DAYS`）**只在 `server/src/validation.ts` 一处**，⚠️ **不要镜像到前端** —— 镜像机制（3.6）是为「提交前即时格式校验、省一次网络往返」，而配额是每次改名都会变的服务端状态，前端硬编码会静默漂移。前端只用被拒时服务端返回的文案与 `nextAvailableAt`
- 检查顺序：格式 400 → 违禁词 400 → 占用 409 → **同名早返回（不记账、不消耗配额）** → 配额 429 → 写
- ⚠️ **`username_changes.changed_at` 只能由 SQLite 生成**（`DEFAULT (datetime('now'))`）。绝不要从 JS 传 `new Date().toISOString()`：第 11 位是 `'T'`(0x54) 而 SQLite 的是 `' '`(0x20)，**同一天的任何 ISO 值都大于任何 SQLite 值**，配额会静默算错且完全不报错。同理禁用 `datetime('now','localtime')`
- ⚠️ 「可再改日期」用 `ORDER BY changed_at DESC LIMIT 1 OFFSET (LIMIT-1)`，**不要**用「窗口内最早一次 + 30 天」—— 后者依赖「限额常量永不变」，调低上限会把日期报晚
- 返回给前端的是 **ISO UTC**，中文日期由前端 `toLocaleDateString('zh-CN')` 本地化（服务端拼日期会用服务器时区，中国用户傍晚前后差一天）

**注销账号**：`POST /api/auth/delete-account`，真删。

- ⚠️ **不依赖 `ON DELETE CASCADE`**：`CREATE TABLE IF NOT EXISTS` 对已存在的表是 **no-op**，线上库是历史产物 —— 若某张表当年没有外键，单条 `DELETE FROM users` 会**静默留下孤儿行**。实现是事务内**显式逐表 DELETE**，CASCADE 只当第二道保险
- ⚠️ **新增以 `user_id` 关联 users 的子表必须带 `ON DELETE CASCADE`**，并同步 `routes/auth.ts` 里那份 `CHILD_TABLES` 清单
- ⚠️ **`authMiddleware` 会查用户是否还在**，查不到返回 **410 Gone**（区别于 401「token 无效/过期」）。这是必需的：否则注销后旧 JWT 在 7 天内仍是「有效会话」，且 `PUT /username` 的记账 INSERT 会因外键失败变 500
- ⚠️ **前端注销后的收尾顺序不能改**：`setToken(null)` → `resetAllProgress()` / `resetAllExerciseProgress()` → `resetSRSInit()` / `resetExerciseInit()`。那两个 reset 函数内部都是 `if (getToken()) await api.put(...)`，**token 必须先清**，否则会拿已删账号的 token 推空载荷；本地镜像也必须清，否则新注册的号会被 `initSRS` 的合并逻辑补推进旧进度
- 微信账号（`password_hash` 为空串）**不支持自助注销**，提示联系邮箱。「输入用户名确认」是摩擦不是认证 —— 用户名在用户中心明文显示

### 3.7 页脚与备案约定

- **两个备案号都必须展示**：工信部 ICP「沪ICP备2026043380号-1」→ `beian.miit.gov.cn`；公安联网备案「沪公网安备31011302009700号」→ `beian.mps.gov.cn`。公安备案按官方惯例配「图标 + 文案」链接，图标在 `codes/web/public/beian.png`。
- 页脚结构为三栏：**左**隐私政策·联系我们 / **中**备案号 / **右** busuanzi 访问统计。中间栏要靠左右两栏 `flex: 1` 才能真居中（只写 `space-between` 会偏）。
- ⚠️ **不要往 footer 上用亮色字压本站背景**。本站底色是浅绿渐变（`styles/theme.scss`），亮色字对比度极低（`#999` 只有 1.46:1，奶白更差只有 1.40:1）。现行方案是半透明深色底 `rgba(44,62,80,.82)` + 奶白字 `#f2f6f3`，达标 6.66~7.06:1。改配色前先算对比度。
- `/privacy`、`/contact` 是**公开路由**，不能加 `requiresAuth`（备案要求可访问）。
- `/word`、`/exercise`、`/user` 都带 `requiresAuth`，未登录会跳 `/login`。首页 `/` 是**公开门面**（匿名可看欢迎页与入口卡片），这是有意为之，别顺手给它加上 `requiresAuth`

### 3.8 部署与环境变量

- **部署是 `scp`，不是 `git pull`** —— 服务器连不上 GitHub（已实测）。`push` 到 GitHub 与部署到服务器是**两件独立的事**。
- **目录归属决定要不要 sudo**：`server/src/`、`server/data/` 属 **root**；`codes/web/dist` 属 **ubuntu**。后端必须先传 `/tmp/` 再 `sudo cp`。
- **`pm2` 不在 ubuntu 的 PATH 里**（装在 root 的 nvm 下），必须 `sudo env PATH=/root/.nvm/versions/node/v20.20.2/bin:$PATH pm2 ...`。
- ⚠️ **验证接口别用 `http://127.0.0.1/api/health`**，会命中 nginx 80 端口那个 `return 404` 的 server 块，看起来像后端挂了。用公网域名，或直连 `:3001`。
- 🔐 **环境变量**：`PORT` / `JWT_SECRET` / `WX_APPID` / `WX_SECRET`。线上密钥放 `/root/.jplearning-secrets.env`（600，root），由 PM2 注入，**改完必须 `pm2 save`**，否则重启退回默认值。`WX_SECRET` **绝不能提交进仓库**；改 `JWT_SECRET` 会踢掉所有已登录用户（签名对不上），挑人少时做。

> 详细步骤见 [docs/服务器部署指南.md](docs/服务器部署指南.md)。

### 3.9 uni-app / 小程序
- 小程序版在 `codes/miniprogram/`，基于 uni-app (Vue 3 + Vite + TS)
- 存储通过 `storage.ts` 封装，内部使用 `uni.getStorageSync` / `uni.setStorageSync`
- 避免 `backdrop-filter`（小程序不支持），使用扁平卡片风格
- 数据加载：开发阶段用 `import.meta.glob` 加载本地 JSON（仅 N5 词库），上线后走 API 按需加载
- API 客户端使用 `uni.request` 替代 `fetch`
- Web 版不动，在 `codes/web/`

### 3.10 数据库备份

- **线上库必须定期备份**，脚本 `server/scripts/backup-db.mjs`，cron 每天 03:17（root），产出在 `/opt/japanese-learning/backups/`，留 14 份，日志 `/var/log/jplearning-backup.log`
- ⚠️ **库跑在 WAL 模式，绝不能直接 `cp` 主库文件** —— 主库平时只有 4KB，真实数据在 `-wal` 里，`cp` 拿到的是不完整快照。脚本用的是 SQLite 在线备份 API
- ⚠️ **服务器没有 `sqlite3` CLI**，别照抄 `.backup` 那种写法；查库用 server 自带的 better-sqlite3（注意：脚本放 `/tmp` 时 `require` 会失败，模块解析按脚本所在目录走，必须用绝对路径指到 `server/node_modules`）
- 备份产出是**非 WAL 单文件**，校验通过（`integrity_check` + 行数）才留下，校验失败当场删除并非零退出
- ⚠️ 同盘备份**防不了磁盘损坏**，只能防误删和写坏。异地容灾尚未做

---

## 4. 当前状态

### 已完成
- [x] SRS 单词卡系统（Dashboard / 复习 / 浏览 / 统计）
- [x] 练习题库（设置 / 答题 / 结果 / 错题本）
- [x] 学习仪表盘主页
- [x] Fisher-Yates 洗牌算法
- [x] JLPT 级别筛选复习
- [x] N5~N1 全级别词库（16,427 词）
- [x] 独立应用拆分（移除旧博客文章系统）
- [x] 用户系统 + SQLite 后端 + 微信登录接口
- [x] 学习统计图表（ECharts + 小程序原生 view）
- [x] uni-app 微信小程序（页面功能已迁移）
- [x] 服务器部署上线 + ICP 备案 + SSL（`jplearning.palmsugar.cn`）
- [x] 公安联网备案（沪公网安备31011302009700号）

### v2.7（✅ 2026-12-10 已实现，待部署）
> 详见 [docs/2026-12-10-v3.0-todo-list.md](docs/2026-12-10-v3.0-todo-list.md)

- [x] 165 道 AI 生成选择题导入（`codes/import_exercise_md.py` → `choice-n{5,4,3,2}.json`）
- [x] 答题卡（未答 / 答对 / 答错三态 + 点击跳题）
- [x] 结果页全题回顾（全部 / 只看错题）
- [x] 空解析隐藏（`explanation === ''`）
- [x] 错题本独立页 `/exercise/wrong`（级别分组 + 单题移除 + 重练全部）
- [x] 题型空状态提示
- [x] `ExamType` / `Paper` 类型预留（无数据、无 UI）
- [ ] **浏览器验收 / 部署**

### v2.6.1（✅ 2026-09-19 已部署上线，待浏览器验收）
> 详见 [docs/开发日志.md](docs/开发日志.md) 2026-09-19 条目

- [x] 教科书词库换代：LEVEL 1 全 16 课 / 920 词，替换原 4 课 / 175 词
- [x] 教科书改为按级别分目录 `textbook/level-N/unit-NN.json`
- [x] 前端 LEVEL 选择（Dashboard + 浏览模式）
- [x] 级别进度统计拆成 JLPT / 教科书两套
- [x] 服务端一次性迁移清掉旧 `tb1-*` SRS 进度（线上清掉 6 行，因新旧 ID 同形，靠 `meta` 表标记位区分）
- [x] **前后端同时部署**（满足「后端必须与新前端一起上」的约束，否则旧前端会把 `tb1-*` 旧记录推回来）
- [ ] **浏览器验收**

### v2.6（✅ 2026-09-15 已上线）
> 完整清单见 [docs/2026-09-15-todo-list.md](docs/2026-09-15-todo-list.md)

- [x] footer：公安备案号 + 图标 + 隐私政策 + 联系我们 + 访问统计（busuanzi）
- [x] 首页三入口卡片（日语学习 / 刷题 / 未来开放）
- [x] 刷题新增题型：`fill` 语法词填空、`reading` 读音练习（输入作答）+ 未来开放占位
- [x] 用户中心：修改用户名 / 修改密码
- [x] 注册校验强化（用户名 5~32、密码 ≥8 且四类含三类）
- [x] 顺带修复：导航栏用户名刷新即消失、`App.vue` 用户状态非响应式
- [ ] ⏳ 练习题库数据补充（**`fill` / `reading` 数据仍为空，新题型答题流程未被真实数据验证过**）
- [x] 隐私政策运营者说明（2026-09-16）——个人备案主体为真名，页面上改用「由个人开发者运营」+ ICP 备案号作可追溯标识
- [ ] 内容审核机制（违禁词过滤，本期未做 — 已知合规缺口）

### 待完成
- [ ] **v3.0 刷题体系（v2.7 已实现，待部署；v2.8~v3.0 规划中）**：v2.7 免费专项练习 → v2.8 题库收口 → v2.9 套卷地基 → v3.0 付费上线。主清单见 [docs/2026-12-10-v3.0-todo-list.md](docs/2026-12-10-v3.0-todo-list.md)，需求见 [docs/needs2.md](docs/needs2.md)
- [ ] 语音播放（TTS）
- [ ] ⏸ 小程序上线（暂缓：Web 端先给学生试用，反馈后再跟进）
- [ ] 跨设备同步优化（长期）

---

## 5. 常见操作

### Web 版
```bash
cd codes/web
npm install
npm run dev          # → http://localhost:5173
```

### 微信小程序版
```bash
cd codes/miniprogram
npm install
npm run dev:mp-weixin  # 编译到 dist/build/mp-weixin/
# 用微信开发者工具导入 dist/build/mp-weixin/ 目录
```

### 后端
```bash
cd server
npm install
npm run dev          # → http://localhost:3001
```

### 添加新单词
- **JLPT 单词**：编辑 `codes/web/src/content/japanese/words/{N5|N4|N3|N2|N1}.json`
- **教科书单词**：**不要手写 JSON**，用 `python codes/import_textbook_excel.py <级别>` 从
  `docs/vocabulary_files/LEVEL N/` 的 Excel 导入，格式见 `DATA_TEMPLATE.md` 1.5 节
- 两种情况都要确保 `id` 唯一、JSON 格式合法。**改已有词条的内容或 ID 会打乱用户进度**，见 3.4 节

### 添加新练习
1. **批量**：把 Markdown 放进 `docs/刷题资料库/`（格式见现有 `【总集·N*】词汇语法选择.md`），跑 `python codes/import_exercise_md.py`。脚本会校验题数 = 答案数、每题 4 选项、题号连续、与现有题去重；输出 `choice-n{5,4,3,2}.json`
2. **单条**：编辑 `codes/web/src/content/japanese/exercise/exercises.json`
3. **不要手改 `choice-n*.json`**——重跑脚本会覆盖；改源 Markdown 再导
4. ⚠️ 改题目 ID 或换题会让错题本错位（错题本按题目 ID 存）

---

## 6. 注意事项

- `storage.ts` 使用 `japanese-learning:` 前缀，迁移时按需修改
- ⚠️ **`docs/vocabulary_files/` 下的 xlsx 只要用 Excel 打开过就会显示为已改动**，实际单元格内容一个都没变（纯格式/内部结构差异，`git diff` 只显示 `Bin N -> M bytes`）。这类抖动**不要提交**，提交前 `git checkout -- "docs/vocabulary_files/LEVEL N"` 还原即可。判断依据：用 openpyxl 逐单元格比对两边的值，不一致才是真改动
- **词库是懒加载的**（v2.6.3 起）。数据不再全部打进首屏 chunk，而是进哪级拉哪级 ——
  详见 3.4 节的「词库懒加载」。`Vocabulary.vue` 的图表 chunk 约 650 KB 是 echarts 本身，
  与词库无关
- PRD.md 包含完整的版本历史和变更记录
- ⚠️ **内容审核未实现**：用户名可自定义但无违禁词过滤，`contentFilter` 是空实现。这是已知合规缺口，见 PRD「待完成 · 长期」
- 迭代待办文档命名规范：`docs/YYYY-MM-DD-todo-list.md`，需求原文放 `docs/needs.md`
- 用户中心改用户名后**必须重签 token**，否则前端导航栏用户名不同步；且改名有频率限制，见 3.6.1
- ⚠️ **注销账号是真删**（v2.6.4 起）。动 `authMiddleware` / `db.ts` 的 schema / 前端登录态清理前，先读 3.6.1 —— 那里有三处写错会静默出问题的地方：`ON DELETE CASCADE` 在已有表上不生效、`changed_at` 不能由 JS 生成、前端注销后清 token 与清本地镜像的顺序
- ⚠️ **加新页面时别忘了页面级鉴权**。带 `requiresAuth` 的现有路由：`/word`、`/exercise`、`/user`、`/user/delete`；`/privacy`、`/contact`、`/` 必须保持公开（备案要求）
- ⚠️ **`.eye`（密码小眼睛）的居中不能用 `transform`** —— `styles/global.scss` 有全局 `button:active { transform: scale(0.8) }`，会覆盖掉 `translateY(-50%)` 导致按下瞬间跳位
- ⚠️ **测试脚本不要放进仓库**。浏览器验收用 `playwright-core` + `channel: 'chrome'`，脚本跑在系统临时目录；后端接口验证同理
