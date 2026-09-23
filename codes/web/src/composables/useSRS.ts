/**
 * SRS (Spaced Repetition System) 组合式函数
 * 实现简化版 SM-2 算法
 */

import { ref } from 'vue'
import type { Word, WordProgress, LearningStats, LevelProgress, JLPTLevel } from '../types/japanese'
import { storage } from '../utils/storage'
import { getToken, api } from '../api/client'
import { shuffleArray, pickRandom } from '../utils/shuffle'

const STORAGE_KEY = 'srs-progress'
const STORAGE_KEY_STATS = 'srs-stats'

/** SM-2 算法参数 */
const MIN_EF = 1.3
const INITIAL_EF = 2.5
export const MAX_NEW_PER_DAY = 10

/** 用户反馈质量映射 */
export type ReviewQuality = 'known' | 'vague' | 'unknown'

const qualityMap: Record<ReviewQuality, number> = {
  known: 5,
  vague: 3,
  unknown: 0,
}

// ========== 本地状态 ==========

const progressMap = ref<Record<string, WordProgress>>({})
const stats = ref<Partial<LearningStats>>({})
/** 今日已学新词 ID 集合，用于限制每日新词上限 */
const todayNewSet = ref<Set<string>>(new Set())
let _initialized = false
/**
 * 本次会话是否成功从服务端读到过进度。
 * 只有 true 才允许全量推送 —— 否则一个加载失败后的空 map 就能洗掉服务端。
 */
let _serverLoaded = false
/** 「跳过同步」只在本次会话提醒一次，别刷屏 */
let _warnedSkippedPush = false

/** 获取当日日期字符串 */
function todayStr(): string {
  return new Date().toISOString().split('T')[0]
}

/** 今日新词集合对应的日期（用于跨天重置，避免依赖 stats.lastStudyDate 造成渲染期写响应式） */
let _todayNewDate = todayStr()

/** 重置今日新词计数（跨天自动清） */
function resetTodayNewIfNeeded(): void {
  const today = todayStr()
  if (_todayNewDate !== today) {
    _todayNewDate = today
    todayNewSet.value = new Set()
  }
}

// ========== 存储操作（双写：localStorage 是本地镜像，服务端是额外的） ==========

/**
 * 保存进度。
 *
 * ⚠️ **两处都写，不是二选一。** 旧写法是「有 token 就只推服务端、没 token 才写
 * localStorage」，于是登录用户的本地镜像自登录后就冻住了。一旦服务端拉取失败
 * （手机过隧道、后端重启），`initSRS` 退回到那份过期快照，下一次 `saveAll()` 就会
 * 拿一个近空的 map 去全量替换服务端 —— 几百条进度被 1 条盖掉。
 *
 * 现在 localStorage 是**无条件**写的本地镜像，推服务端是额外动作。
 */
async function saveAll(): Promise<void> {
  // 先落本地：无论有没有 token、服务端能不能连上，本机都要留住进度
  storage.set(STORAGE_KEY, progressMap.value)
  storage.set(STORAGE_KEY_STATS, stats.value)

  if (!getToken()) return

  if (!_serverLoaded) {
    // 本次会话没能从服务端读到数据，而 PUT 是全量替换语义 —— 推上去等于拿本机
    // 这份不完整的数据把服务端洗掉。宁可这次不推，等下次成功加载后再同步。
    // 只在第一次提醒，否则断网复习 10 个词就往控制台刷 10 条
    if (!_warnedSkippedPush) {
      _warnedSkippedPush = true
      console.warn('[useSRS] 未能从服务端加载进度，本次会话暂不同步（进度已存本地）')
    }
    return
  }

  try {
    await api.put('/progress/srs', { progress: progressMap.value, stats: stats.value })
  } catch (e) {
    // 推不上去不能让调用方崩：进度已经落在 localStorage 里，下次成功时再同步
    console.warn('[useSRS] Failed to save to server, kept locally:', e)
  }
}

// ========== 初始化 ==========

/**
 * 按 `lastReviewed` 合并本地镜像与服务端进度，取较新的一条。
 *
 * 本地可能存着断网期间没推上去的进度，直接用服务端覆盖会把它丢掉；反过来直接
 * 用本地的全量替换服务端则会洗掉服务端。所以逐条比时间取新的。
 * `lastReviewed` 是 `YYYY-MM-DD`，字典序即时间序。
 */
function mergeProgress(
  local: Record<string, WordProgress>,
  server: Record<string, WordProgress>
): { merged: Record<string, WordProgress>; changed: boolean } {
  const merged: Record<string, WordProgress> = { ...server }
  let changed = false

  for (const [wordId, localProgress] of Object.entries(local)) {
    const serverProgress = server[wordId]
    if (!serverProgress) {
      merged[wordId] = localProgress
      changed = true
    } else if ((localProgress.lastReviewed || '') > (serverProgress.lastReviewed || '')) {
      merged[wordId] = localProgress
      changed = true
    }
  }

  return { merged, changed }
}

/**
 * 初始化 SRS 数据：先用 localStorage 垫底，登录用户再与服务端**合并**。
 *
 * ⚠️ 匿名用户全靠这里读回进度。未登录时 saveAll() 只写 localStorage，
 * 若启动时不读回来，progressMap 就是空的，下一次 saveAll() 会用空 map
 * 把之前的学习记录整个覆盖掉 —— 表现就是「刷新一次进度全没」。
 *
 * ⚠️ 登录/注册成功后**不要**再调这个函数：新账号服务端是空的，会把内存里
 * 匿名试用的进度覆盖掉（合并逻辑能保住，但登录后内存里的进度还没写进
 * localStorage，这里的本地镜像读不到它）。现在不调它，匿名进度会在刷新后的
 * 下一次 initSRS 里被合并进来并回推到服务端，等于天然继承了。
 */
export async function initSRS(): Promise<void> {
  if (_initialized) return

  progressMap.value = storage.get<Record<string, WordProgress>>(STORAGE_KEY) || {}
  stats.value = storage.get<Partial<LearningStats>>(STORAGE_KEY_STATS) || {}

  if (getToken()) {
    try {
      const data = await api.get<{ progress: Record<string, WordProgress>; stats: Partial<LearningStats> }>('/progress/srs')
      const serverProgress = data.progress || {}
      const serverStats = data.stats || {}

      const { merged, changed } = mergeProgress(progressMap.value, serverProgress)
      progressMap.value = merged
      stats.value =
        (stats.value.lastStudyDate || '') > (serverStats.lastStudyDate || '')
          ? stats.value
          : serverStats

      // 这次加载成功了，从这里开始 saveAll() 才允许推服务端
      _serverLoaded = true

      // ⚠️ 读到服务端就**立刻刷新本地镜像**，不能等 changed 分支。
      // `changed === false`（本机没有服务端缺的条目）是登录后的常态，这条路上
      // saveAll() 根本不会被调用，本机那份就一直是旧的 —— 等下次断网退回 local
      // 时，用户看到的是一份过期进度，看着就像「进度没了」。
      // 这里只写本地，不额外发请求；要推服务端由下面的 changed 分支负责。
      storage.set(STORAGE_KEY, progressMap.value)
      storage.set(STORAGE_KEY_STATS, stats.value)

      // 本地有服务端没有或更新的条目，补推一次，别让它们只活在浏览器里
      if (changed) await saveAll()
    } catch (e) {
      // 服务端拿不到就留着本地垫底数据，别让用户看到空白。
      // _serverLoaded 保持 false —— 这时推送会洗掉服务端。
      console.warn('[useSRS] Failed to load from server, using local storage:', e)
    }
  }

  _initialized = true
}

/** 重置初始化状态（登出时调用） */
export function resetSRSInit(): void {
  _initialized = false
  _serverLoaded = false
  _warnedSkippedPush = false
  progressMap.value = {}
  stats.value = {}
}

// ========== SM-2 算法核心 ==========

/**
 * 计算新的间隔和 EF
 * @param progress 当前进度
 * @param quality 用户反馈质量 (0-5)
 * @returns 更新后的进度
 */
function calculateSM2(progress: WordProgress, quality: number): WordProgress {
  let { ef, repetitions, interval } = progress

  // 计算新的 EF
  ef = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
  if (ef < MIN_EF) ef = MIN_EF

  // 计算新的间隔和重复次数
  if (quality < 3) {
    repetitions = 0
    interval = 1
  } else {
    repetitions += 1
    if (repetitions === 1) {
      interval = 1
    } else if (repetitions === 2) {
      interval = 6
    } else {
      interval = Math.round(interval * ef)
    }
  }

  const today = new Date()
  const nextReview = new Date(today)
  nextReview.setDate(today.getDate() + interval)

  return {
    ...progress,
    ef,
    repetitions,
    interval,
    nextReview: nextReview.toISOString().split('T')[0],
    lastReviewed: today.toISOString().split('T')[0],
    totalReviews: progress.totalReviews + 1,
  }
}

// ========== 公共 API ==========

/**
 * 提交复习反馈
 * @param wordId 单词 ID
 * @param quality 用户反馈
 */
export async function submitReview(wordId: string, quality: ReviewQuality): Promise<void> {
  resetTodayNewIfNeeded()
  const q = qualityMap[quality]
  const existing = progressMap.value[wordId]

  if (existing) {
    progressMap.value[wordId] = calculateSM2(existing, q)
  } else {
    // 新单词首次复习，计入今日新词
    todayNewSet.value.add(wordId)
    const today = new Date().toISOString().split('T')[0]
    progressMap.value[wordId] = calculateSM2(
      {
        wordId,
        ef: INITIAL_EF,
        repetitions: 0,
        interval: 0,
        nextReview: today,
        lastReviewed: today,
        totalReviews: 0,
      },
      q
    )
  }

  updateStatsAfterReview()
  await saveAll()
}

/**
 * 获取今日需要复习的单词
 * @param allWords 所有单词列表
 * @param level 可选，按级别筛选
 * @param shuffle 是否随机打乱，默认 true
 * @returns 今日待复习的单词列表（随机顺序）
 */
export function getTodayReviews(allWords: Word[], level?: JLPTLevel | 'all', shuffle = true): Word[] {
  const today = new Date().toISOString().split('T')[0]

  let words = allWords.filter((word) => {
    const progress = progressMap.value[word.id]
    if (!progress) return false
    return progress.nextReview <= today
  })

  // 按级别筛选
  if (level && level !== 'all') {
    words = words.filter((w) => w.level === level)
  }

  return shuffle ? shuffleArray(words) : words
}

/**
 * 获取新单词（未学习过的），随机抽取
 * @param allWords 所有单词列表
 * @param count 数量上限
 * @param level 可选，按级别筛选
 * @returns 随机抽取的新单词列表
 */
export function getNewWords(allWords: Word[], count: number = MAX_NEW_PER_DAY, level?: JLPTLevel | 'all'): Word[] {
  resetTodayNewIfNeeded()

  // 今日剩余新词配额
  const remaining = Math.max(0, MAX_NEW_PER_DAY - todayNewSet.value.size)
  const actualCount = Math.min(count, remaining)

  if (actualCount <= 0) return []

  let candidates = allWords.filter((word) => !progressMap.value[word.id])

  // 按级别筛选
  if (level && level !== 'all') {
    candidates = candidates.filter((w) => w.level === level)
  }

  return pickRandom(candidates, actualCount)
}

/** 获取今日已学新词数 */
export function getTodayNewCount(): number {
  resetTodayNewIfNeeded()
  return todayNewSet.value.size
}

/**
 * 获取今日学习队列（复习 + 新词），均随机打乱且支持级别筛选
 * @param allWords 所有单词列表
 * @param newWordCount 新词数量上限
 * @param level 可选，按级别筛选（默认 'all' 表示所有级别）
 * @returns [复习单词, 新单词]
 */
export function getTodayQueue(
  allWords: Word[],
  newWordCount: number = MAX_NEW_PER_DAY,
  level?: JLPTLevel | 'all'
): { reviews: Word[]; newWords: Word[] } {
  return {
    reviews: getTodayReviews(allWords, level),
    newWords: getNewWords(allWords, newWordCount, level),
  }
}

/**
 * 获取单词学习状态
 * @param wordId 单词 ID
 */
export function getWordStatus(wordId: string): 'new' | 'learning' | 'mastered' {
  const progress = progressMap.value[wordId]
  if (!progress) return 'new'
  if (progress.repetitions >= 3) return 'mastered'
  return 'learning'
}

// ========== ID 版统计 ==========
//
// 词条按级别懒加载后，仪表盘不该为了显示几个数字把几千个词条读进内存。
// 进度本来就是按 word_id 存的，所以传 ID 就够了 —— 下面这组函数只看 ID 和
// progressMap，一个词条字段都不碰。

/** 统计一组 word_id 的学习状态分布 */
export function getStatusCounts(ids: string[]): {
  total: number
  mastered: number
  learning: number
  new: number
} {
  let mastered = 0
  let learning = 0
  let fresh = 0
  for (const id of ids) {
    const status = getWordStatus(id)
    if (status === 'mastered') mastered++
    else if (status === 'learning') learning++
    else fresh++
  }
  return { total: ids.length, mastered, learning, new: fresh }
}

/** 今日待复习的 word_id */
export function getTodayReviewIds(ids: string[], shuffle = true): string[] {
  const today = todayStr()
  const due = ids.filter((id) => {
    const progress = progressMap.value[id]
    return !!progress && progress.nextReview <= today
  })
  return shuffle ? shuffleArray(due) : due
}

/** 今日新词的 word_id（受每日新词上限约束） */
export function getNewWordIds(ids: string[], count: number = MAX_NEW_PER_DAY): string[] {
  resetTodayNewIfNeeded()

  const remaining = Math.max(0, MAX_NEW_PER_DAY - todayNewSet.value.size)
  const actualCount = Math.min(count, remaining)
  if (actualCount <= 0) return []

  return pickRandom(
    ids.filter((id) => !progressMap.value[id]),
    actualCount
  )
}

/**
 * 今日队列的条数（只要数字，不要词条）。
 * 比 getTodayQueue() 便宜得多：不 shuffle、不抽词，纯遍历计数。
 */
export function countTodayQueue(
  ids: string[],
  newWordCount: number = MAX_NEW_PER_DAY
): { reviews: number; newWords: number } {
  resetTodayNewIfNeeded()

  const today = todayStr()
  let reviews = 0
  let candidates = 0
  for (const id of ids) {
    const progress = progressMap.value[id]
    if (!progress) candidates++
    else if (progress.nextReview <= today) reviews++
  }

  const remaining = Math.max(0, MAX_NEW_PER_DAY - todayNewSet.value.size)
  return { reviews, newWords: Math.min(newWordCount, remaining, candidates) }
}

/** 计算连续学习天数（getStats 与 getStatsFromIds 共用） */
function computeStreakDays(): number {
  const today = todayStr()
  const lastStudy = stats.value.lastStudyDate

  let streakDays = stats.value.streakDays || 0
  if (lastStudy) {
    const diffDays = Math.floor(
      (new Date(today).getTime() - new Date(lastStudy).getTime()) / (1000 * 60 * 60 * 24)
    )
    if (diffDays > 1) {
      // 断链了，重置
      streakDays = 0
    }
  }
  return streakDays
}

/**
 * 获取单词进度
 * @param wordId 单词 ID
 */
export function getWordProgress(wordId: string): WordProgress | undefined {
  return progressMap.value[wordId]
}

/**
 * 获取所有单词的学习进度（用于统计图表等）
 */
export function getAllProgress(): Record<string, WordProgress> {
  return { ...progressMap.value }
}

/**
 * 获取学习统计
 * @param ids 所有学习单词的 word_id（JLPT + 教科书）
 */
export function getStatsFromIds(ids: string[]): LearningStats {
  const counts = getStatusCounts(ids)

  return {
    totalWords: counts.total,
    masteredWords: counts.mastered,
    learningWords: counts.learning,
    newWords: counts.new,
    todayReviews: countTodayQueue(ids).reviews,
    streakDays: computeStreakDays(),
    lastStudyDate: stats.value.lastStudyDate || '',
  }
}

/**
 * 获取各级别进度
 * @param idsByLevel 每个 JLPT 级别对应的 word_id 列表
 */
export function getLevelProgressFromIds(
  idsByLevel: Record<JLPTLevel, string[]>
): LevelProgress[] {
  const levels: JLPTLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1']

  return levels.map((level) => {
    const counts = getStatusCounts(idsByLevel[level] || [])
    return {
      level,
      total: counts.total,
      mastered: counts.mastered,
      learning: counts.learning,
      new: counts.new,
    }
  })
}

/**
 * 重置某个单词的进度
 * @param wordId 单词 ID
 */
export function resetWordProgress(wordId: string): void {
  delete progressMap.value[wordId]
  saveAll()
}

/**
 * 重置所有学习进度（谨慎使用）
 *
 * ⚠️ 本地**无条件**清。旧写法只在无 token 时清 localStorage，有 token 时本地镜像
 * 还留着旧进度 —— initSRS 的合并逻辑会把它整个复活回来，等于重置没生效。
 *
 * 这里不受 `_serverLoaded` 约束：清空是用户的明确意图，不是误伤；那个闸门是防止
 * 加载失败后**自动**推送把服务端洗掉。
 */
export async function resetAllProgress(): Promise<void> {
  progressMap.value = {}
  stats.value = {}
  todayNewSet.value = new Set()

  storage.remove(STORAGE_KEY)
  storage.remove(STORAGE_KEY_STATS)

  if (getToken()) {
    try {
      await api.put('/progress/srs', { progress: {}, stats: {} })
    } catch (e) {
      console.warn('[useSRS] 重置未能同步到服务端:', e)
    }
  }
}

// ========== 内部函数 ==========

function updateStatsAfterReview(): void {
  const today = new Date().toISOString().split('T')[0]
  const lastStudy = stats.value.lastStudyDate

  if (lastStudy !== today) {
    // 今天第一次学习
    let streakDays = stats.value.streakDays || 0
    if (lastStudy) {
      const lastDate = new Date(lastStudy)
      const todayDate = new Date(today)
      const diffDays = Math.floor((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24))
      if (diffDays === 1) {
        streakDays += 1
      } else if (diffDays > 1) {
        streakDays = 1
      }
    } else {
      streakDays = 1
    }

    stats.value = {
      ...stats.value,
      lastStudyDate: today,
      streakDays,
    }
    // 不在这里存 —— 调用方（submitReview）末尾已经 await saveAll()，
    // 这里再来一次会让当天第一次复习打两次全量替换接口
  }
}
