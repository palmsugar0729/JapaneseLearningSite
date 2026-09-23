/**
 * 单词数据加载模块
 *
 * **词条按级别懒加载。** 整套词库有 5 MB 原始（gzip 588 KB），首屏不可能全下完 ——
 * 一个 N5 水平的学生没道理为了打开词库页先下载 N1 的 9185 个词。
 *
 * 所以分成两层：
 *  1. **清单**（`vocabulary-index.json`，1.7 KB）—— 只有各级别/各单元的词条数。同步可读。
 *     仪表盘的进度统计全用它，一个词条都不加载。
 *  2. **词条**（真正的 JSON 数组）—— 进哪级才拉哪级，见下面的 `load*` 系列。
 *
 * 清单由 `scripts/gen-vocab-index.mjs` 在 npm run dev / build 前生成，不进仓库。
 * 清单只存条数的前提是**两套词库的 ID 都连续无缺号**，脚本里对此有断言。
 *
 * ⚠️ `Word.level` 和 `source` 是**从文件路径合成**的，不是数据里带的（JLPT 数据没有
 * 这两个字段）。教科书条目的 `level` 是难度参考值，不参与 JLPT 级别统计。
 */

import type { Word, JLPTLevel } from '../types/japanese'
import rawIndex from '../content/japanese/vocabulary-index.json'

// ========== 清单 ==========

/** JLPT 某一级的条目数，以及 ID 序号的补零宽度 */
export interface JlptLevelIndex {
  count: number
  /** ⚠️ 补零宽度推不出来（N4 有 1229 条却是 3 位宽），必须由脚本一并写出 */
  pad: number
}

/** 教科书某一级的展示名与「单元 → 条目数」 */
export interface TextbookLevelIndex {
  name: string
  units: Record<string, number>
}

export interface VocabularyIndex {
  jlpt: Record<string, JlptLevelIndex>
  textbook: Record<string, TextbookLevelIndex>
}

const vocabularyIndex: VocabularyIndex = rawIndex

/** 获取词库清单（同步，不含词条）。仪表盘统计走这里 */
export function getVocabularyIndex(): VocabularyIndex {
  return vocabularyIndex
}

/** 获取所有 JLPT 级别列表 */
export function getAllLevels(): JLPTLevel[] {
  return ['N5', 'N4', 'N3', 'N2', 'N1']
}

/** 获取所有教科书级别（LEVEL 1、LEVEL 2…），升序 */
export function getTextbookLevels(): number[] {
  return Object.keys(vocabularyIndex.textbook)
    .map(Number)
    .sort((a, b) => a - b)
}

/** 获取级别的展示名，如 1 → "LEVEL 1"（取自数据里的 textbook 字段） */
export function getTextbookLevelName(level: number): string {
  return vocabularyIndex.textbook[String(level)]?.name || `LEVEL ${level}`
}

/** 获取某级别下的所有单元号，升序 */
export function getTextbookUnits(level: number): number[] {
  const units = vocabularyIndex.textbook[String(level)]?.units
  if (!units) return []
  return Object.keys(units)
    .map(Number)
    .sort((a, b) => a - b)
}

/** 某级别下的总条目数 */
export function getTextbookTotal(level: number): number {
  const units = vocabularyIndex.textbook[String(level)]?.units
  if (!units) return 0
  return Object.values(units).reduce((sum, n) => sum + n, 0)
}

// ========== ID 生成（清单驱动，不加载词条） ==========

// 清单是静态的，ID 数组生成一次即可 —— N1 一级就是 9185 个字符串，
// 每次进 computed 都重造会白白制造垃圾
const _idCache = new Map<string, string[]>()

function memoIds(key: string, build: () => string[]): string[] {
  const cached = _idCache.get(key)
  if (cached) return cached
  const ids = build()
  _idCache.set(key, ids)
  return ids
}

/**
 * 生成某 JLPT 级别的全部 word_id。
 *
 * 学习进度按 word_id 存，所以拿到 ID 就能算进度，不必把词条读进内存。
 * ⚠️ 这里推出来的 ID 必须和数据里的真实 ID 一致，否则进度会错位 ——
 * `gen-vocab-index.mjs` 会逐条断言，改词库时别绕过它。
 */
export function getJlptIds(level: JLPTLevel): string[] {
  return memoIds(`jlpt:${level}`, () => {
    const meta = vocabularyIndex.jlpt[level]
    if (!meta) return []
    const prefix = level.toLowerCase()
    return sequence(meta.count, (i) => `${prefix}-${String(i).padStart(meta.pad, '0')}`)
  })
}

/** 生成某单元的全部 word_id */
export function getTextbookUnitIds(level: number, unit: number): string[] {
  return memoIds(`unit:${level}:${unit}`, () => {
    const count = vocabularyIndex.textbook[String(level)]?.units[String(unit)] ?? 0
    return sequence(
      count,
      (i) => `tb${level}-${String(unit).padStart(2, '0')}-${String(i).padStart(3, '0')}`
    )
  })
}

/** 生成某教科书级别的全部 word_id */
export function getTextbookIds(level: number): string[] {
  return memoIds(`textbook:${level}`, () =>
    getTextbookUnits(level).flatMap((unit) => getTextbookUnitIds(level, unit))
  )
}

/** 生成所有学习单词的 ID（JLPT + 教科书），用于全局统计 */
export function getAllStudyIds(): string[] {
  return memoIds('all', () => [
    ...getAllLevels().flatMap((lv) => getJlptIds(lv)),
    ...getTextbookLevels().flatMap((lv) => getTextbookIds(lv)),
  ])
}

function sequence(count: number, makeId: (i: number) => string): string[] {
  const ids: string[] = new Array(count)
  for (let i = 1; i <= count; i++) ids[i - 1] = makeId(i)
  return ids
}

// ========== 词条按需加载 ==========

type JsonModule = { default: Word[] }
type Loader = () => Promise<unknown>

// 非 eager：拿到的是每个文件一个 () => Promise<module>，用到才真正下载
const jlptModules = import.meta.glob<{ default: Omit<Word, 'level'>[] }>(
  '../content/japanese/words/*.json'
)

// 文件按级别分目录：textbook/level-1/unit-01.json …
const textbookModules = import.meta.glob<{ default: Word[] }>(
  '../content/japanese/textbook/**/*.json'
)

/**
 * 从 glob 的 key 路径取 JLPT 级别。
 * ⚠️ 别删 —— `Word.level` 全靠这里注入，丢了级别筛选会静默返回空。
 */
function extractLevelFromPath(path: string): JLPTLevel | null {
  const match = path.match(/\/(N[1-5])\.json$/i)
  return match ? (match[1].toUpperCase() as JLPTLevel) : null
}

// 模块加载时就建好「级别 → loader」的表，路径异常当场报警而不是等用户点进去才发现
const jlptLoaders = new Map<JLPTLevel, Loader>()
for (const [path, loader] of Object.entries(jlptModules)) {
  const level = extractLevelFromPath(path)
  if (!level) {
    console.warn(`[vocabulary] Cannot extract level from path: ${path}`)
    continue
  }
  jlptLoaders.set(level, loader as Loader)
}

const TEXTBOOK_PATH_RE = /\/level-(\d+)\/unit-(\d+)\.json$/
const textbookLoaders = new Map<string, Loader>()
for (const [path, loader] of Object.entries(textbookModules)) {
  const match = TEXTBOOK_PATH_RE.exec(path)
  if (!match) {
    console.warn(`[vocabulary] Cannot extract level/unit from path: ${path}`)
    continue
  }
  textbookLoaders.set(`${Number(match[1])}:${Number(match[2])}`, loader as Loader)
}

/** 已解析的词条缓存，来回切级别不重复 parse */
const _cache = new Map<string, Word[]>()

/** 获取所有 JLPT 单词（自动注入 level 字段） */
export async function loadJlptLevel(level: JLPTLevel): Promise<Word[]> {
  const cacheKey = `jlpt:${level}`
  const cached = _cache.get(cacheKey)
  if (cached) return cached

  const loader = jlptLoaders.get(level)
  if (!loader) {
    console.warn(`[vocabulary] No loader for JLPT level ${level}`)
    return []
  }

  const module = (await loader()) as { default: Omit<Word, 'level'>[] }
  const words = (module.default || []).map((word) => ({ ...word, level, source: 'jlpt' }) as Word)
  _cache.set(cacheKey, words)
  return words
}

/** 获取某个教科书单元的单词 */
export async function loadTextbookUnit(level: number, unit: number): Promise<Word[]> {
  const cacheKey = `textbook:${level}:${unit}`
  const cached = _cache.get(cacheKey)
  if (cached) return cached

  const loader = textbookLoaders.get(`${level}:${unit}`)
  if (!loader) {
    console.warn(`[vocabulary] No loader for textbook LEVEL ${level} UNIT ${unit}`)
    return []
  }

  const module = (await loader()) as JsonModule
  const words = module.default || []
  _cache.set(cacheKey, words)
  return words
}

/** 获取某个教科书级别的全部单词（该级下所有单元） */
export async function loadTextbookLevel(level: number): Promise<Word[]> {
  const cacheKey = `textbook:${level}`
  const cached = _cache.get(cacheKey)
  if (cached) return cached

  const perUnit = await Promise.all(
    getTextbookUnits(level).map((unit) => loadTextbookUnit(level, unit))
  )
  const words = perUnit.flat()
  _cache.set(cacheKey, words)
  return words
}

/** 清除词条缓存（测试用；正常流程不需要） */
export function clearWordCache(): void {
  _cache.clear()
}
