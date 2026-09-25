import jwt from 'jsonwebtoken'
import type { Request, Response, NextFunction } from 'express'
import db from './db.js'

const JWT_SECRET = process.env.JWT_SECRET || 'japanese-learning-dev-secret'
const JWT_EXPIRES_IN = '7d'

export interface TokenPayload {
  userId: number
  username: string
}

/** 签发 JWT */
export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })
}

/** 验证 JWT 中间件 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: '未登录' })
    return
  }

  const token = authHeader.slice(7)

  let decoded: TokenPayload
  try {
    decoded = jwt.verify(token, JWT_SECRET) as TokenPayload
  } catch {
    res.status(401).json({ error: '登录已过期，请重新登录' })
    return
  }

  // JWT 有效期 7 天，但账号可能中途被注销 —— 只验签名、不看用户是否还在的话，
  // 已注销账号的旧 token 仍是「有效会话」（读接口返回 200 + 空数据，写接口
  // 因外键失败变 500）。这里补一次主键等值查询。
  //
  // 用 410 而非 401：401 是「token 无效/过期」，只清凭证即可；410 是
  // 「这个账号曾经存在且已永久消失」，客户端还该清掉本机进度镜像。
  // 查询放在 try 外 —— 数据库异常不该被当成「登录过期」把用户凭证清掉。
  const alive = db.prepare('SELECT 1 FROM users WHERE id = ?').get(decoded.userId)
  if (!alive) {
    res.status(410).json({ error: '账号已注销，请重新登录' })
    return
  }

  ;(req as any).user = decoded
  next()
}
