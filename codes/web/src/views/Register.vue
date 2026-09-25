<template>
  <div class="container">
    <div class="auth-card">
      <h1 class="title">创建账号</h1>
      <p class="subtitle">注册后开始你的日语学习之旅</p>

      <form @submit.prevent="handleRegister">
        <div class="form-group">
          <label>用户名</label>
          <input v-model="username" type="text" placeholder="请输入用户名" autocomplete="username" />
          <!-- 说明放在框下方：写进 placeholder 会被输入框截断，灰字还容易被当成已填好的值 -->
          <p class="hint">{{ USERNAME_HINT }}</p>
          <p v-if="username && usernameError" class="field-error">{{ usernameError }}</p>
        </div>
        <div class="form-group">
          <label>密码</label>
          <PasswordInput v-model="password" placeholder="请输入密码" autocomplete="new-password" />
          <p class="hint">{{ PASSWORD_HINT }}</p>
          <p v-if="password && passwordError" class="field-error">{{ passwordError }}</p>
        </div>
        <div class="form-group">
          <label>确认密码</label>
          <PasswordInput v-model="confirmPassword" placeholder="再输入一次密码" autocomplete="new-password" />
          <p v-if="confirmError" class="field-error">{{ confirmError }}</p>
        </div>

        <div v-if="error" class="error-msg">{{ error }}</div>
        <div v-if="success" class="success-msg">{{ success }}</div>

        <button type="submit" class="btn-primary" :disabled="loading">
          {{ loading ? '注册中...' : '注册' }}
        </button>
      </form>

      <p class="switch-link">
        已有账号？<router-link to="/login">登录</router-link>
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { api, setToken, setUser, type UserInfo } from '../api/client'
import {
  validateUsername,
  validatePassword,
  USERNAME_HINT,
  PASSWORD_HINT,
} from '../utils/validation'
import PasswordInput from '../components/PasswordInput.vue'

const router = useRouter()
const username = ref('')
const password = ref('')
const confirmPassword = ref('')
const error = ref('')
const success = ref('')
const loading = ref(false)

// 即时校验：与后端 server/src/validation.ts 同一套规则
const usernameError = computed(() =>
  username.value ? validateUsername(username.value) : null
)
const passwordError = computed(() =>
  password.value ? validatePassword(password.value) : null
)
const confirmError = computed(() =>
  confirmPassword.value && password.value && confirmPassword.value !== password.value
    ? '两次密码不一致'
    : null
)

async function handleRegister() {
  error.value = ''
  success.value = ''

  const usernameErr = validateUsername(username.value)
  if (usernameErr) {
    error.value = usernameErr
    return
  }
  const passwordErr = validatePassword(password.value)
  if (passwordErr) {
    error.value = passwordErr
    return
  }
  if (password.value !== confirmPassword.value) {
    error.value = '两次密码不一致'
    return
  }

  loading.value = true
  try {
    const data = await api.post<{ token: string; user: UserInfo }>('/auth/register', {
      username: username.value,
      password: password.value,
    })
    setToken(data.token)
    setUser(data.user)
    success.value = '注册成功！正在跳转...'
    setTimeout(() => router.push('/word'), 800)
  } catch (e: any) {
    error.value = e.message || '注册失败'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped lang="scss">
// reuse same styles as Login.vue
@use "sass:color";

$primary: #a3c1ad;
$primary-dark: color.adjust($primary, $lightness: -10%);

.container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 80vh;
  padding: 24px;
}

.auth-card {
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(10px);
  border-radius: 16px;
  padding: 40px 32px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  width: 100%;
  max-width: 400px;
}

.title {
  text-align: center;
  font-size: 28px;
  margin-bottom: 4px;
}

.subtitle {
  text-align: center;
  font-size: 14px;
  opacity: 0.6;
  margin-bottom: 28px;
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

  input {
    width: 100%;
    padding: 12px 14px;
    border-radius: 10px;
    border: 1px solid rgba(0, 0, 0, 0.1);
    background: rgba(255, 255, 255, 0.6);
    font-size: 15px;
    outline: none;
    box-sizing: border-box;

    &:focus {
      border-color: $primary;
    }
  }
}

.error-msg {
  color: #ff6b6b;
  font-size: 13px;
  margin-bottom: 14px;
  text-align: center;
}

.hint {
  font-size: 12px;
  opacity: 0.45;
  margin-top: 6px;
  line-height: 1.4;
}

.field-error {
  font-size: 12px;
  color: #ff6b6b;
  margin-top: 6px;
  line-height: 1.4;
}

.success-msg {
  color: #6bcb77;
  font-size: 13px;
  margin-bottom: 14px;
  text-align: center;
}

.btn-primary {
  width: 100%;
  padding: 13px 24px;
  border-radius: 999px;
  border: none;
  cursor: pointer;
  font-size: 16px;
  font-weight: 500;
  background: linear-gradient(135deg, color.adjust($primary, $lightness: 6%), $primary-dark);
  color: #2c3e50;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
  transition: all 0.2s ease;

  &:hover:not(:disabled) {
    transform: translateY(-2px);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
}

.switch-link {
  text-align: center;
  margin-top: 20px;
  font-size: 14px;
  opacity: 0.6;

  a {
    color: $primary-dark;
    text-decoration: none;
    font-weight: 500;

    &:hover {
      text-decoration: underline;
    }
  }
}
</style>
