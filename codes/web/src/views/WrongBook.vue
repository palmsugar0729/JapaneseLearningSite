<template>
  <div class="container">
    <div class="page-header">
      <button class="btn-back" @click="router.push('/exercise')">← 返回刷题</button>
      <h1 class="title">错题本</h1>
      <span class="count">{{ total }} 道</span>
    </div>

    <div v-if="total === 0" class="empty">
      还没有错题。去刷几道题，答错的会自动收进来。
    </div>

    <template v-else>
      <button class="btn-primary" @click="startAll">
        重练全部 ({{ total }})
      </button>

      <div v-for="group in groups" :key="group.level" class="level-group">
        <h2 class="level-title">
          {{ group.level }}
          <span class="group-count">{{ group.items.length }}</span>
        </h2>

        <div v-for="item in group.items" :key="item.exercise.id" class="wrong-item">
          <div class="wrong-question">{{ item.exercise.question }}</div>
          <div class="wrong-meta">
            <span class="type-tag">{{ typeLabel[item.exercise.type] }}</span>
            <span>正确答案：{{ correctAnswerText(item.exercise) }}</span>
          </div>
          <button class="btn-remove" @click="remove(item.exercise.id)">移出错题本</button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { Exercise, ExerciseType, JLPTLevel } from '../types/japanese'
import { getExerciseById } from '../api/exercise'
import { correctAnswerText } from '../utils/answer'
import {
  initExercise,
  getWrongList,
  removeFromWrong,
} from '../composables/useExerciseProgress'

const router = useRouter()
// 先用内存里的错题本渲染（SPA 内跳转时已有数据），onMounted 再从 localStorage/服务端刷新
const wrongIds = ref<string[]>(getWrongList())
const typeLabel: Record<ExerciseType, string> = {
  choice: '语法选择',
  translation: '翻译',
  fill: '语法词填空',
  reading: '读音练习',
}

const items = computed(() =>
  wrongIds.value
    .map((id) => getExerciseById(id))
    .filter((ex): ex is Exercise => ex !== undefined)
    .map((exercise) => ({ exercise }))
)

const total = computed(() => items.value.length)

const LEVELS: JLPTLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1']

const groups = computed(() =>
  LEVELS.map((level) => ({
    level,
    items: items.value.filter((item) => item.exercise.level === level),
  })).filter((group) => group.items.length > 0)
)

async function refresh() {
  // 先展示本地镜像，避免服务端请求慢/失败时页面空着
  wrongIds.value = getWrongList()
  await initExercise()
  wrongIds.value = getWrongList()
}

async function remove(id: string) {
  await removeFromWrong(id)
  wrongIds.value = getWrongList()
}

function startAll() {
  router.push({ path: '/exercise', query: { wrong: 'all' } })
}

onMounted(refresh)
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

.page-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;

  .title {
    font-size: 24px;
    margin: 0;
    flex: 1;
  }

  .count {
    font-size: 13px;
    opacity: 0.6;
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
  white-space: nowrap;

  &:hover {
    opacity: 1;
  }
}

.empty {
  text-align: center;
  padding: 40px 20px;
  border-radius: 16px;
  background: $bg-glass;
  box-shadow: $shadow;
  font-size: 15px;
  opacity: 0.75;
}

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
  margin-bottom: 24px;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);
  }
}

.level-group {
  margin-bottom: 24px;
}

.level-title {
  font-size: 17px;
  margin: 0 0 10px;
  display: flex;
  align-items: center;
  gap: 8px;

  .group-count {
    font-size: 12px;
    font-weight: normal;
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(163, 193, 173, 0.25);
    opacity: 0.8;
  }
}

.wrong-item {
  background: $bg-glass;
  backdrop-filter: blur(10px);
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 10px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.wrong-question {
  font-size: 15px;
  line-height: 1.5;
  margin-bottom: 8px;
}

.wrong-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: $primary-dark;
  margin-bottom: 10px;
}

.type-tag {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.05);
  color: $text-main;
  font-size: 12px;
  opacity: 0.75;
}

.btn-remove {
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255, 107, 107, 0.35);
  background: transparent;
  color: #d64545;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    background: rgba(255, 107, 107, 0.1);
  }
}
</style>
