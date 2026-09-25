<template>
  <div class="password-input">
    <input
      :id="id"
      :type="visible ? 'text' : 'password'"
      :value="modelValue"
      :placeholder="placeholder"
      :autocomplete="autocomplete"
      @input="handleInput"
    />
    <button
      type="button"
      class="eye"
      :title="visible ? '隐藏密码' : '显示密码'"
      :aria-label="visible ? '隐藏密码' : '显示密码'"
      :aria-pressed="visible"
      @click="visible = !visible"
    >
      {{ visible ? '🙈' : '👁' }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

/**
 * 带「小眼睛」的密码输入框。
 *
 * ⚠️ 组件内部的 <input> 拿不到父组件的 scoped 样式（Vue scoped CSS 只作用到子组件的
 *    根元素），所以这里的样式是自带的、不依赖父级 .form-group input。
 */
withDefaults(
  defineProps<{
    modelValue: string
    id?: string
    placeholder?: string
    autocomplete?: string
  }>(),
  {
    id: undefined,
    placeholder: undefined,
    autocomplete: undefined,
  }
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const visible = ref(false)

function handleInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value)
}
</script>

<style scoped lang="scss">
$primary: #a3c1ad;

.password-input {
  position: relative;

  input {
    width: 100%;
    // 右侧留出眼睛按钮的位置
    padding: 12px 44px 12px 14px;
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

.eye {
  position: absolute;
  right: 6px;
  // ⚠️ 不用 top:50% + translateY(-50%) 居中：global.scss 里有一条全局
  //    `button:active { transform: scale(0.8) }`，按下时会覆盖掉 translateY 让按钮跳位。
  //    改用 top/bottom + margin:auto，完全不依赖 transform。
  top: 0;
  bottom: 0;
  margin: auto;
  height: fit-content;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 6px;
  border: none;
  border-radius: 8px;
  background: transparent;
  font-size: 15px;
  line-height: 1;
  opacity: 0.5;
  cursor: pointer;
  transition: opacity 0.2s ease;

  &:hover {
    opacity: 0.85;
  }
}
</style>
