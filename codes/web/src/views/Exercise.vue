<template>
  <div class="container">
    <!-- ========== 练习设置页 ========== -->
    <div v-if="mode === 'setup'" class="setup-mode">
      <h1 class="title">刷题练习</h1>

      <div class="notice-banner">
        🚧 题库持续补充中，当前为专项练习模式。更多题目敬请期待！
      </div>

      <div class="setup-card">
        <div class="setup-item">
          <label>级别</label>
          <div class="option-group">
            <button
              v-for="lv in levelOptions"
              :key="lv.value"
              :class="{ active: settings.level === lv.value }"
              @click="settings.level = lv.value"
            >
              {{ lv.label }}
            </button>
          </div>
        </div>

        <div class="setup-item">
          <label>题型</label>
          <div class="option-group">
            <button
              v-for="tp in typeOptions"
              :key="tp.value"
              :class="{ active: settings.type === tp.value }"
              @click="settings.type = tp.value"
            >
              {{ tp.label }}
            </button>
            <!-- 占位：后续再补题型与数据 -->
            <button class="option-disabled" disabled>未来开放</button>
          </div>
        </div>

        <div class="setup-item">
          <label>题数</label>
          <div class="option-group">
            <button
              v-for="c in countOptions"
              :key="c"
              :class="{ active: settings.count === c }"
              @click="settings.count = c"
            >
              {{ c === 0 ? '全部' : c }}
            </button>
          </div>
        </div>

        <div class="setup-info">
          题库中有 <strong>{{ availableCount }}</strong> 道符合条件的题目
        </div>

        <div v-if="availableCount === 0" class="empty-hint">
          该级别 / 题型暂无题目，换个组合试试，或等待题库补充。
        </div>

        <button class="btn-primary" :disabled="availableCount === 0" @click="startExercise">
          开始练习
        </button>
      </div>

      <!-- 错题本入口 -->
      <div v-if="wrongCount > 0" class="wrong-book">
        <button class="btn-wrong" @click="goWrongBook">
          📝 错题本 ({{ wrongCount }})
        </button>
        <button class="btn-secondary" @click="startWrongExercise">
          重练全部
        </button>
      </div>
    </div>

    <!-- ========== 答题模式 ========== -->
    <div v-else-if="mode === 'quiz'" class="quiz-mode">
      <div class="quiz-header">
        <button class="btn-back" @click="mode = 'setup'">← 退出</button>
        <div class="quiz-progress">{{ currentIndex + 1 }} / {{ exerciseList.length }}</div>
        <div class="quiz-timer">{{ formatTime(elapsedTime) }}</div>
      </div>

      <!-- 进度条 -->
      <div class="progress-bar">
        <div
          class="progress-fill"
          :style="{ width: `${((currentIndex + 1) / exerciseList.length) * 100}%` }"
        />
      </div>

      <!-- 答题卡 -->
      <div class="answer-sheet">
        <button class="answer-sheet-toggle" @click="answerSheetOpen = !answerSheetOpen">
          <span>答题卡</span>
          <span class="answer-sheet-count">已答 {{ answeredCount }} / {{ exerciseList.length }}</span>
          <span class="answer-sheet-arrow">{{ answerSheetOpen ? '▲' : '▼' }}</span>
        </button>
        <div v-if="answerSheetOpen" class="answer-sheet-grid">
          <button
            v-for="(ex, i) in exerciseList"
            :key="ex.id"
            class="sheet-cell"
            :class="{
              current: i === currentIndex,
              correct: isQuestionCorrect(i),
              wrong: isQuestionWrong(i),
              unanswered: !isQuestionSubmitted(i),
            }"
            @click="jumpTo(i)"
          >
            {{ i + 1 }}
          </button>
        </div>
      </div>

      <!-- 题目卡片 -->
      <div class="question-card">
        <div class="question-type">{{ typeLabel[currentExercise.type] }}</div>

        <div class="question-text">{{ currentExercise.question }}</div>

        <!-- 选项作答（语法选择 / 翻译） -->
        <div v-if="!isInputQuestion" class="options">
          <button
            v-for="(opt, i) in currentOptions"
            :key="i"
            class="option-btn"
            :class="{
              selected: selectedAnswer === i,
              correct: showAnswer && isCorrectOption(i),
              wrong: showAnswer && selectedAnswer === i && !isCorrectOption(i),
            }"
            :disabled="showAnswer"
            @click="selectAnswer(i)"
          >
            <span class="option-label">{{ ['A', 'B', 'C', 'D'][i] }}</span>
            <span class="option-text">{{ opt }}</span>
          </button>
        </div>

        <!-- 输入作答（语法词填空 / 读音练习） -->
        <div v-else class="answer-input">
          <input
            ref="inputRef"
            v-model="userInput"
            type="text"
            :placeholder="currentExercise.type === 'reading' ? '请输入读音（假名）' : '请输入要填入的词'"
            :disabled="showAnswer"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            @keyup.enter="submitAnswer"
          />
          <p class="input-hint">
            全角/半角、平假名/片假名均可，空格会被忽略
          </p>
        </div>
      </div>

      <!-- 答案解析（显示答案后） -->
      <div v-if="showAnswer" class="answer-section">
        <div class="answer-result" :class="isCorrect ? 'correct' : 'wrong'">
          {{ isCorrect ? '✅ 正确！' : '❌ 错误' }}
        </div>
        <div v-if="!isCorrect" class="correct-answer">
          正确答案：<strong>{{ correctAnswerText(currentExercise) }}</strong>
        </div>
        <div v-if="currentExercise.explanation" class="explanation">
          <strong>解析：</strong>{{ currentExercise.explanation }}
        </div>
        <button class="btn-primary" @click="nextQuestion">
          {{ isLast ? '查看结果' : '下一题' }}
        </button>
      </div>

      <!-- 提交按钮 -->
      <button
        v-else
        class="btn-primary"
        :disabled="!hasUserAnswer"
        @click="submitAnswer"
      >
        提交答案
      </button>
    </div>

    <!-- ========== 结果页 ========== -->
    <div v-else-if="mode === 'result'" class="result-mode">
      <h2>练习完成！</h2>

      <div class="result-score">
        <div class="score-number">{{ accuracy }}%</div>
        <div class="score-detail">
          {{ correctCount }} / {{ exerciseList.length }} 正确
        </div>
        <div v-if="unansweredCount > 0" class="score-time">
          未作答 {{ unansweredCount }} 道
        </div>
        <div class="score-time">⏱️ 用时 {{ formatTime(elapsedTime) }}</div>
      </div>

      <div v-if="wrongReviewItems.length === 0 && unansweredCount === 0" class="perfect">
        🎉 全对！太棒了！
      </div>

      <!-- 全题回顾 -->
      <div class="review-toolbar">
        <button :class="{ active: reviewFilter === 'all' }" @click="reviewFilter = 'all'">
          全部 ({{ reviewItems.length }})
        </button>
        <button :class="{ active: reviewFilter === 'wrong' }" @click="reviewFilter = 'wrong'">
          只看错题 ({{ wrongReviewItems.length }})
        </button>
      </div>

      <div v-if="visibleReviewItems.length > 0" class="review-list">
        <div
          v-for="item in visibleReviewItems"
          :key="item.exercise.id"
          class="review-item"
          :class="{
            correct: item.submitted && item.correct,
            wrong: item.submitted && !item.correct,
            unanswered: !item.submitted,
          }"
        >
          <div class="review-question">
            <span class="review-index">{{ item.index + 1 }}.</span>
            <span class="review-status">{{ item.submitted ? (item.correct ? '✅' : '❌') : '—' }}</span>
            {{ item.exercise.question }}
          </div>
          <div class="review-answer">
            <span v-if="item.submitted" class="your-answer">
              你的答案：{{ item.selectedText || '（空）' }}｜
            </span>
            <span>正确答案：{{ correctAnswerText(item.exercise) }}</span>
          </div>
          <div v-if="item.exercise.explanation" class="review-explanation">
            {{ item.exercise.explanation }}
          </div>
        </div>
      </div>
      <div v-else class="review-empty">没有符合条件的题目</div>

      <div class="result-actions">
        <button class="btn-primary" @click="mode = 'setup'">
          再来一组
        </button>
        <button
          v-if="wrongReviewItems.length > 0"
          class="btn-secondary"
          @click="startWrongExercise"
        >
          错题重练
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { Exercise, JLPTLevel, ExerciseType } from '../types/japanese'
import {
  getExercisesByLevelAndType,
  shuffleExercises,
  getExerciseById,
} from '../api/exercise'
import { isInputExerciseType, checkInputAnswer, correctAnswerText } from '../utils/answer'
import {
  recordAnswer,
  getWrongList,
  getWrongCount,
  saveSession,
  initExercise,
} from '../composables/useExerciseProgress'

// ========== 状态 ==========

type QuizMode = 'setup' | 'quiz' | 'result'

/** 单题作答状态，用于答题卡跳题与结果页全题回顾 */
interface QuestionState {
  selected: number | null
  input: string
  submitted: boolean
  correct: boolean
}

const route = useRoute()
const router = useRouter()
const mode = ref<QuizMode>('setup')

const settings = ref({
  level: 'mixed' as JLPTLevel | 'mixed',
  type: 'mixed' as ExerciseType | 'mixed',
  count: 10,
})

const exerciseList = ref<Exercise[]>([])
const currentIndex = ref(0)
/** 选项题的作答（选中项索引） */
const selectedAnswer = ref<number | null>(null)
/** 输入题的作答（原始输入文本） */
const userInput = ref('')
const inputRef = ref<HTMLInputElement | null>(null)
const showAnswer = ref(false)
const correctCount = ref(0)
const questionStates = ref<QuestionState[]>([])
const answerSheetOpen = ref(false)
const reviewFilter = ref<'all' | 'wrong'>('all')
const startTime = ref(0)
const elapsedTime = ref(0)
let timerInterval: ReturnType<typeof setInterval> | null = null

// ========== 选项配置 ==========

const levelOptions = [
  { value: 'mixed' as const, label: '混合' },
  { value: 'N5' as const, label: 'N5' },
  { value: 'N4' as const, label: 'N4' },
  { value: 'N3' as const, label: 'N3' },
  { value: 'N2' as const, label: 'N2' },
  { value: 'N1' as const, label: 'N1' },
]

const typeOptions = [
  { value: 'mixed' as const, label: '混合' },
  { value: 'choice' as const, label: '语法选择' },
  { value: 'translation' as const, label: '翻译' },
  { value: 'fill' as const, label: '语法词填空' },
  { value: 'reading' as const, label: '读音练习' },
]

const countOptions = [5, 10, 20, 0]

const typeLabel: Record<ExerciseType, string> = {
  choice: '语法选择',
  translation: '翻译',
  fill: '语法词填空',
  reading: '读音练习',
}

// ========== 计算属性 ==========

const availableCount = computed(() => {
  return getExercisesByLevelAndType(
    settings.value.level,
    settings.value.type
  ).length
})

const currentExercise = computed(() => exerciseList.value[currentIndex.value])

/** 当前题是否为输入作答（语法词填空 / 读音练习） */
const isInputQuestion = computed(
  () => !!currentExercise.value && isInputExerciseType(currentExercise.value.type)
)

/** 选项题的选项列表（输入题为空数组） */
const currentOptions = computed(() => currentExercise.value?.options ?? [])

/** 第 index 个选项是否为正确答案 */
function isCorrectOption(index: number): boolean {
  const ex = currentExercise.value
  if (!ex || isInputExerciseType(ex.type)) return false
  return ex.answer === index
}

const isCorrect = computed(() => {
  const ex = currentExercise.value
  if (!ex) return false
  if (isInputExerciseType(ex.type)) {
    return checkInputAnswer(ex, userInput.value)
  }
  return selectedAnswer.value === ex.answer
})

/** 是否已作答（用于控制提交按钮可用状态） */
const hasUserAnswer = computed(() => {
  return isInputQuestion.value ? userInput.value.trim().length > 0 : selectedAnswer.value !== null
})

const isLast = computed(() => {
  return currentIndex.value >= exerciseList.value.length - 1
})

const accuracy = computed(() => {
  if (exerciseList.value.length === 0) return 0
  return Math.round((correctCount.value / exerciseList.value.length) * 100)
})

const wrongCount = computed(() => getWrongCount())

const answeredCount = computed(
  () => questionStates.value.filter((s) => s.submitted).length
)

const unansweredCount = computed(
  () => exerciseList.value.length - answeredCount.value
)

interface ReviewItem {
  index: number
  exercise: Exercise
  submitted: boolean
  correct: boolean
  selectedText: string
}

const reviewItems = computed<ReviewItem[]>(() =>
  exerciseList.value.map((exercise, index) => {
    const state = questionStates.value[index]
    return {
      index,
      exercise,
      submitted: state?.submitted ?? false,
      correct: state?.correct ?? false,
      selectedText: state ? selectedTextOf(exercise, state) : '',
    }
  })
)

const wrongReviewItems = computed(() =>
  reviewItems.value.filter((item) => item.submitted && !item.correct)
)

const visibleReviewItems = computed(() =>
  reviewFilter.value === 'all' ? reviewItems.value : wrongReviewItems.value
)

// ========== 方法 ==========

function blankState(): QuestionState {
  return { selected: null, input: '', submitted: false, correct: false }
}

/** 某道题的作答展示文本（选项题取选项文字，输入题取原始输入） */
function selectedTextOf(exercise: Exercise, state: QuestionState): string {
  if (isInputExerciseType(exercise.type)) return state.input
  return exercise.options?.[state.selected ?? -1] ?? ''
}

function isQuestionSubmitted(index: number): boolean {
  return questionStates.value[index]?.submitted ?? false
}

function isQuestionCorrect(index: number): boolean {
  const state = questionStates.value[index]
  return !!state?.submitted && state.correct
}

function isQuestionWrong(index: number): boolean {
  const state = questionStates.value[index]
  return !!state?.submitted && !state.correct
}

/** 把当前题的工作状态写回 questionStates */
function saveCurrentState(): void {
  const state = questionStates.value[currentIndex.value]
  if (!state) return
  state.selected = selectedAnswer.value
  state.input = userInput.value
  state.submitted = showAnswer.value
  state.correct = showAnswer.value && isCorrect.value
}

/** 从 questionStates 恢复某题的工作状态 */
function restoreState(index: number): void {
  const state = questionStates.value[index]
  if (!state) return
  selectedAnswer.value = state.selected
  userInput.value = state.input
  showAnswer.value = state.submitted
  if (!state.submitted) focusInput()
}

/** 输入题作答时自动聚焦输入框 */
function focusInput() {
  const ex = exerciseList.value[currentIndex.value]
  if (!ex || !isInputExerciseType(ex.type)) return
  nextTick(() => inputRef.value?.focus())
}

/** 开始一组练习：重置全部作答状态并启动计时 */
function beginQuiz(exercises: Exercise[]) {
  if (timerInterval) {
    clearInterval(timerInterval)
    timerInterval = null
  }

  exerciseList.value = exercises
  currentIndex.value = 0
  selectedAnswer.value = null
  userInput.value = ''
  showAnswer.value = false
  correctCount.value = 0
  questionStates.value = exercises.map(() => blankState())
  answerSheetOpen.value = false
  reviewFilter.value = 'all'
  startTime.value = Date.now()
  elapsedTime.value = 0
  mode.value = 'quiz'

  focusInput()

  timerInterval = setInterval(() => {
    elapsedTime.value = Math.floor((Date.now() - startTime.value) / 1000)
  }, 1000)
}

function startExercise() {
  let exercises = getExercisesByLevelAndType(
    settings.value.level,
    settings.value.type
  )

  if (exercises.length === 0) return

  exercises = shuffleExercises(exercises)

  if (settings.value.count > 0) {
    exercises = exercises.slice(0, settings.value.count)
  }

  beginQuiz(exercises)
}

function startWrongExercise() {
  const wrongIds = getWrongList()
  if (wrongIds.length === 0) return

  const exercises = wrongIds
    .map((id) => getExerciseById(id))
    .filter((ex): ex is Exercise => ex !== undefined)

  if (exercises.length === 0) return

  beginQuiz(shuffleExercises(exercises))
}

function selectAnswer(index: number) {
  if (showAnswer.value) return
  selectedAnswer.value = index
}

function submitAnswer() {
  const exercise = currentExercise.value
  if (!exercise || showAnswer.value || !hasUserAnswer.value) return

  const isRight = isCorrect.value

  showAnswer.value = true

  const state = questionStates.value[currentIndex.value]
  if (state) {
    state.selected = selectedAnswer.value
    state.input = userInput.value
    state.submitted = true
    state.correct = isRight
  }

  if (isRight) {
    correctCount.value++
  }

  // 记录到错题本（异步保存，不阻塞 UI）
  recordAnswer(exercise.id, isRight).catch((e) => console.error('[exercise] record error:', e))
}

function nextQuestion() {
  saveCurrentState()

  if (isLast.value) {
    finishExercise()
  } else {
    currentIndex.value++
    restoreState(currentIndex.value)
  }
}

/** 答题卡跳题 */
function jumpTo(index: number) {
  if (index < 0 || index >= exerciseList.value.length || index === currentIndex.value) return
  saveCurrentState()
  currentIndex.value = index
  restoreState(index)
}

function finishExercise() {
  saveCurrentState()

  if (timerInterval) {
    clearInterval(timerInterval)
    timerInterval = null
  }

  // 保存练习记录（异步，不阻塞 UI）
  saveSession({
    date: new Date().toISOString(),
    total: exerciseList.value.length,
    correct: correctCount.value,
    duration: elapsedTime.value,
    level: settings.value.level,
    type: settings.value.type,
  })

  mode.value = 'result'
}

function goWrongBook() {
  router.push('/exercise/wrong')
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

// ========== 生命周期 ==========

onMounted(() => {
  // 从错题本页「重练全部」跳过来时，自动开始错题重练。
  // initExercise 同步部分会先读 localStorage，不必等网络返回（本地镜像与错题本双写）。
  if (route.query.wrong === 'all') {
    initExercise()
    startWrongExercise()
    router.replace({ path: '/exercise' })
  }
})

onUnmounted(() => {
  if (timerInterval) {
    clearInterval(timerInterval)
  }
})
</script>

<style scoped lang="scss">
@use "sass:color";

$primary: #a3c1ad;
$primary-dark: color.adjust($primary, $lightness: -10%);
$text-main: #2c3e50;
$bg-glass: rgba(255, 255, 255, 0.75);
$shadow: 0 8px 24px rgba(0, 0, 0, 0.1);

.container {
  max-width: 640px;
  margin: 0 auto;
  padding: 24px 16px;
}

.title {
  text-align: center;
  margin-bottom: 16px;
  font-size: 28px;
}

.notice-banner {
  background: rgba(255, 217, 61, 0.15);
  border: 1px solid rgba(255, 217, 61, 0.3);
  border-radius: 10px;
  padding: 10px 16px;
  text-align: center;
  font-size: 13px;
  margin-bottom: 20px;
  max-width: 560px;
  margin-left: auto;
  margin-right: auto;
}

// ========== 设置页 ==========

.setup-card {
  background: $bg-glass;
  backdrop-filter: blur(10px);
  border-radius: 16px;
  padding: 24px;
  box-shadow: $shadow;
  margin-bottom: 16px;
}

.setup-item {
  margin-bottom: 20px;

  label {
    display: block;
    font-size: 15px;
    font-weight: 600;
    margin-bottom: 10px;
    opacity: 0.8;
  }
}

.option-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  button {
    padding: 8px 16px;
    border-radius: 999px;
    border: 1px solid rgba(0, 0, 0, 0.1);
    background: rgba(255, 255, 255, 0.5);
    cursor: pointer;
    font-size: 14px;
    transition: all 0.2s ease;

    &:hover {
      background: rgba(255, 255, 255, 0.8);
    }

    &.active {
      background: $primary;
      color: white;
      border-color: $primary;
      box-shadow: 0 2px 8px rgba(163, 193, 173, 0.4);
    }
  }

  // 占位题型：未来开放
  .option-disabled {
    opacity: 0.35;
    border-style: dashed;
    cursor: not-allowed;

    &:hover {
      background: rgba(255, 255, 255, 0.5);
    }
  }
}

.setup-info {
  text-align: center;
  padding: 12px;
  background: rgba(0, 0, 0, 0.03);
  border-radius: 10px;
  margin-bottom: 16px;
  font-size: 14px;
}

.empty-hint {
  text-align: center;
  font-size: 13px;
  color: #b06a1f;
  background: rgba(255, 217, 61, 0.15);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 16px;
  line-height: 1.5;
}

.wrong-book {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.btn-wrong {
  padding: 12px 24px;
  border-radius: 999px;
  border: none;
  background: #ff6b6b;
  color: white;
  cursor: pointer;
  font-size: 15px;
  box-shadow: 0 4px 12px rgba(255, 107, 107, 0.3);
  transition: all 0.2s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(255, 107, 107, 0.4);
  }
}

// ========== 按钮 ==========

.btn-primary {
  width: 100%;
  padding: 14px 24px;
  border-radius: 999px;
  border: none;
  cursor: pointer;
  font-size: 16px;
  background: linear-gradient(135deg, color.adjust($primary, $lightness: 6%), $primary-dark);
  color: $text-main;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
  transition: all 0.2s ease;

  &:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.btn-secondary {
  padding: 12px 24px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  background: $bg-glass;
  backdrop-filter: blur(10px);
  cursor: pointer;
  font-size: 15px;
  transition: all 0.2s ease;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  }
}

.btn-back {
  background: transparent;
  border: none;
  color: $text-main;
  cursor: pointer;
  font-size: 14px;
  padding: 8px 0;
  opacity: 0.7;

  &:hover {
    opacity: 1;
  }
}

// ========== 答题模式 ==========

.quiz-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.quiz-progress {
  font-size: 14px;
  opacity: 0.6;
}

.quiz-timer {
  font-size: 14px;
  font-family: monospace;
  opacity: 0.7;
}

.progress-bar {
  height: 6px;
  background: rgba(0, 0, 0, 0.06);
  border-radius: 999px;
  margin-bottom: 20px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, $primary, $primary-dark);
  border-radius: 999px;
  transition: width 0.3s ease;
}

// ========== 答题卡 ==========

.answer-sheet {
  margin-bottom: 16px;
}

.answer-sheet-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: $bg-glass;
  cursor: pointer;
  font-size: 14px;
  color: $text-main;

  .answer-sheet-count {
    margin-left: auto;
    font-size: 13px;
    opacity: 0.65;
  }

  .answer-sheet-arrow {
    font-size: 11px;
    opacity: 0.5;
  }
}

.answer-sheet-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(40px, 1fr));
  gap: 8px;
  margin-top: 10px;
  padding: 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.55);
}

.sheet-cell {
  height: 40px;
  border-radius: 10px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  background: rgba(255, 255, 255, 0.7);
  color: $text-main;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.15s ease;

  &:hover {
    border-color: $primary;
  }

  &.unanswered {
    background: rgba(0, 0, 0, 0.04);
    opacity: 0.7;
  }

  &.correct {
    background: rgba(107, 203, 119, 0.2);
    border-color: #6bcb77;
  }

  &.wrong {
    background: rgba(255, 107, 107, 0.2);
    border-color: #ff6b6b;
  }

  &.current {
    box-shadow: 0 0 0 2px $primary;
    font-weight: bold;
  }
}

.question-card {
  background: $bg-glass;
  backdrop-filter: blur(10px);
  border-radius: 16px;
  padding: 24px;
  margin-bottom: 20px;
  box-shadow: $shadow;
}

.question-type {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(163, 193, 173, 0.25);
  font-size: 13px;
  margin-bottom: 12px;
}

.question-text {
  font-size: 18px;
  line-height: 1.6;
  margin-bottom: 20px;
  white-space: pre-line;
}

.options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

// ========== 输入作答（语法词填空 / 读音练习） ==========

.answer-input {
  input {
    width: 100%;
    padding: 14px 16px;
    border-radius: 12px;
    border: 1px solid rgba(0, 0, 0, 0.12);
    background: rgba(255, 255, 255, 0.7);
    font-size: 18px;
    letter-spacing: 0.05em;
    outline: none;
    box-sizing: border-box;
    transition: border-color 0.2s ease;

    &:focus {
      border-color: $primary;
      background: rgba(255, 255, 255, 0.95);
    }

    &:disabled {
      background: rgba(0, 0, 0, 0.03);
      color: $text-main;
      cursor: not-allowed;
    }
  }
}

.input-hint {
  font-size: 12px;
  opacity: 0.5;
  margin-top: 8px;
}

.correct-answer {
  font-size: 15px;
  margin-bottom: 12px;

  strong {
    color: $primary-dark;
    font-size: 17px;
  }
}

.your-answer {
  opacity: 0.6;
}

.option-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 12px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  text-align: left;
  transition: all 0.2s ease;

  &:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.8);
    transform: translateX(4px);
  }

  &.selected {
    border-color: $primary;
    background: rgba(163, 193, 173, 0.15);
  }

  &.correct {
    border-color: #6bcb77;
    background: rgba(107, 203, 119, 0.15);
  }

  &.wrong {
    border-color: #ff6b6b;
    background: rgba(255, 107, 107, 0.15);
  }

  &:disabled {
    cursor: default;
  }
}

.option-label {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.06);
  font-size: 13px;
  font-weight: bold;
  flex-shrink: 0;
}

.option-text {
  font-size: 15px;
  line-height: 1.4;
}

// ========== 答案解析 ==========

.answer-section {
  background: $bg-glass;
  backdrop-filter: blur(10px);
  border-radius: 16px;
  padding: 20px;
  box-shadow: $shadow;
  margin-bottom: 16px;

  .answer-result {
    text-align: center;
    font-size: 20px;
    font-weight: bold;
    margin-bottom: 12px;

    &.correct {
      color: #6bcb77;
    }

    &.wrong {
      color: #ff6b6b;
    }
  }

  .explanation {
    font-size: 14px;
    line-height: 1.6;
    margin-bottom: 16px;
    padding: 12px;
    background: rgba(0, 0, 0, 0.03);
    border-radius: 10px;
  }
}

// ========== 结果页 ==========

.result-mode {
  text-align: center;
  padding: 20px 0;

  h2 {
    margin-bottom: 24px;
  }
}

.result-score {
  background: $bg-glass;
  backdrop-filter: blur(10px);
  border-radius: 16px;
  padding: 32px;
  margin-bottom: 24px;
  box-shadow: $shadow;

  .score-number {
    font-size: 56px;
    font-weight: bold;
    color: $primary-dark;
    margin-bottom: 8px;
  }

  .score-detail {
    font-size: 16px;
    opacity: 0.8;
    margin-bottom: 8px;
  }

  .score-time {
    font-size: 14px;
    opacity: 0.6;
  }
}

.review-toolbar {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 16px;

  button {
    padding: 7px 16px;
    border-radius: 999px;
    border: 1px solid rgba(0, 0, 0, 0.1);
    background: rgba(255, 255, 255, 0.55);
    color: $text-main;
    font-size: 13px;
    cursor: pointer;
    transition: all 0.2s ease;

    &.active {
      background: $primary;
      color: white;
      border-color: $primary;
    }
  }
}

.review-list {
  text-align: left;
  margin-bottom: 24px;
}

.review-item {
  background: $bg-glass;
  backdrop-filter: blur(10px);
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  border-left: 4px solid transparent;

  &.correct {
    border-left-color: #6bcb77;
  }

  &.wrong {
    border-left-color: #ff6b6b;
  }

  &.unanswered {
    border-left-color: #c9c9c9;
    opacity: 0.75;
  }

  .review-question {
    font-size: 15px;
    margin-bottom: 8px;
    line-height: 1.5;
  }

  .review-index {
    font-weight: 600;
    margin-right: 4px;
  }

  .review-status {
    margin-right: 4px;
  }

  .review-answer {
    color: $primary-dark;
    font-weight: 500;
    margin-bottom: 4px;
    font-size: 14px;
  }

  .review-explanation {
    font-size: 13px;
    opacity: 0.7;
    line-height: 1.5;
    margin-top: 6px;
    padding-top: 6px;
    border-top: 1px dashed rgba(0, 0, 0, 0.1);
  }
}

.review-empty {
  text-align: center;
  font-size: 14px;
  opacity: 0.6;
  margin-bottom: 24px;
}

.perfect {
  font-size: 20px;
  margin-bottom: 24px;
}

.result-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

// ========== 响应式 ==========

@media (min-width: 600px) {
  .result-actions {
    flex-direction: row;
    justify-content: center;

    .btn-primary,
    .btn-secondary {
      width: auto;
      min-width: 160px;
    }
  }
}
</style>
