# JapaneseLearning — 产品需求文档（PRD）

> 项目：JapaneseLearning（日语学习独立应用）
> 当前线上版本：v2.6.4（账号体验与安全：密码可见性 / 导航 / 注册提示 / 注销账户 / 改名限频）
> 规划中版本：v3.0（刷题体系：专项练习 → 套卷地基 → 付费上线，2026-12-10 规划，未开工）
> 日期：2026-09-25（v2.6.4） / 2026-12-10（V3 规划）
> 上一版本：v2.6.3（词库按级别懒加载 + SRS 双写缺陷修复，✅ 已部署 2026-09-23）
>
> v2.6.4 清单见 [[2026-09-25-todo-list]]；V3 计划见 [[2026-12-10-v3.0-todo-list]]；需求原文见 [[needs2]]（v2.6 原文见 [[needs]]）。

---

## 1. 项目概述

**JapaneseLearning** 是一款独立的日语学习工具，提供 Web SPA 体验。核心功能：

- **单词卡 SRS 系统** — 基于 SM-2 间隔重复算法，覆盖 N5~N1 共 16,427 词
- **练习题库** — 语法选择 / 翻译 / 语法词填空 / 读音练习，支持级别筛选和错题本
- **学习仪表盘** — 今日概览、快捷入口、学习动态

技术栈：Vue 3 + TypeScript + Vite + SCSS；Express + SQLite 后端提供账号与进度同步，未登录时自动降级为 `localStorage` 兜底。

---

## 2. 当前功能清单

### 2.1 单词卡 SRS 系统 ✅

| 功能 | 状态 |
|------|------|
| Dashboard 概览（今日待复习/新词/连续天数/级别进度） | ✅ |
| 今日复习模式（翻卡交互 + 认识/模糊/不认识反馈） | ✅ |
| SM-2 算法（ef/repetitions/interval/nextReview） | ✅ |
| 单词浏览模式（级别/状态筛选 + 关键词搜索） | ✅ |
| 学习统计页（总览 + 各级别详情表） | ✅ |
| JLPT 级别筛选复习（N5~N1/全部） | ✅ |
| Fisher-Yates 随机打乱复习队列 | ✅ |

### 2.2 练习题库 ✅

| 功能 | 状态 |
|------|------|
| 练习设置页（级别/题型/题数选择） | ✅ |
| 答题模式（选择 → 提交 → 解析 → 下一题） | ✅ |
| 结果页（正确率/用时/错题回顾） | ✅ |
| 错题本（自动记录 + 错题重练） | ✅ |
| 练习历史记录 | ✅ |
| Fisher-Yates 随机抽题 | ✅ |
| 题型：语法选择 `choice` / 翻译 `translation` | ✅ |
| 题型：语法词填空 `fill` / 读音练习 `reading`（输入框作答） | ✅ v2.6 ¹ |
| 题型：未来开放（禁用占位） | ✅ v2.6 |
| 输入题判分归一化（全角→半角、片假名→平假名、多答案匹配） | ✅ v2.6 |
| 答题卡 / 全题回顾 / 错题本独立页 | ✅ v2.7（待部署） |
| 专项练习（随机抽题）与套卷（固定顺序、考试模式）分流 | ⏳ v2.7 起规划（类型已预留） |

> ¹ 代码与判分逻辑已就绪并通过单元测试，但**题库尚无 `fill` / `reading` 数据**，实际答题流程待数据补齐后验证。数据格式见 [[2026-09-15-todo-list]] 第五节。

#### 2.2.1 专项练习升级（V3 规划，未开工）

| 能力 | 状态 |
|---|---|
| 165 道 AI 生成选择题导入（`ex-n5-001` 形式） | ✅ v2.7（待部署） |
| 答题卡（未答 / 答对 / 答错三态 + 点击跳题） | ✅ v2.7（待部署） |
| 结果页全题回顾（不只错题） | ✅ v2.7（待部署） |
| 空解析隐藏（`explanation === ''`） | ✅ v2.7（待部署） |
| 错题本独立页（按级别分组 + 单题移除 + 重练全部） | ✅ v2.7（待部署） |
| 题型空状态提示 | ✅ v2.7（待部署） |
| 套卷数据模型预留（`examType` / `paperId` / `Paper`） | ✅ v2.7（仅类型） |
| 套卷考试模式（计时 / 交卷统一判 / 逐题回顾） | ⏳ v2.9 |
| 付费分层与首页入口 | ⏳ v3.0（外部条件满足后） |

> V3 完整切分、验收与风险见 [[2026-12-10-v3.0-todo-list]]。

### 2.3 学习仪表盘 ✅

| 功能 | 状态 |
|------|------|
| 今日概览卡片（待复习/推荐练习/连续天数） | ✅ |
| 快捷入口（背单词/刷题） | ✅ |
| 最近学习动态 | ✅ |
| 今日学习任务卡片（复习+新词进度） | ✅ v2.3 |
| 每日新词硬上限（10个/天，跨天重置） | ✅ v2.3 |
| 任务完成状态展示 | ✅ v2.3 |

### 2.4 教科书单词系统 ✅ v2.3 / v2.6.1 / v2.6.3

| 功能 | 状态 |
|------|------|
| 按「级别 + 单元」两级组织单词 | ✅ v2.6.1 |
| 单元进度显示（已学/总数） | ✅ |
| Dashboard 教科书/JLPT 词库切换 | ✅ |
| Dashboard + 浏览模式 LEVEL 选择（LEVEL 1、LEVEL 2…） | ✅ v2.6.1 |
| 级别进度统计按词库分开（JLPT / 教科书两套） | ✅ v2.6.1 |
| ~~新编日语教程1 第1~4课数据~~ → LEVEL 1 全 16 课（920 词） | ✅ v2.6.1 |
| LEVEL 2~4 入库（907 / 1116 / 1404 词，教科书合计 4,347 词） | ✅ v2.6.3 |
| 教科书词条按「级别 / 单元」懒加载 | ✅ v2.6.3 |

> **文件组织**：`content/japanese/textbook/level-N/unit-NN.json`，按级别分目录，加第二本书时平级放 `level-2/` 即可，界面上的 LEVEL 按钮自动生成。
> **加一本新教材**：把词表放进 `docs/vocabulary_files/LEVEL N/`，跑 `python codes/import_textbook_excel.py N` 一条命令导入（现有 LEVEL 1~4）。前端 LEVEL 按钮、进度分组、单元列表全自动生成，**不用改代码**。格式与坑见 [DATA_TEMPLATE.md](codes/web/src/content/japanese/DATA_TEMPLATE.md) 1.5 与 AGENTS.md 3.4。
> **单词 ID**：`tb{级别}-{课}-{序号}`，如 `tb1-01-001`。
> ⚠️ **单元标题没有数据源**：早先代码里硬编码过 16 条课次标题，核对后发现只有前 6 课与本课生词吻合、第 7~16 课零重合，判定为凭空生成，**已删除**。需要标题只能从书上抄。

### 2.5 用户系统 ✅ v2.3

| 功能 | 状态 |
|------|------|
| 注册/登录/登出 | ✅ |
| JWT 认证 | ✅ |
| SQLite 数据持久化 | ✅ |
| 双模式：API 模式 + localStorage 兜底 | ✅ |
| Express 后端 (port 3001) | ✅ |
| 微信登录（`uni.login` → code → openid → JWT） | ✅ v2.5 |

### 2.6 学习统计图表 ✅ v2.3

| 功能 | 状态 |
|------|------|
| 学习热力图（近 12 周） | ✅ |
| 级别掌握堆叠柱状图 | ✅ |
| 学习状态环图 | ✅ |
| 练习正确率趋势折线 | ✅ |

### 2.7 欢迎页 ✅ v2.3

| 功能 | 状态 |
|------|------|
| 简洁着陆页 + 模块入口 | ✅ |
| 顶部导航栏（sticky，始终可见） | ✅ |

### 2.8 微信小程序 ✅ v2.5

| 功能 | 状态 |
|------|------|
| uni-app 项目（Vue 3 + TS + Vite） | ✅ v2.4 |
| 首页概览（4 项统计卡片） | ✅ v2.5 |
| 单词页（词库/单元选择、复习翻卡、浏览筛选搜索、统计） | ✅ v2.5 |
| 练习页（抽题答题、错题本重练、结果页错题回顾） | ✅ v2.5 |
| 登录/注册/微信登录 + 用户信息持久化 | ✅ v2.5 |
| 统计图表（原生 view 热力图/正确率趋势/状态占比） | ✅ v2.5 |
| 本期暂停迭代（Web 端先上线给学生试用，反馈后再跟进） | ⏸ v2.6 |

### 2.9 备案合规与页脚 ✅ v2.6

| 功能 | 状态 |
|------|------|
| 公安备案号（沪公网安备31011302009700号）加入 footer | ✅ v2.6 |
| 公安备案图标（`public/beian.png`，「图标 + 文案」链接） | ✅ v2.6 |
| 工信部 ICP 号（沪ICP备2026043380号-1）保留并列 | ✅ v2.6 |
| 隐私政策页 `/privacy`（公开，无需登录） | ✅ v2.6 ¹ |
| 联系我们页 `/contact`（公开，`palmsugar0729@foxmail.com`） | ✅ v2.6 |
| 页脚访问量统计（busuanzi 布丁统计） | ✅ v2.6 |
| 页脚三栏布局：左 政策链接 / 中 备案号 / 右 访问统计 | ✅ v2.6 |
| 页脚配色：半透明深色底 + 奶白字（对比度 6.66~7.06:1） | ✅ v2.6 |

> ¹ 隐私政策按本站**实际收集的数据**起草（用户名、密码哈希、微信 openid、学习进度、错题记录、busuanzi 统计、localStorage）；运营者说明写为「由个人开发者运营」并附 ICP 备案号（个人备案主体为真名，不以页面直陈，备案号即官方可查主体的标识）。

### 2.10 用户中心 ✅ v2.6

| 功能 | 状态 |
|------|------|
| 账号信息展示（用户名 / 用户 ID） | ✅ v2.6 |
| 修改用户名（改后重新签发 JWT） | ✅ v2.6 |
| 修改密码（校验旧密码 + 新强度规则） | ✅ v2.6 |
| 微信登录用户（无密码）明确提示不支持改密码 | ✅ v2.6 |
| 退出登录入口 | ✅ v2.6 |
| 密码可见性切换（小眼睛，覆盖全部密码框） | ✅ v2.6.4 |
| 注销账户（独立页面 `/user/delete`，真删） | ✅ v2.6.4 |
| 改名频率限制（滚动 30 天最多 3 次） | ✅ v2.6.4 |
| 学习统计查看 | ⏸ 后期 |
| ~~占位页「即将上线」（v2.6 起替换为真实功能）~~ | ✅ v2.3 |

### 2.11 账号校验规则 ✅ v2.6

后端 `server/src/validation.ts` 为**唯一定义处**，前端 `codes/web/src/utils/validation.ts` 镜像同一份规则与文案。

| 规则 | 旧 | v2.6 起 |
|------|-----|---------|
| 用户名长度 | 2~30 | **5~32** |
| 用户名字符集 | 不限制 | **汉字/假名/字母/数字/`_`/`-`**，禁空格与标点 |
| 密码长度 | ≥4 | **≥8** |
| 密码复杂度 | 无 | **数字/小写/大写/特殊字符 四类中至少三类** |
| 违禁词汇过滤 | 无 | ⚠️ **本期不做**，仅预留 `contentFilter` 调用点 |
| 改名频率 | 无限制 | **滚动 30 天内最多 3 次**（v2.6.4，见 2.13） |

> ⚠️ 存量用户不回溯校验，规则仅在**注册**与**改密码/改名**时生效。后端规则改严后小程序注册会同步变严（同一接口）。

### 2.12 首页入口 ✅ v2.6

| 功能 | 状态 |
|------|------|
| 三入口卡片：日语学习（→`/word`）/ 刷题（→`/exercise`）/ 未来开放（禁用） | ✅ v2.6 |
| ~~两入口卡片（日语学习 + 未来开放）~~ | ✅ v2.3 |

### 2.13 账号安全与注销 ✅ v2.6.4

**密码可见性**：`codes/web/src/components/PasswordInput.vue`，覆盖全部 6 个密码框（登录 1 / 注册 2 / 用户中心 3），注销页复用。图标沿用项目 emoji 约定（`👁` 隐藏 / `🙈` 显示）。

**注销账户**：独立页面 `/user/delete`（`requiresAuth`），入口在用户中心底部「危险操作」卡片。

| 项目 | 行为 |
|------|------|
| 身份确认 | 输入当前密码（微信账号不支持自助注销，提示联系邮箱） |
| 删除范围 | `users` 行 + 4 张子表 + `username_changes`，**真删、不可恢复** |
| 删除方式 | 事务内**显式逐表 DELETE**（不依赖线上库的 `ON DELETE CASCADE`，见下方说明） |
| 警告内容 | 逐条列出会删除的数据、用户名会被立即释放可能被抢注、本机缓存随各设备下次访问时清除 |
| 收尾 | 清 token → 清本地进度镜像 → 复位初始化标志 → 回首页 |

⚠️ **删除不押在 CASCADE 上**：`CREATE TABLE IF NOT EXISTS` 对已存在的表是 no-op，线上库是历史产物，若某张表当年没有外键，单条 `DELETE FROM users` 会**静默留下孤儿行**。已约定**新增子表必须带 `ON DELETE CASCADE`**（写在 `db.ts` schema 块注释里）。

⚠️ **`authMiddleware` 会检查用户是否还在**（查不到返回 **410 Gone**，区别于 401「token 无效/过期」）。否则注销后旧 JWT 在 7 天内仍是「有效会话」：读接口返回 200 + 空数据，写接口因外键失败变 500。

**改名频率限制**：滚动 **30 天**内最多 **3** 次。

| 项目 | 行为 |
|------|------|
| 记账 | 新增 `username_changes` 表（`user_id` / `old_username` / `new_username` / `changed_at`） |
| 检查顺序 | 格式 400 → 违禁词 400 → 占用 409 → **同名早返回** → 配额 429 → 写 |
| 同名改名 | **不消耗配额**（保留既有「同名也重签 token」的续期行为） |
| 被拒响应 | `429` + `{ code: 'USERNAME_CHANGE_LIMIT', nextAvailableAt }`，日期是 **ISO UTC**，中文日期由前端本地化 |
| 剩余次数 | **不常显**，只在被拒时告知（故没有 `GET /username-quota`） |
| 剪枝 | 每次成功改名删掉窗口外的行，每用户恒定 ≤ 3~4 行，旧名留存 ≤ 30 天 |

⚠️ 配额常量**只在 `server/src/validation.ts` 一处**，不镜像到前端 —— 配额是每次改名都会变的服务端状态，前端硬编码 3 会静默漂移。

**合规**：`/privacy` 的注销条款已同步（原文写的是「请通过邮箱提出申请」，有自助入口后必须改），并补充「本机缓存于各设备下次访问时清除」的如实表述。

---

## 3. 技术规格

### 3.1 技术栈

| 层面 | 技术 |
|------|------|
| 框架 | Vue 3（Composition API + `<script setup>`） |
| 语言 | TypeScript（严格模式） |
| 构建 | Vite |
| 路由 | Vue Router 4 |
| 样式 | SCSS（玻璃拟态风格） |
| 存储 | SQLite（后端）/ localStorage（兜底）双模式，经 `storage.ts` 与 `api/client.ts` 封装 |
| 后端 | Express + better-sqlite3 + JWT |
| 算法 | SM-2 间隔重复 + Fisher-Yates 洗牌 |
| 统计 | ECharts（Web）/ 原生 view（小程序）；访问量 busuanzi |

### 3.2 数据结构

#### 单词（Word）
```typescript
interface Word {
  id: string           // "n5-001"
  word: string         // 日语单词
  reading: string      // 读音（假名）
  meaning: string      // 中文意思
  type: string         // 词性
  accent: string       // 声调
  level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1'
  example: string      // 例句（日文）
  exampleTranslation: string // 例句翻译
  // ↓ 教科书单词专有（source === 'textbook' 时才有）
  textbook?: string    // 教材名，展示用，如 "LEVEL 1"
  textbookLevel?: number // 教材级别，1 = LEVEL 1，筛选用
  unit?: number        // 单元/课次
}
```

#### 学习进度（WordProgress）
```typescript
interface WordProgress {
  wordId: string
  ef: number           // 简易度系数，初始 2.5
  repetitions: number  // 连续成功次数
  interval: number     // 间隔天数
  nextReview: string   // ISO 日期
  lastReviewed: string
  totalReviews: number
}
```

#### 练习题（Exercise）
```typescript
/** v2.6 起：choice/translation 为选项作答，fill/reading 为输入框作答 */
type ExerciseType = 'choice' | 'translation' | 'fill' | 'reading'
/** V3 规划：JLPT / EJU 两套考试体系 */
type ExamType = 'jlpt' | 'eju'

interface Exercise {
  id: string
  type: ExerciseType
  level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1'
  question: string
  options?: string[]      // 选项作答题型使用
  answer: number | string[]  // 选项题为索引，输入题为可接受答案数组
  explanation: string
  // ↓ V3 规划，v2.7 起写入；现有题目可省略
  examType?: ExamType     // 默认 'jlpt'
  paperId?: string        // 所属套卷；专项练习为空
  category?: string       // 题型细分，如 漢字読み / 文脈規定 / 読解
}
```

> **输入题判分**：用户输入与 `answer[]` 逐项归一化后比对，归一化含全角→半角、去空白、片假名→平假名、字母小写化；与任一项相等即判对。
> 「未来开放」是禁用的 UI 占位，**不是** `ExerciseType` 的成员。

#### 套卷（Paper，V3 规划，未实现）
```typescript
interface Paper {
  id: string              // 如 "jlpt-n2-2023-07-lang"
  examType: ExamType
  title: string           // 展示名，如 "N2 2023年7月 言語知識・読解"
  level?: JLPTLevel       // JLPT 用；EJU 为空
  year?: number
  section?: string        // 言語知識 / 読解 / 聴解 …
  questionIds: string[]   // 固定顺序，不可随机
  access: 'free' | 'paid' // 免费样卷 / 付费套卷
}
```

> ⚠️ **付费题不得进前端 bundle**：免费专项题可继续静态打包；套卷/付费题必须走后端 API + 权益校验，否则 DevTools 即可导出整套题。
> ⚠️ **EJU 没有 N 级**：不要往 `level` 里硬塞，等 EJU 数据到位再决定 `level` 是否改为可选。

### 3.3 SM-2 算法

```
if quality < 3:
  repetitions = 0, interval = 1
else:
  repetitions += 1
  if repetitions == 1: interval = 1
  if repetitions == 2: interval = 6
  else: interval = round(interval * ef)

ef = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
ef = max(ef, 1.3)
```

反馈质量映射：认识=5, 模糊=3, 不认识=0。每日新词上限：10。

### 3.4 目录结构

```
JapaneseLearning/
├── docs/                  # 产品文档（PRD、开发日志、迭代清单、部署指南）
├── assets/                # 设计素材 & 截图（design / bug / reference）
├── notes/                 # 开发笔记 & 踩坑记录
├── memory/                # AI 会话记忆（决策、合规缺口）
├── codes/
│   ├── web/               # Web SPA（Vue 3 + Vite，本版本主线）
│   │   ├── public/        # 静态资源直出（icon.png、beian.png）
│   │   ├── dist/          # 构建产物（部署到 nginx 的 web root）
│   │   └── src/
│   │       ├── types/     # TypeScript 类型定义（japanese.ts）
│   │       ├── utils/     # storage、洗牌、校验规则、输入题判分
│   │       ├── api/       # 后端 HTTP 客户端 + 数据加载
│   │       ├── composables/ # useSRS、useExerciseProgress
│   │       ├── views/     # Welcome、Vocabulary、Exercise、UserCenter、
│   │       │              #   Login、Register、Privacy、Contact
│   │       ├── components/ # 可复用组件
│   │       ├── content/   # 静态数据（单词 JSON、练习 JSON）
│   │       ├── styles/    # 全局样式（theme.scss 定义主题色）
│   │       └── router/    # 路由配置
│   └── miniprogram/       # uni-app 微信小程序（v2.6 暂缓）
├── server/                # Express + SQLite 后端（PM2 守护，端口 3001）
│   └── src/
│       ├── index.ts       # 入口
│       ├── db.ts          # 数据库与迁移
│       ├── auth.ts        # JWT 签发与鉴权中间件
│       ├── validation.ts  # 用户名/密码校验规则（唯一定义处）
│       ├── contentFilter.ts # 违禁词过滤（当前为空实现）
│       └── routes/        # auth.ts（注册/登录/改名/改密码）、progress.ts
├── nginx-jplearning.conf  # nginx 站点配置（服务器上的副本）
├── AGENTS.md              # AI 开发指南
├── MEMORY.md              # 记忆索引
└── README.md
```

> 部署形态：`codes/web/dist` 由 nginx 静态托管，`/api` 反代到 PM2 守护的 `japanese-api`（127.0.0.1:3001）。

---

## 4. 数据

### 4.1 词库

| 级别 | 单词数 | 文件 |
|------|--------|------|
| N5 | 601 | `codes/src/content/japanese/words/N5.json` |
| N4 | 1,229 | `codes/src/content/japanese/words/N4.json` |
| N3 | 1,026 | `codes/src/content/japanese/words/N3.json` |
| N2 | 4,386 | `codes/src/content/japanese/words/N2.json` |
| N1 | 9,185 | `codes/src/content/japanese/words/N1.json` |
| **合计** | **16,427** | |

#### 教科书词库

| 级别 | 课数 | 单词数 | 文件 |
|------|------|--------|------|
| LEVEL 1 | 16 | 920 | `codes/web/src/content/japanese/textbook/level-1/unit-01~16.json` |
| **合计** | | **920** | |

> 数据来源为人工整理的 Excel 词表（列：日语 / 读音 / 声调 / 词性 / 中文意思），**无例句数据**（`example` 与 `exampleTranslation` 均为空字符串）。
> ⚠️ 词性的外层方括号已剥掉（`[名]` → `名`），与 JLPT 词库写法保持一致。
> ⚠️ 有 32 条寒暄语（こんにちは 等）在来源表中没有词性，留空；界面按空值不渲染标签。

### 4.2 练习题

当前题库共 **175 道**：

- demo 10 道：`codes/web/src/content/japanese/exercise/exercises.json`
- AI 生成 165 道：`choice-n{5,4,3,2}.json`（v2.7 导入，2026-12-10）

> 📦 **2026-12-10 更新**：165 道 **AI 生成**的词汇语法选择题已由 `codes/import_exercise_md.py` 从 `docs/刷题资料库/` 导入，ID 为 `ex-n5-001` 形式。原定「等 JLPT 词表 Excel 定稿后再导」已解除：题库与词表互不影响。

| 题型 | N5 | N4 | N3 | N2 | 合计 |
|------|----|----|----|----|------|
| `choice` 语法选择 | 35 | 17 | 60 | 60 | **172** |
| `translation` 翻译 | 3 | 0 | 0 | 0 | **3** |
| `fill` 语法词填空 | 0 | 0 | 0 | 0 | **0**（v2.8） |
| `reading` 读音练习 | 0 | 0 | 0 | 0 | **0**（100 条中 91 条缺读音，v2.8） |

> `choice` 的 N5 / N4 数字含 demo（N5 5 + 30、N4 2 + 15）；N1 暂无题目。

⚠️ **解析缺口**：165 道新题**没有解析**，而 `Exercise.explanation` 是必填字段。导入时留空，UI 在 `explanation === ''` 时隐藏「解析：」行（v2.7 已实现）。

✅ **空状态（v2.7 已实现）**：选中无数据的级别 / 题型时，设置页显示「该级别 / 题型暂无题目」，开始按钮禁用，不再静默。

> 题库后续将持续补充。格式见 [[2026-09-15-todo-list]] 第五节；Markdown 批量导入用 `python codes/import_exercise_md.py`。

---

## 5. 待完成（后续迭代）

> V3 大版本的完整任务、验收与风险见 [[2026-12-10-v3.0-todo-list]]。本节只保留产品侧状态，不再重复细节。

### 5.1 V3 规划（2026-12-10，v2.7 已实现）

| 小版本 | 内容 | 状态 | 依赖 |
|---|---|---|---|
| **v2.7** | 免费专项练习：165 题导入、答题卡、全题回顾、空解析隐藏、错题本最小版、题型空状态、类型预留 | ✅ 已实现（待部署） | 无 |
| **v2.8** | 题库与内容收口：JLPT 词表导入、`fill` / `reading` 数据、违禁词过滤、v2.6.1 验收 | 计划 | 你提供 Excel / 题库数据 |
| **v2.9** | 套卷地基：`Paper` 模型、考试模式、服务端下发、权益表骨架、功能开关 | 计划 | v2.7 验收通过 |
| **v3.0** | 付费上线：经营资质、内容授权、支付、JLPT 首批 2~3 套、EJU | 外部条件 | 资质 / 支付 / 授权 |

**产品边界**：

- 免费 = 专项练习（级别/题型/题数，随机抽题）；
- 付费 = JLPT / EJU 套卷（固定顺序、计时、交卷统一判）；
- 资质到位前，公开页不出现付费 / VIP 入口与宣传。

### 5.2 暂缓 / 长期

- [ ] 语音播放（TTS）—— 暂缓：全项目零音频代码，微信内置浏览器对 `speechSynthesis` 支持不稳，先补数据、打磨细节、看上线效果后再议
- [ ] ⏸ **小程序上线（暂缓）**：Web 端先落地并给学生试用、收集反馈后再跟进，含切正式域名 + 合法域名配置 + 提审发布；同时处理 `wx-login` 撞名 bug、小程序登录后 init 反向 bug、微信账号自助注销
- [ ] 用户内容审核机制（违禁词过滤，v2.8 排期）
- [ ] 异地备份（同盘备份不防磁盘损坏，独立于 V3，建议尽快）
- [ ] 跨设备同步优化
- [ ] 移动端交互优化
- [ ] 用户中心学习统计查看
- [ ] 服务器旧备份清理（`dist.bak-*` / `*.bak-*`）
- [ ] 改名最小间隔（等实际反馈，见 [[2026-09-25-todo-list]] 6.3）

### 5.3 已接受 / 不补

- 其他设备的进度镜像清不掉（靠 410 让各设备下次访问时清）
- 删号重建可重置改名配额（代价是丢光全部进度，实务上不成立）
- 教科书单元标题无数据源（不补，见 AGENTS 3.4）
- 数据库备份 crontab 已挂（2026-09-19）

---

## 6. 版本历史

| 版本 | 日期 | 变更 |
|------|------|------|
| v2.0 | 2026-06-05 | 初始设计：SRS 单词卡 + 练习题库 + 仪表盘 |
| v2.1 | 2026-06-21 | 级别筛选复习、Fisher-Yates 随机打乱、全级别词库补充 |
| v2.2 | 2026-06-21 | 独立应用重构：移除旧博客文章系统、存储前缀更新、文档重写 |
| v2.3 | 2026-06-21 | 用户系统+SQLite后端、学习统计图表、教科书单词系统、欢迎页+导航栏、每日新词上限、今日任务卡片 |
| v2.4 | 2026-08-10 | uni-app 微信小程序项目初始化、目录重构 web/miniprogram 分离、核心模块双端迁移、微信登录方案、服务器部署指南 |
| v2.5 | 2026-08-16 | 小程序页面功能完善（词库选择/复习/浏览/统计+图表）、微信登录接口、用户信息持久化 |
| v2.5.1 | 2026-09-05 | 上线后稳定性修复：背单词页无限重渲染崩溃、nginx gzip 压缩（首屏提速）、logo 回首页 |
| v2.6 | 2026-09-15 | ✅ 已上线：备案合规页脚、首页三入口、刷题新增 2 题型、用户中心、注册校验强化；小程序暂缓 |
| v2.6.1 | 2026-09-19 | 教科书词库换代：LEVEL 1 全 16 课（920 词）、按级别分目录、前端 LEVEL 选择、进度统计拆成 JLPT/教科书两套、清旧进度迁移 |
| v2.6.2 | 2026-09-19 | 匿名用户进度丢失修复、`/user` 补鉴权、数据库备份脚本 + 每日 cron |
| v2.6.3 | 2026-09-23 | 词库按级别懒加载（首屏 800KB → 清单 1.7KB）、SRS 双写缺陷修复（登录+断网不再洗掉服务端进度）、教科书 LEVEL 2~4 入库 |
| v2.6.4 | 2026-09-25 | 密码可见性小眼睛、未登录不显示用户中心、注册页说明移到输入框下方、注销账户（真删、独立页面）、改名限频（滚动 30 天 3 次）、`authMiddleware` 补用户存在性检查（410） |
| v2.7 | 2026-12-10 | 免费专项练习：165 道 AI 生成选择题导入（`ex-n5-001` 形式）、答题卡、结果页全题回顾、空解析隐藏、错题本独立页（级别分组 + 单题移除 + 重练全部）、题型空状态、`examType` / `paperId` / `Paper` 类型预留。✅ 已实现，待部署 |
| v3.0（规划中） | 2026-12-10 | 刷题体系大版本：v2.7 免费专项练习（165 题导入 / 答题卡 / 全题回顾 / 错题本最小版）→ v2.8 题库与内容收口 → v2.9 套卷地基 → v3.0 付费上线；付费暂不上线。计划见 [[2026-12-10-v3.0-todo-list]] |

### v2.6.4 变更（2026-09-25）

**一、密码可见性切换**

抽成 `components/PasswordInput.vue`，覆盖全部 6 个密码框，顺带把 3 份重复的 `.form-group input` 样式收敛成 1 份。

⚠️ 两处必须写对：子组件内的 `<input>` **拿不到父组件的 scoped 样式**（Vue scoped CSS 只作用到子组件根元素），组件必须自带 input 样式；眼睛按钮**不能用 `transform` 居中** —— `global.scss` 有一条全局 `button:active { transform: scale(0.8) }`，用 `translateY(-50%)` 会在按下瞬间跳位，改用 `top/bottom + margin:auto`。

**二、未登录不显示「用户中心」**

`App.vue` 里那个链接在已登录/未登录两个分支各写了一遍，删掉未登录分支的。`/user` 的 `requiresAuth` 不变。

**三、注册页说明文字移到输入框下方**

`placeholder` 换成短文案，说明改用 `.hint` 小字放框下方（与 `UserCenter.vue` 已有做法统一）。原先说明写在 placeholder 里会被输入框截断，灰字还容易被当成已填好的值。

**四、注销账户（真删）** 与 **五、改名限频** —— 见 2.13 与 [[2026-09-25-todo-list]]。

**六、顺带加固**

- `authMiddleware` 补用户存在性检查（410），消掉「幽灵会话」与一条新增的 500 路径
- `api/client.ts` 失败时**保留完整响应体与状态码**（`e.status` / `e.body`），并在 401/410 时清本地凭证；向后兼容（现有调用点全是 `e.message`）
- `server/src/index.ts` 末尾补 JSON 错误中间件 —— Express 默认处理器在 `NODE_ENV !== 'production'` 时会把 `err.stack`（含 SQL 与绝对路径）写进响应体

**七、隐私政策同步**：注销条款改写 + 补本机缓存说明 + 更新日期。

**验证**：后端 23 + 5 项、前端真 Chrome 44 项全通过（含注销后逐表查行数、旧 token 410、注册新号验证无残留进度）。详见 [[2026-09-25-todo-list]] 第六节。

### v2.6.3 变更（2026-09-23，已部署）

**一、词库按级别懒加载**

- 首屏不再下载整个词库。改前 Vocabulary chunk 是 **800 KB（gzip）/ 4.26 MB 原始**，词条全内联；改后首屏只加载一份 **1.7 KB 的构建期清单**（`vocabulary-index.json`），进哪级才拉哪级
- 清单由 `codes/web/scripts/gen-vocab-index.mjs` 在 `npm run dev` / `build` 前生成，`.gitignore` 掉不进仓库（杜绝与实际词库漂移）
- 清单只存**条数**而非 ID 列表（20,774 个 ID → 1.7 KB），前提是两套词库 ID 连续无缺号；⚠️ 但**补零宽度必须一并存**（N4 有 1229 条却是 3 位宽、N2 有 4386 条反而是 4 位，是每个文件的历史遗留），只存条数会静默生成错 ID、把所有人的进度错位。脚本内有逐条断言兜底
- 仪表盘/统计改用**清单 + ID** 计算（`getJlptIds` / `getTextbookIds` / `getStatusCounts` / `getStatsFromIds`），一个词条都不加载；要渲染词条的地方（复习卡片、浏览列表）才 `loadJlptLevel` / `loadTextbookUnit` / `loadTextbookLevel`

**二、修复：已登录用户断网一次会被洗掉全部进度**

- 根因：`saveAll()` 是**二选一**（有 token 只写服务端、无 token 才写 localStorage），于是登录用户的本地镜像自登录后冻结。`initSRS` 拉服务端失败时退回那份过期快照，`progressMap` 变成近乎空；复习一个词触发 `saveAll()`，而 `PUT /api/progress/srs` 是**全量替换**语义 —— 几百条进度被 1 条覆盖。手机过个隧道就够触发
- 改为 localStorage **无条件双写**（本地镜像）+ `_serverLoaded` 闸门（未成功读到服务端时**禁止全量推送**）+ 加载成功时按 `lastReviewed` **合并**（断网期间学的不会被服务端旧数据盖掉）
- `resetAllProgress()` 改为无条件清本地，否则会被上面的合并逻辑整个复活
- ⚠️ 读到服务端后要**立即刷新本地镜像**（不能只在「有本机独有条目」时才写）—— 那条路径是登录后的常态，不写的话镜像一直是旧的，下次断网退回 local 时用户看到的是一份过期进度，**看着就像「进度没了」**
- `useExerciseProgress` 同一套写法，一并修复（但**不做合并**：错题本是集合、「答对即移出」，取并集会把已答对的题复活成错题）

**三、教科书 LEVEL 2~4 入库**

- LEVEL 2（907 词）/ LEVEL 3（1116 词）/ LEVEL 4（1404 词），加上 LEVEL 1 共 **4,347 词**；前端**零代码改动**（LEVEL 按钮、进度分组、单元列表全由数据推出）
- ID 与 `tb1-*` 不撞，**不需要 meta 表迁移**，已有进度不会错位

**四、提交与线上验证（2026-09-23）**

- 四个提交：`502a49a` 词表 OCR 流水线移出仓库 / `532de40` 教科书 LEVEL 2~4 入库 / `742b722` 本版本代码（懒加载 + SRS 修复）/ `76c67b8` 文档与记忆同步
- 部署方式：本次**只动前端**（`server/*.ts` 无变更 → 不重启 PM2、无数据库迁移），本地构建后 `scp` 上传、服务器上备份旧目录再解包。旧 dist 备份留在 `dist.bak-20260923-121040`
- 线上实测（真 Chrome，不是看本地）：入口 chunk 与本地 `dist` 逐字节一致；旧 3.4 MB 的 `Vocabulary-*.js` 已 404；进仪表盘**级别 chunk 加载数 = 0**；点「开始复习」只拉 LEVEL 1 第 1 课那一份，**没把 N1~N5 一起拖下来**；单元条数与清单逐个一致；服务端 **0 次写入**（假 token 读不到服务端 → `_serverLoaded` 闸门生效）；`/privacy`、`/contact` 仍为 200 公开页
- ⚠️ 线上**没有** `palmsugar` 账号（当时建在本地 dev 库），线上登录会返回「用户名或密码错误」

> 首屏词库包体：**588 KB gzip → 1.7 KB**。进入某级才下那一级（N5 116 KB / N4 178 KB / N3 150 KB / N2 632 KB / N1 1444 KB）。

### v2.6.2 变更（2026-09-19，已部署）

- **修复：匿名用户进度刷新即丢**。`App.vue` 原本只在有 token 时才初始化，而初始化是唯一从 `localStorage` 读回进度的路径；匿名用户内存里始终为空，下一次保存就把本地进度整个覆盖掉。**错题本与练习历史同样中招**。改为「先用 `localStorage` 垫底 → 登录后以服务端数据覆盖」，初始化函数随之改名 `initSRS` / `initExercise`
- ⚠️ 登录/注册成功后**不再**调用这两个初始化 —— 新账号服务端为空，调用会把匿名试用的进度覆盖掉
- 退出登录后重新读回本机数据，避免内存清空后被误覆盖
- **修复：`/user` 漏了 `requiresAuth`**，未登录可直接进入用户中心
- **新增：数据库备份**（此前线上零备份，且数据压在 WAL 里）。`server/scripts/backup-db.mjs` + cron 每天 03:17，产出留在 `/opt/japanese-learning/backups/` 14 份，含 `integrity_check` 校验与轮转

> 首页 `/` 保持公开（有意为之——匿名可看欢迎页与入口卡片），`/privacy`、`/contact` 因备案要求必须公开。

### v2.6.1 变更（2026-09-19，已部署，待验收）

- 教科书词库由「4 课 / 175 词」换成「LEVEL 1 · 16 课 / 920 词」，文件改为 `textbook/level-N/unit-NN.json` 分级别目录
- `Word` 新增 `textbookLevel` 字段；加载层新增 `getTextbookLevels()` / `getTextbookLevelName()`，`getTextbookWords(level)` / `getTextbookUnits(level)` / `getWordsByUnit(level, unit)` 改签名
- Dashboard 与浏览模式新增 **LEVEL 选择**
- 级别进度统计**拆成两套**（JLPT 的 N5~N1 与教科书的 LEVEL）——原先教科书词 `level` 全是 `N5`，920 词混进 N5 会让进度条从 `12/601` 失真成 `12/1521`
- 删除代码里硬编码的 16 条单元标题（核对后判定为凭空生成，见 2.4 节）
- 服务端一次性迁移清掉旧 `tb1-*` SRS 进度（ID 复用但内容不同）
- 空词性/空声调不再渲染空标签
- 顺带修复：浏览模式切到 JLPT 词库时，隐藏的单元筛选仍在生效导致空列表

### v2.6 变更（已上线 2026-09-15）
- 公安备案号 + 公安备案图标 + 隐私政策 + 联系我们 + 访问统计（busuanzi）进 footer
- footer 改为三栏（左政策链接 / 中备案号 / 右统计），配色改为半透明深色底 + 奶白字（对比度 1.46:1 → 6.66~7.06:1）
- 首页入口由 2 张卡改为 3 张（日语学习 / 刷题 / 未来开放）
- 题型扩展 `fill`（语法词填空，输入作答）、`reading`（读音练习，输入作答）、未来开放占位；判分做归一化（全角→半角、片假名→平假名、去空白、小写、多答案匹配）
- 用户中心从占位页改为真实功能：修改用户名（重签 JWT）、修改密码、退出登录
- 注册校验强化：用户名 5~32 + 字符集白名单；密码 ≥8 且四类含三类；规则集中定义于 `server/src/validation.ts`
- 顺带修复两个既有缺陷：导航栏用户名刷新即消失（用户信息未持久化）、`App.vue` 用户状态非响应式
- ⚠️ 违禁词过滤本期不做，仅预留 `contentFilter` 调用点（已知合规缺口）
- 本期仅 Web 端，小程序暂缓至试用反馈后
- ⏳ 遗留：`fill` / `reading` 题库数据未整理（隐私政策运营者说明已于 2026-09-16 补齐）

### v2.3 详细变更
- 用户注册/登录/登出，JWT 认证
- Express + SQLite 后端，双模式存储（API / localStorage 兜底）
- ECharts 学习统计图表（热力图、柱状图、环图、折线图）
- 教科书单词系统：按单元组织，支持进度追踪
- 新编日语教程1 第1~4课数据导入
- 简洁欢迎页 + sticky 顶部导航栏
- 每日新词硬上限 10 个，今日任务卡片 + 完成状态
- 教科书词库默认优先，浏览模式支持来源/单元筛选
- PRD 重写为独立应用
- 项目从 palmsugar-lab 子模块拆分为独立应用
- 移除文章阅读系统（`JPAritcleCard`、`JapaneseDetail`、`api/japanese.ts`）
- 存储前缀 `palmsugar-lab:` → `japanese-learning:`
- 移除旧 `exercise_demo.json`（已被 `exercises.json` 取代）
- 移除 `marked` 依赖
- 清理路由，移除文章详情页路由

---

## 7. 附录

### 7.1 参考资料
- [SM-2 算法原文](https://www.supermemo.com/en/archives1990-2015/english/ol/sm2)
- [Anki 文档](https://docs.ankiweb.net/)
- [uni-app 文档](https://uniapp.dcloud.net.cn/)

### 7.2 术语表

| 术语 | 说明 |
|------|------|
| SRS | Spaced Repetition System，间隔重复系统 |
| SM-2 | SuperMemo-2，一种间隔重复算法 |
| EF | Easiness Factor，简易度系数 |
| JLPT | Japanese Language Proficiency Test，日本语能力测试 |
| N5~N1 | JLPT 级别，N5 最低，N1 最高 |
