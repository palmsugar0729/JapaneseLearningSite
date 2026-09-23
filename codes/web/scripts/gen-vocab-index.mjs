/**
 * 生成词库清单 vocabulary-index.json —— 词库懒加载的基石。
 *
 * 首页不能把整个词库读进来（JLPT + 教科书共 5 MB 原始 / 588 KB gzip），
 * 所以仪表盘只读这份清单算进度，词条等真正要看的时候才按级别拉。
 *
 * 清单能这么小，是因为两套词库的 ID 都是连续无缺号的：
 *   JLPT    n5-001 … n5-601            （形如 n{级别}-{序号}）
 *   教科书  tb1-01-001 … tb1-01-039    （形如 tb{级别}-{课}-{序号}）
 * 所以「N5 有 601 条」就够推出全部 ID，不必把 601 个词读进内存。
 *
 * ⚠️ 但**补零宽度推不出来**，必须一并存下来：N4 有 1229 条却是 3 位宽
 * （n4-001…n4-1229），N2 有 4386 条反是 4 位（n2-0001）—— 每个文件的历史遗留。
 * 只存条数会静默生成错 ID，把用户的学习进度整个错位。
 *
 * 用法：node scripts/gen-vocab-index.mjs
 * 由 package.json 的 predev / prebuild 钩子自动调用，一般不用手跑。
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const CONTENT = join(ROOT, 'src', 'content', 'japanese')
const JLPT_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1']

/** 读一个词条 JSON，非数组就报错退出 */
function readWords(path) {
  const data = JSON.parse(readFileSync(path, 'utf-8'))
  if (!Array.isArray(data)) {
    fail(`${path} 不是数组，词库格式不对`)
  }
  return data
}

function fail(msg) {
  console.error(`\n[gen-vocab-index] ✗ ${msg}\n`)
  process.exit(1)
}

/**
 * 校验 IDs 确实等于 {prefix}-{1..n}（按 pad 位补零）。
 * 这是整个懒加载方案的承重假设 —— 一旦有人手改 ID 或漏号，
 * 推出来的 ID 就会指向别的词，进度静默错位。必须当场炸出来。
 */
function assertSequential(ids, makeId, label) {
  for (let i = 1; i <= ids.length; i++) {
    const expected = makeId(i)
    if (ids[i - 1] !== expected) {
      fail(
        `${label} 第 ${i} 条 ID 是「${ids[i - 1]}」，按规则应为「${expected}」。\n` +
          `  词库 ID 必须是连续无缺号的，否则清单推不出正确 ID、学习进度会错位。\n` +
          `  若确实新增/删除了词条导致断号，需要另想办法（不能只靠计数）。`
      )
    }
  }
}

// ========== JLPT 词库 ==========

const jlpt = {}
const wordsDir = join(CONTENT, 'words')

for (const level of JLPT_LEVELS) {
  const path = join(wordsDir, `${level}.json`)
  const words = readWords(path)
  if (words.length === 0) fail(`${level}.json 是空的`)

  // 补零宽度从第一条 ID 量出来（不能按条数位数猜，见文件头说明）
  const prefix = level.toLowerCase()
  const m = new RegExp(`^${prefix}-(\\d+)$`).exec(words[0].id)
  if (!m) fail(`${level}.json 首条 ID「${words[0].id}」不符合 ${prefix}-{序号} 的格式`)
  const pad = m[1].length

  const makeId = (i) => `${prefix}-${String(i).padStart(pad, '0')}`
  assertSequential(
    words.map((w) => w.id),
    makeId,
    `${level}.json`
  )

  jlpt[level] = { count: words.length, pad }
}

// ========== 教科书词库 ==========

const textbook = {}
const textbookDir = join(CONTENT, 'textbook')

for (const entry of readdirSync(textbookDir)) {
  const levelMatch = /^level-(\d+)$/.exec(entry)
  if (!levelMatch || !statSync(join(textbookDir, entry)).isDirectory()) continue
  const level = Number(levelMatch[1])

  const units = {}
  let name = ''

  const files = readdirSync(join(textbookDir, entry))
    .filter((f) => f.endsWith('.json'))
    .sort()

  for (const file of files) {
    const unitMatch = /(\d+)/.exec(basename(file, '.json'))
    if (!unitMatch) fail(`教科书文件名里找不到单元号：${entry}/${file}`)
    const unit = Number(unitMatch[1])

    const words = readWords(join(textbookDir, entry, file))
    if (words.length === 0) continue

    const makeId = (i) => `tb${level}-${String(unit).padStart(2, '0')}-${String(i).padStart(3, '0')}`
    assertSequential(
      words.map((w) => w.id),
      makeId,
      `${entry}/${file}`
    )

    // 展示名取自数据里的 textbook 字段，别硬编码 LEVEL N
    if (!name && words[0].textbook) name = words[0].textbook
    units[unit] = words.length
  }

  if (Object.keys(units).length > 0) {
    textbook[level] = { name: name || `LEVEL ${level}`, units }
  }
}

// ========== 写出 ==========

const index = { jlpt, textbook }
const outPath = join(CONTENT, 'vocabulary-index.json')
writeFileSync(outPath, JSON.stringify(index, null, 2) + '\n', 'utf-8')

const jlptTotal = Object.values(jlpt).reduce((s, v) => s + v.count, 0)
const tbTotal = Object.values(textbook).reduce(
  (s, v) => s + Object.values(v.units).reduce((a, b) => a + b, 0),
  0
)
console.log(
  `[gen-vocab-index] ✓ JLPT ${Object.keys(jlpt).length} 级 ${jlptTotal} 词，` +
    `教科书 ${Object.keys(textbook).length} 级 ${tbTotal} 词 → ${outPath}`
)
