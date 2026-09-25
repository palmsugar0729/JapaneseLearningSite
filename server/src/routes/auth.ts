import { Router, type Request, type Response } from 'express'
import bcrypt from 'bcryptjs'
import db from '../db.js'
import { signToken, authMiddleware, type TokenPayload } from '../auth.js'
import {
  validateUsername,
  validatePassword,
  USERNAME_CHANGE_LIMIT,
  USERNAME_CHANGE_WINDOW_DAYS,
} from '../validation.js'
import { contentFilter } from '../contentFilter.js'

// 微信小程序登录配置（通过服务器环境变量注入，不进代码库）
const WX_APPID = process.env.WX_APPID || ''
const WX_SECRET = process.env.WX_SECRET || ''

interface WxSessionResp {
  openid?: string
  session_key?: string
  errcode?: number
  errmsg?: string
}

const router = Router()

router.post('/register', (req: Request, res: Response) => {
  try {
    const { username, password } = req.body

    if (!username || !password) {
      res.status(400).json({ error: '用户名和密码不能为空' })
      return
    }

    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: '参数格式错误' })
      return
    }

    const usernameError = validateUsername(username)
    if (usernameError) {
      res.status(400).json({ error: usernameError })
      return
    }

    // 违禁词检查（当前 contentFilter 是空实现，见 contentFilter.ts）
    if (!contentFilter(username)) {
      res.status(400).json({ error: '用户名包含违规内容' })
      return
    }

    const passwordError = validatePassword(password)
    if (passwordError) {
      res.status(400).json({ error: passwordError })
      return
    }

    // 检查用户名是否已存在
    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username)
    if (existing) {
      res.status(409).json({ error: '用户名已存在' })
      return
    }

    const passwordHash = bcrypt.hashSync(password, 10)
    const result = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(username, passwordHash)

    const token = signToken({ userId: Number(result.lastInsertRowid), username })

    res.status(201).json({
      token,
      user: { id: Number(result.lastInsertRowid), username },
    })
  } catch (err) {
    console.error('[register]', err)
    res.status(500).json({ error: '服务器内部错误' })
  }
})

router.post('/login', (req: Request, res: Response) => {
  try {
    const { username, password } = req.body

    if (!username || !password) {
      res.status(400).json({ error: '用户名和密码不能为空' })
      return
    }

    const user = db.prepare('SELECT id, username, password_hash FROM users WHERE username = ?').get(username) as
      | { id: number; username: string; password_hash: string }
      | undefined

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      res.status(401).json({ error: '用户名或密码错误' })
      return
    }

    const token = signToken({ userId: user.id, username: user.username })

    res.json({
      token,
      user: { id: user.id, username: user.username },
    })
  } catch (err) {
    console.error('[login]', err)
    res.status(500).json({ error: '服务器内部错误' })
  }
})

// ========== 用户中心：修改用户名 / 修改密码 ==========

// 滚动窗口的 SQLite 修饰符，如 '-30 days'。作为绑定参数传入，不拼进 SQL 字符串。
// 比较的两侧都是 SQLite 自己产的 UTC 文本，字典序即时间序。
const WINDOW_AGO = `-${USERNAME_CHANGE_WINDOW_DAYS} days`

/**
 * 配额用尽时，算出「可再改日期」——第 LIMIT 新的那次 + 窗口长度。
 *
 * 不用「窗口内最早一次 + 窗口」（数学上在当前限额下恰好等价），因为那个结论依赖
 * 「限额常量永不变」：若将来把上限从 3 降到 2，窗口内可能残留 3 行，最早一次算出的
 * 日期会偏晚，用户等到那天还是改不了。这里按位置取，与限额解耦。
 *
 * 返回 ISO 8601 UTC 字符串，由前端本地化 —— 服务端拼中文日期会用服务器时区，
 * 中国用户傍晚前后会看到差一天。
 */
function nextUsernameChangeAt(userId: number): string | null {
  const row = db
    .prepare(
      `SELECT strftime('%Y-%m-%dT%H:%M:%SZ', changed_at, ?) AS next_at
         FROM username_changes
        WHERE user_id = ?
        ORDER BY changed_at DESC
        LIMIT 1 OFFSET ?`
    )
    .get(`+${USERNAME_CHANGE_WINDOW_DAYS} days`, userId, USERNAME_CHANGE_LIMIT - 1) as
    | { next_at: string }
    | undefined
  return row?.next_at ?? null
}

/** PUT /username —— 修改用户名，成功后重新签发 token */
router.put('/username', authMiddleware, (req: Request, res: Response) => {
  try {
    const current = (req as any).user as TokenPayload
    const { username } = req.body

    const usernameError = validateUsername(username)
    if (usernameError) {
      res.status(400).json({ error: usernameError })
      return
    }

    if (!contentFilter(username)) {
      res.status(400).json({ error: '用户名包含违规内容' })
      return
    }

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username) as
      | { id: number }
      | undefined

    if (existing && existing.id !== current.userId) {
      res.status(409).json({ error: '用户名已存在' })
      return
    }

    // 改成同名时无需写库，但依然要重签 token（旧 token 可能已过期）。
    // 配额检查放在这个分支**内部**：同名不消耗配额，否则配额用尽的用户
    // 连「重新保存当前用户名」都会失败，破坏既有行为。
    if (!existing) {
      const { n } = db
        .prepare(
          "SELECT COUNT(*) AS n FROM username_changes WHERE user_id = ? AND changed_at > datetime('now', ?)"
        )
        .get(current.userId, WINDOW_AGO) as { n: number }

      if (n >= USERNAME_CHANGE_LIMIT) {
        res.status(429).json({
          error: `用户名 ${USERNAME_CHANGE_WINDOW_DAYS} 天内最多修改 ${USERNAME_CHANGE_LIMIT} 次，暂时无法再次修改`,
          code: 'USERNAME_CHANGE_LIMIT',
          nextAvailableAt: nextUsernameChangeAt(current.userId),
        })
        return
      }

      // 剪枝 + 改名 + 记账必须原子：计数与写入之间若被插入一次改动，配额就会被绕过。
      // better-sqlite3 全同步且本 handler 内无 await，实际不可能交错；包进事务是把它
      // 变成结构性保证（事务回调不允许 async，将来谁加 await 会当场炸）。
      db.transaction(() => {
        // 窗口外的行不再参与计数，也顺便限制旧用户名的留存期
        db.prepare('DELETE FROM username_changes WHERE user_id = ? AND changed_at <= datetime(\'now\', ?)').run(
          current.userId,
          WINDOW_AGO
        )
        db.prepare('UPDATE users SET username = ? WHERE id = ?').run(username, current.userId)
        db.prepare('INSERT INTO username_changes (user_id, old_username, new_username) VALUES (?, ?, ?)').run(
          current.userId,
          current.username,
          username
        )
      })()
    }

    // token 里带着 username，不重签的话前端导航栏会一直显示旧名字
    const token = signToken({ userId: current.userId, username })

    res.json({
      token,
      user: { id: current.userId, username },
    })
  } catch (err) {
    console.error('[update-username]', err)
    res.status(500).json({ error: '服务器内部错误' })
  }
})

/** PUT /password —— 修改密码，需校验原密码与新密码强度 */
router.put('/password', authMiddleware, (req: Request, res: Response) => {
  try {
    const current = (req as any).user as TokenPayload
    const { oldPassword, newPassword } = req.body

    if (typeof oldPassword !== 'string' || typeof newPassword !== 'string') {
      res.status(400).json({ error: '参数格式错误' })
      return
    }

    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(current.userId) as
      | { password_hash: string }
      | undefined

    if (!row) {
      res.status(404).json({ error: '用户不存在' })
      return
    }

    // 微信登录创建的用户没有密码，此时 password_hash 为空字符串
    if (!row.password_hash) {
      res.status(400).json({ error: '当前账号由微信登录创建，暂不支持在此修改密码' })
      return
    }

    if (!bcrypt.compareSync(oldPassword, row.password_hash)) {
      res.status(400).json({ error: '当前密码不正确' })
      return
    }

    const passwordError = validatePassword(newPassword)
    if (passwordError) {
      res.status(400).json({ error: passwordError })
      return
    }

    if (oldPassword === newPassword) {
      res.status(400).json({ error: '新密码不能与当前密码相同' })
      return
    }

    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
      bcrypt.hashSync(newPassword, 10),
      current.userId
    )

    res.json({ ok: true })
  } catch (err) {
    console.error('[update-password]', err)
    res.status(500).json({ error: '服务器内部错误' })
  }
})

// ========== 注销账号（不可逆） ==========

/**
 * POST /delete-account —— 永久删除账号及全部学习数据
 *
 * 用 POST 而非 DELETE：本项目 auth 端点全是动词式 POST/PUT（/wx-login 亦然），
 * 且前端 api 客户端只有 get/put/post，走 POST 不必给它加方法。
 *
 * 删除靠显式逐表 DELETE，不把数据完整性押在线上库的 CASCADE 上 —— 见下方注释。
 */
router.post('/delete-account', authMiddleware, (req: Request, res: Response) => {
  try {
    const current = (req as any).user as TokenPayload
    // ⚠️ 请求不带 body 时 Express 5 的 req.body 是 undefined，直接解构会抛 TypeError 变 500
    const { password } = req.body ?? {}

    const row = db.prepare('SELECT username, password_hash FROM users WHERE id = ?').get(current.userId) as
      | { username: string; password_hash: string }
      | undefined

    if (!row) {
      // 重复提交注销请求：幂等返回，不算错误
      res.status(410).json({ error: '账号不存在' })
      return
    }

    if (!row.password_hash) {
      // 微信登录创建的账号（password_hash 为空串）。不要发明「输入用户名确认」之类的
      // 伪凭据 —— 用户名就在用户中心明文显示、也是 wx-login 的响应字段，提供的是摩擦
      // 而不是认证。口径与 PUT /password 对微信账号的答复保持一致。
      res.status(400).json({ error: '微信账号暂不支持自助注销，请联系邮箱处理' })
      return
    }

    // ⚠️ bcryptjs 的 compareSync 收到非 string 会抛异常，先判类型再调用
    if (typeof password !== 'string' || !password) {
      res.status(400).json({ error: '请输入当前密码' })
      return
    }

    if (!bcrypt.compareSync(password, row.password_hash)) {
      res.status(400).json({ error: '密码不正确' })
      return
    }

    // 显式逐表删除。今天的源码里 4 张子表都带 ON DELETE CASCADE，但
    // `CREATE TABLE IF NOT EXISTS` 对**已存在**的表是彻底 no-op —— 线上库是历史产物，
    // 若某张表当年没有外键，单条 `DELETE FROM users` 会静默留下孤儿行。表名是硬编码
    // 常量、非用户输入，无注入面。CASCADE 留着当第二道保险。
    // 新增子表时记得同步这里的清单。
    const CHILD_TABLES = ['srs_progress', 'srs_stats', 'exercise_wrong', 'exercise_history', 'username_changes']
    const info = db.transaction((uid: number) => {
      for (const table of CHILD_TABLES) {
        db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(uid)
      }
      return db.prepare('DELETE FROM users WHERE id = ?').run(uid)
    })(current.userId)

    // 不可逆操作留痕，线上可在 PM2 日志里查
    console.log(`[delete-account] 已注销 user id=${current.userId} username=${row.username}（子表行数合计 ${info.changes}）`)

    res.json({ ok: true })
  } catch (err) {
    console.error('[delete-account]', err)
    res.status(500).json({ error: '服务器内部错误' })
  }
})

// ========== 微信小程序一键登录 ==========

router.post('/wx-login', async (req: Request, res: Response) => {
  try {
    const { code } = req.body

    if (!code || typeof code !== 'string') {
      res.status(400).json({ error: '缺少登录 code' })
      return
    }

    if (!WX_APPID || !WX_SECRET) {
      res.status(500).json({ error: '服务器未配置微信登录（WX_APPID / WX_SECRET）' })
      return
    }

    // code 换 openid
    const url =
      'https://api.weixin.qq.com/sns/jscode2session' +
      `?appid=${encodeURIComponent(WX_APPID)}` +
      `&secret=${encodeURIComponent(WX_SECRET)}` +
      `&js_code=${encodeURIComponent(code)}` +
      '&grant_type=authorization_code'

    const resp = await fetch(url)
    const data = (await resp.json()) as WxSessionResp

    if (!data.openid) {
      console.error('[wx-login] jscode2session failed:', data)
      res.status(401).json({ error: `微信登录失败：${data.errmsg || '无效 code'}` })
      return
    }

    const openid = data.openid

    // 查已有微信用户
    const existing = db
      .prepare('SELECT id, username, openid FROM users WHERE openid = ?')
      .get(openid) as { id: number; username: string; openid: string } | undefined

    let userId: number
    let username: string

    if (existing) {
      userId = existing.id
      username = existing.username
    } else {
      // 新建用户：自动生成用户名，密码留空（微信用户无密码）
      username = `wx_${openid.slice(-12)}`
      const result = db
        .prepare('INSERT INTO users (username, password_hash, openid) VALUES (?, ?, ?)')
        .run(username, '', openid)
      userId = Number(result.lastInsertRowid)
    }

    const token = signToken({ userId, username })
    res.json({ token, user: { id: userId, username, openid } })
  } catch (err) {
    console.error('[wx-login]', err)
    res.status(500).json({ error: '服务器内部错误' })
  }
})

export default router
