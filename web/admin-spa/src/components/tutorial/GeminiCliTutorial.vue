<template>
  <div class="tutorial-section">
    <!-- 第一步：安装 Node.js -->
    <NodeInstallTutorial :platform="platform" :step-number="1" tool-name="Gemini CLI" />

    <!-- 第二步：配置环境变量 -->
    <div class="mb-4 sm:mb-10 sm:mb-6">
      <h4
        class="mb-3 flex items-center text-lg font-semibold text-gray-800 dark:text-gray-300 sm:mb-4 sm:text-xl"
      >
        <span
          class="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-green-500 text-xs font-bold text-white sm:mr-3 sm:h-8 sm:w-8 sm:text-sm"
          >2</span
        >
        {{ t('tutorial.gemini.envTitle') }}
      </h4>
      <p class="mb-3 text-sm text-gray-700 dark:text-gray-300 sm:mb-4 sm:text-base">
        {{ t('tutorial.gemini.envDesc') }}
      </p>

      <div class="space-y-4">
        <!-- Windows -->
        <template v-if="platform === 'windows'">
          <div
            class="rounded-lg border border-green-200 bg-white p-3 dark:border-green-700 dark:bg-gray-800 sm:p-4"
          >
            <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
              {{ t('tutorial.gemini.powershellTitle') }}
            </h6>
            <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
              {{ t('tutorial.shared.runInPowershell') }}
            </p>
            <div
              class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
            >
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.psTempBase }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.psTempKey }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.psTempModel }}</div>
            </div>
            <p class="mt-2 text-xs text-yellow-700 dark:text-yellow-400">
              {{ t('tutorial.gemini.sameKeyTip') }}
            </p>
          </div>

          <div
            class="rounded-lg border border-green-200 bg-white p-3 dark:border-green-700 dark:bg-gray-800 sm:p-4"
          >
            <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
              {{ t('tutorial.gemini.powershellPermanent') }}
            </h6>
            <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
              {{ t('tutorial.shared.runInPowershell') }}
            </p>
            <div
              class="mb-3 overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
            >
              <div class="mb-2"># {{ t('tutorial.shared.userEnvComment') }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.psUserBase }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.psUserKey }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.psUserModel }}</div>
            </div>
            <p class="mt-2 text-xs text-blue-700 dark:text-blue-300">
              {{ t('tutorial.shared.reopenPowershell') }}
            </p>
          </div>
        </template>

        <!-- macOS / Linux -->
        <template v-else>
          <div
            class="rounded-lg border border-green-200 bg-white p-3 dark:border-green-700 dark:bg-gray-800 sm:p-4"
          >
            <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
              {{ t('tutorial.gemini.tempTitle') }}
            </h6>
            <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
              {{ t('tutorial.shared.runInTerminal') }}
            </p>
            <div
              class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
            >
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.exportBase }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.exportKey }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.exportModel }}</div>
            </div>
            <p class="mt-2 text-xs text-yellow-700 dark:text-yellow-400">
              {{ t('tutorial.gemini.sameKeyTip') }}
            </p>
          </div>

          <div
            class="rounded-lg border border-green-200 bg-white p-3 dark:border-green-700 dark:bg-gray-800 sm:p-4"
          >
            <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
              {{ t('tutorial.gemini.permanentTitle') }}
            </h6>
            <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
              {{ t('tutorial.shared.addToShellConfig', { file: shellRc }) }}
            </p>
            <div
              class="mb-3 overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
            >
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.exportBase }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.exportKey }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ envCommands.exportModel }}</div>
            </div>
            <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
              {{ t('tutorial.shared.thenRun') }}
            </p>
            <div
              class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
            >
              <div class="whitespace-nowrap text-gray-300">{{ sourceCommand }}</div>
            </div>
          </div>
        </template>

        <!-- 验证 -->
        <div
          class="rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-500/40 dark:bg-green-950/30 sm:p-4"
        >
          <h6 class="mb-2 font-medium text-green-800 dark:text-green-300">
            {{ t('tutorial.gemini.verifyTitle') }}
          </h6>
          <p class="mb-3 text-sm text-green-700 dark:text-green-300">
            {{
              platform === 'windows'
                ? t('tutorial.shared.verifyInPowershell')
                : t('tutorial.shared.verifyInTerminal')
            }}
          </p>
          <div
            class="space-y-1 overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
          >
            <template v-if="platform === 'windows'">
              <div class="whitespace-nowrap text-gray-300">{{ CMD.echoWinBase }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ CMD.echoWinKey }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ CMD.echoWinModel }}</div>
            </template>
            <template v-else>
              <div class="whitespace-nowrap text-gray-300">{{ CMD.echoBase }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ CMD.echoKey }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ CMD.echoModel }}</div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTutorialUrls } from '@/utils/useTutorialUrls'
import NodeInstallTutorial from './NodeInstallTutorial.vue'

const props = defineProps({
  platform: {
    type: String,
    required: true,
    validator: (value) => ['windows', 'macos', 'linux'].includes(value)
  }
})

const { t } = useI18n()
const { geminiBaseUrl } = useTutorialUrls()

const shellRc = computed(() => (props.platform === 'macos' ? '~/.zshrc' : '~/.bashrc'))
const sourceCommand = computed(() => `source ${shellRc.value}`)
// Commands and values that are typed or copied as is: never translated
const MODEL = 'gemini-2.5-pro'
const CMD = {
  echoWinBase: 'echo $env:GOOGLE_GEMINI_BASE_URL',
  echoWinKey: 'echo $env:GEMINI_API_KEY',
  echoWinModel: 'echo $env:GEMINI_MODEL',
  echoBase: 'echo $GOOGLE_GEMINI_BASE_URL',
  echoKey: 'echo $GEMINI_API_KEY',
  echoModel: 'echo $GEMINI_MODEL'
}
const USER_TARGET = '[System.EnvironmentVariableTarget]::User'
// Only the API key placeholder is translated
const envCommands = computed(() => {
  const url = geminiBaseUrl.value
  const key = t('tutorial.shared.yourApiKey')
  const setUser = (name, value) =>
    `[System.Environment]::SetEnvironmentVariable("${name}", "${value}", ${USER_TARGET})`
  return {
    psTempBase: `$env:GOOGLE_GEMINI_BASE_URL = "${url}"`,
    psTempKey: `$env:GEMINI_API_KEY = "${key}"`,
    psTempModel: `$env:GEMINI_MODEL = "${MODEL}"`,
    psUserBase: setUser('GOOGLE_GEMINI_BASE_URL', url),
    psUserKey: setUser('GEMINI_API_KEY', key),
    psUserModel: setUser('GEMINI_MODEL', MODEL),
    exportBase: `export GOOGLE_GEMINI_BASE_URL="${url}"`,
    exportKey: `export GEMINI_API_KEY="${key}"`,
    exportModel: `export GEMINI_MODEL="${MODEL}"`
  }
})
</script>
