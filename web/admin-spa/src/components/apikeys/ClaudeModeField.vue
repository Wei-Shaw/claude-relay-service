<template>
  <fieldset>
    <legend class="mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300">
      {{ t('apikeys.components.form.claudeMode.label') }}
    </legend>
    <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <label
        v-for="mode in MODES"
        :key="mode"
        :class="[
          'flex cursor-pointer gap-2 rounded-lg border p-3 transition-colors',
          modelValue === mode
            ? 'border-blue-500 bg-blue-50 dark:border-blue-400 dark:bg-blue-900/30'
            : 'border-gray-300 bg-white hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:hover:bg-gray-700'
        ]"
      >
        <input
          :checked="modelValue === mode"
          class="mt-0.5 text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700"
          name="claude-mode"
          type="radio"
          :value="mode"
          @change="$emit('update:modelValue', mode)"
        />
        <span>
          <span class="block text-sm font-medium text-gray-900 dark:text-gray-100">
            {{ t(`apikeys.components.form.claudeMode.${mode}.label`) }}
          </span>
          <span class="mt-1 block text-xs text-gray-500 dark:text-gray-400">
            {{ t(`apikeys.components.form.claudeMode.${mode}.hint`) }}
          </span>
        </span>
      </label>
    </div>
  </fieldset>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

// direct = 现有行为（默认）；sdk = 由 claude-sdk 账户通过官方 CLI 处理
defineProps({ modelValue: { type: String, default: 'direct' } })
defineEmits(['update:modelValue'])
const { t } = useI18n()

const MODES = ['direct', 'sdk']
</script>
