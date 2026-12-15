<template>
  <div class="tutorial-section">
    <!-- 第一步：安装 Node.js -->
    <NodeInstallTutorial :platform="platform" :step-number="1" tool-name="Droid CLI" />

    <!-- 第二步：配置 Droid CLI -->
    <div class="mb-4 sm:mb-10 sm:mb-6">
      <h4
        class="mb-3 flex items-center text-lg font-semibold text-gray-800 dark:text-gray-300 sm:mb-4 sm:text-xl"
      >
        <span
          class="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-xs font-bold text-white sm:mr-3 sm:h-8 sm:w-8 sm:text-sm"
          >2</span
        >
        {{ t('tutorial.droid.title') }}
      </h4>
      <i18n-t
        class="mb-3 text-sm text-gray-700 dark:text-gray-300 sm:mb-4 sm:text-base"
        :keypath="
          platform === 'windows' ? 'tutorial.droid.configWindows' : 'tutorial.droid.configUnix'
        "
        scope="global"
        tag="p"
      >
        <template #path>
          <code class="rounded bg-gray-100 px-1 dark:bg-gray-800">{{ CONFIG_PATH }}</code>
        </template>
        <template #file>
          <code class="break-words rounded bg-gray-100 px-1 dark:bg-gray-800">{{
            windowsConfigPath
          }}</code>
        </template>
        <template #command>
          <code class="rounded bg-gray-100 px-1 dark:bg-gray-800">{{ `vim ${CONFIG_PATH}` }}</code>
        </template>
      </i18n-t>
      <div
        class="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-500/40 dark:bg-blue-950/30 sm:p-4"
      >
        <h6 class="mb-2 text-sm font-medium text-blue-800 dark:text-blue-200 sm:text-base">
          {{ t('tutorial.droid.exampleTitle') }}
        </h6>
        <p class="mb-3 text-sm text-blue-700 dark:text-blue-200">
          {{ t('tutorial.droid.exampleDesc') }}
        </p>
        <div
          class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
        >
          <div
            v-for="(line, index) in droidCliConfigLines"
            :key="line + index"
            class="whitespace-pre text-gray-300"
          >
            {{ line }}
          </div>
        </div>
        <p class="mt-3 text-xs text-blue-700 dark:text-blue-200 sm:text-sm">
          {{ t('tutorial.droid.tip') }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTutorialUrls } from '@/utils/useTutorialUrls'
import NodeInstallTutorial from './NodeInstallTutorial.vue'

defineProps({
  platform: {
    type: String,
    required: true,
    validator: (value) => ['windows', 'macos', 'linux'].includes(value)
  }
})

const { t } = useI18n()
const { droidClaudeBaseUrl, droidOpenaiBaseUrl } = useTutorialUrls()

const CONFIG_PATH = '~/.factory/config.json'
const windowsConfigPath = computed(
  () => `C:\\Users\\${t('tutorial.shared.yourUsername')}\\.factory\\config.json`
)

const droidCliConfigLines = computed(() => [
  '{',
  '  "custom_models": [',
  '    {',
  '      "model_display_name": "Sonnet 4.5 [crs]",',
  '      "model": "claude-sonnet-4-5-20250929",',
  `      "base_url": "${droidClaudeBaseUrl.value}",`,
  `      "api_key": "${t('tutorial.shared.yourApiKey')}",`,
  '      "provider": "anthropic",',
  '      "max_tokens": 8192',
  '    },',
  '    {',
  '      "model_display_name": "GPT5.5 [crs]",',
  '      "model": "gpt-5.5",',
  `      "base_url": "${droidOpenaiBaseUrl.value}",`,
  `      "api_key": "${t('tutorial.shared.yourApiKey')}",`,
  '      "provider": "openai",',
  '      "max_tokens": 16384',
  '    }',
  '  ]',
  '}'
])
</script>
