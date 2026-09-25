<template>
  <div class="container">
    <h1 class="title">注销账户</h1>

    <div class="card">
      <h2 class="card-title danger-title">⚠️ 这是永久操作，无法撤销</h2>

      <p class="lead">注销后，以下数据会被<strong>立即从服务器永久删除</strong>，我们无法为你恢复：</p>
      <ul class="danger-list">
        <li>背单词进度与掌握记录</li>
        <li>错题本</li>
        <li>练习历史</li>
        <li>学习统计</li>
      </ul>

      <p class="note">另外请注意：</p>
      <ul class="danger-list">
        <li>你的用户名会被<strong>立即释放</strong>，可能被他人注册</li>
        <li>如果是微信登录创建的账号，重新登录会得到一个<strong>全新的空账号</strong>，不是恢复原账号</li>
        <li>本机缓存的学习数据会在各设备下次访问时清除，本页面无法远程清理其他设备</li>
      </ul>
    </div>

    <div class="card">
      <h2 class="card-title">确认注销</h2>
      <p class="hint">请输入当前账号（{{ user?.username }}）的密码以确认。</p>

      <form @submit.prevent="handleDelete">
        <div class="form-group">
          <label>当前密码</label>
          <PasswordInput v-model="password" autocomplete="current-password" />
        </div>

        <p v-if="error" class="msg err">{{ error }}</p>

        <button type="submit" class="btn-solid-danger" :disabled="!canSubmit">
          {{ loading ? '注销中...' : '永久删除我的账号' }}
        </button>
      </form>

      <router-link to="/user" class="cancel-link">取消，返回用户中心</router-link>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { api, setToken, setUser, getUser } from '../api/client'
import { resetAllProgress, resetSRSInit } from '../composables/useSRS'
import { resetAllExerciseProgress, resetExerciseInit } from '../composables/useExerciseProgress'
import PasswordInput from '../components/PasswordInput.vue'

const router = useRouter()
const user = computed(() => getUser())

const password = ref('')
const error = ref('')
const loading = ref(false)
const canSubmit = computed(() => !!password.value && !loading.value)

async function handleDelete() {
  if (!canSubmit.value) return

  error.value = ''
  loading.value = true

  try {
    await api.post<{ ok: boolean }>('/auth/delete-account', { password: password.value })
  } catch (e: any) {
    // 410 = token 签名有效但账号已不存在（例如在别处已注销过），当成功处理并收尾；
    // 客户端在 401/410 时已顺手清掉本地凭证（见 api/client.ts）。
    // 其余情况（密码错 400 等）留在页面上报错，不要把用户踢下线。
    if (e.status !== 410) {
      error.value = e.message || '注销失败'
      loading.value = false
      return
    }
  }

  await finishDeletion()
}

/**
 * 注销成功后的收尾。顺序错了会留下脏数据。
 */
async function finishDeletion() {
  // ① 必须先清 token：下面两个 reset 内部都是 `if (getToken()) await api.put(...)`，
  //    token 还在的话会拿**已删除账号**的 token 推空载荷，白挨一次 410。
  //    清掉之后它们就退化成纯粹的本地清理（内存 + srs-progress / srs-stats /
  //    exercise-wrong / exercise-history 四个键），正好复用，不必手写。
  setToken(null)
  setUser(null)

  // ② 不能省：服务端数据删了，localStorage 里的进度镜像还在。不清的话学生注销后
  //    立刻注册新号，initSRS 的合并逻辑会把旧进度当成「本机有服务端没有的条目」
  //    补推给新账号，等于注销没删干净。
  await Promise.all([resetAllProgress(), resetAllExerciseProgress()])

  // ③ 不能省：复位初始化标志（纯本地，不发请求）。否则新号登录后不会再拉服务端。
  //    这里**不要**像 UserCenter.handleLogout 那样再调 initSRS()/initExercise()。
  resetSRSInit()
  resetExerciseInit()

  router.push('/')
}
</script>

<style scoped lang="scss">
@use "sass:color";

$primary: #a3c1ad;
$danger: #ff6b6b;
$bg-glass: rgba(255, 255, 255, 0.75);

.container {
  max-width: 560px;
  margin: 0 auto;
  padding: 32px 16px 60px;
}

.title {
  font-size: 24px;
  margin-bottom: 20px;
  text-align: center;
}

.card {
  background: $bg-glass;
  backdrop-filter: blur(10px);
  border-radius: 16px;
  padding: 24px;
  margin-bottom: 16px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 16px;
  opacity: 0.8;
}

.danger-title {
  color: $danger;
  opacity: 1;
}

.lead {
  font-size: 14px;
  line-height: 1.7;
  margin-bottom: 12px;
}

.note {
  font-size: 14px;
  line-height: 1.7;
  margin: 16px 0 12px;
}

.danger-list {
  margin: 0;
  padding-left: 20px;

  li {
    font-size: 14px;
    line-height: 1.9;
  }
}

.form-group {
  margin-bottom: 18px;

  label {
    display: block;
    font-size: 14px;
    font-weight: 500;
    margin-bottom: 6px;
    opacity: 0.7;
  }
}

.hint {
  font-size: 12px;
  opacity: 0.45;
  margin-bottom: 14px;
  line-height: 1.4;
}

.msg {
  font-size: 13px;
  margin-bottom: 14px;
  text-align: center;

  &.err {
    color: $danger;
  }
}

// 注销是这里唯一的主操作，用实心红以区别于用户中心里那个描边的「退出登录」
.btn-solid-danger {
  width: 100%;
  padding: 13px 24px;
  border-radius: 999px;
  border: none;
  cursor: pointer;
  font-size: 15px;
  font-weight: 500;
  background: linear-gradient(135deg, color.adjust($danger, $lightness: 4%), color.adjust($danger, $lightness: -8%));
  color: #fff;
  box-shadow: 0 4px 14px rgba(255, 107, 107, 0.28);
  transition: all 0.2s ease;

  &:hover:not(:disabled) {
    transform: translateY(-2px);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.cancel-link {
  display: block;
  text-align: center;
  margin-top: 16px;
  font-size: 14px;
  opacity: 0.6;
  color: inherit;
  text-decoration: none;

  &:hover {
    text-decoration: underline;
  }
}
</style>
