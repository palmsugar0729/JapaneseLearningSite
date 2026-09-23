/**
 * 练习进度组合式函数
 * 管理错题本和练习历史
 * 双模式：API（登录后）→ 服务器 SQLite / localStorage（未登录）→ 浏览器
 */

import { ref } from 'vue'
import type { ExerciseSession } from '../types/japanese'
import { storage } from '../utils/storage'
import { getToken, api } from '../api/client'

const STORAGE_KEY_WRONG = 'exercise-wrong'
const STORAGE_KEY_HISTORY = 'exercise-history'

// ========== 本地状态 ==========

const wrongSet = ref<Set<string>>(new Set())
const history = ref<ExerciseSession[]>([])
let _initialized = false
/**
 * 本次会话是否成功从服务端读到过数据。
 * 只有 true 才允许全量推送 —— 否则一个加载失败后的空集合就能洗掉服务端。
 */
let _serverLoaded = false
/** 「跳过同步」只在本次会话提醒一次，别刷屏 */
let _warnedSkippedPush = false

// ========== 存储操作（双写：localStorage 是本地镜像，服务端是额外的） ==========

/**
 * 保存练习数据。
 *
 * ⚠️ 与 useSRS 同一个坑，改法也一样：**两处都写，不是二选一**。旧写法有 token 就
 * 只推服务端，登录用户的本地镜像从此冻住；服务端一旦拉取不到，退回过期快照后
 * 下一次 saveAll() 就会拿它全量替换服务端。
 */
async function saveAll(): Promise<void> {
  // 先落本地：无论有没有 token、服务端能不能连上，本机都要留住
  storage.set(STORAGE_KEY_WRONG, Array.from(wrongSet.value))
  storage.set(STORAGE_KEY_HISTORY, history.value)

  if (!getToken()) return

  if (!_serverLoaded) {
    // 没读到服务端数据时推送是全量替换语义，会洗掉服务端。宁可这次不推。
    // 只在第一次提醒，否则断网期间每次答题都往控制台刷一条
    if (!_warnedSkippedPush) {
      _warnedSkippedPush = true
      console.warn('[useExerciseProgress] 未能从服务端加载数据，本次会话暂不同步（数据已存本地）')
    }
    return
  }

  try {
    await api.put('/progress/exercise', { wrong: Array.from(wrongSet.value), history: history.value })
  } catch (e) {
    // 推不上去不能让调用方崩：数据已经在 localStorage 里
    console.warn('[useExerciseProgress] Failed to save to server, kept locally:', e)
  }
}

// ========== 初始化 ==========

/**
 * 初始化练习数据：先用 localStorage 垫底，登录用户再以服务端数据覆盖。
 *
 * ⚠️ 与 useSRS 同一个坑：匿名用户只有 localStorage 这一个来源，不读回来的话
 * 下一次 saveAll() 会把错题本和练习历史一起冲掉。登录/注册成功后同理不要再调。
 *
 * 这里**不做合并**（useSRS 那边做了）。错题本是个集合，「答对即移出」，本地和服务端
 * 取并集会把已经答对、服务端已删掉的题又复活成错题。所以加载成功时以服务端为准。
 */
export async function initExercise(): Promise<void> {
  if (_initialized) return

  wrongSet.value = new Set(storage.get<string[]>(STORAGE_KEY_WRONG) || [])
  history.value = storage.get<ExerciseSession[]>(STORAGE_KEY_HISTORY) || []

  if (getToken()) {
    try {
      const data = await api.get<{ wrong: string[]; history: ExerciseSession[] }>('/progress/exercise')
      wrongSet.value = new Set(data.wrong || [])
      history.value = data.history || []
      // 这次加载成功了，从这里开始 saveAll() 才允许推服务端
      _serverLoaded = true

      // ⚠️ 与 useSRS 同理：读到服务端就立刻刷新本地镜像。下面不会自动调 saveAll()，
      // 不写这一笔的话本机那份会一直是旧的，下次断网退回 local 时看到过期数据。
      // 这里只写本地，不额外发请求（推送是用户下一次答题时的事）。
      storage.set(STORAGE_KEY_WRONG, Array.from(wrongSet.value))
      storage.set(STORAGE_KEY_HISTORY, history.value)
    } catch (e) {
      // 拿不到就留着本地垫底数据，别让用户看到空白。
      // _serverLoaded 保持 false —— 这时推送会洗掉服务端。
      console.warn('[useExerciseProgress] Failed to load from server, using local storage:', e)
    }
  }

  _initialized = true
}

/** 重置初始化状态（登出时调用） */
export function resetExerciseInit(): void {
  _initialized = false
  _serverLoaded = false
  _warnedSkippedPush = false
  wrongSet.value = new Set()
  history.value = []
}

// ========== 公共 API ==========

/** 记录答题结果 */
export async function recordAnswer(exerciseId: string, isCorrect: boolean): Promise<void> {
  if (isCorrect) {
    wrongSet.value.delete(exerciseId)
  } else {
    wrongSet.value.add(exerciseId)
  }
  await saveAll()
}

/** 获取错题 ID 列表 */
export function getWrongList(): string[] {
  return Array.from(wrongSet.value)
}

/** 判断某题是否在错题本中 */
export function isWrong(exerciseId: string): boolean {
  return wrongSet.value.has(exerciseId)
}

/** 从错题本中移除 */
export async function removeFromWrong(exerciseId: string): Promise<void> {
  wrongSet.value.delete(exerciseId)
  await saveAll()
}

/** 清空错题本 */
export async function clearWrongList(): Promise<void> {
  wrongSet.value.clear()
  await saveAll()
}

/** 保存一次练习记录 */
export async function saveSession(session: ExerciseSession): Promise<void> {
  history.value.unshift(session)
  if (history.value.length > 50) {
    history.value = history.value.slice(0, 50)
  }
  await saveAll()
}

/** 获取练习历史 */
export function getHistory(): ExerciseSession[] {
  return history.value
}

/** 获取最近 N 次练习记录 */
export function getRecentSessions(count: number = 5): ExerciseSession[] {
  return history.value.slice(0, count)
}

/** 获取最近练习的正确率 */
export function getRecentAccuracy(count: number = 5): number {
  const sessions = history.value.slice(0, count)
  if (sessions.length === 0) return 0
  const totalCorrect = sessions.reduce((sum, s) => sum + s.correct, 0)
  const totalQuestions = sessions.reduce((sum, s) => sum + s.total, 0)
  return totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0
}

/** 获取错题数量 */
export function getWrongCount(): number {
  return wrongSet.value.size
}

/** 重置所有练习进度 */
export async function resetAllExerciseProgress(): Promise<void> {
  wrongSet.value.clear()
  history.value = []

  // 本地无条件清 —— 有 token 时也得清，否则下次 initExercise 读到服务端的旧数据前，
  // 本地镜像里还留着已被重置的内容（与 useSRS.resetAllProgress 同理）
  storage.remove(STORAGE_KEY_WRONG)
  storage.remove(STORAGE_KEY_HISTORY)

  // 清空是用户的明确意图，不受 _serverLoaded 闸门约束
  if (getToken()) {
    try {
      await api.put('/progress/exercise', { wrong: [], history: [] })
    } catch (e) {
      console.warn('[useExerciseProgress] 重置未能同步到服务端:', e)
    }
  }
}
