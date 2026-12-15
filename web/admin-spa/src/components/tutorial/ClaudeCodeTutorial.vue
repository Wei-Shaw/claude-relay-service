<template>
  <div class="tutorial-content">
    <!-- 第一步：安装 Node.js -->
    <NodeInstallTutorial :platform="platform" :step-number="1" tool-name="Claude Code" />

    <!-- 第二步：安装 Claude Code -->
    <div class="mb-4 sm:mb-10 sm:mb-6">
      <h4
        class="mb-3 flex items-center text-lg font-semibold text-gray-800 dark:text-gray-300 sm:mb-4 sm:text-xl"
      >
        <span
          class="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-green-500 text-xs font-bold text-white sm:mr-3 sm:h-8 sm:w-8 sm:text-sm"
          >2</span
        >
        {{ t('tutorial.claude.installTitle') }}
      </h4>

      <div
        class="mb-4 rounded-xl border border-green-100 bg-gradient-to-r from-green-50 to-emerald-50 p-4 dark:border-green-500/40 dark:from-green-950/30 dark:to-emerald-950/30 sm:mb-6 sm:p-6"
      >
        <h5
          class="mb-2 flex items-center text-base font-semibold text-gray-800 dark:text-gray-200 sm:mb-3 sm:text-lg"
        >
          <i class="fas fa-download mr-2 text-green-600" />
          {{ t('tutorial.claude.installTitle') }}
        </h5>
        <p class="mb-3 text-sm text-gray-700 dark:text-gray-300 sm:mb-4 sm:text-base">
          {{
            platform === 'windows'
              ? t('tutorial.claude.runCommandWindows')
              : t('tutorial.claude.runCommandUnix')
          }}
        </p>
        <div
          class="mb-4 overflow-x-auto rounded-lg bg-gray-900 p-3 font-mono text-xs text-green-400 sm:p-4 sm:text-sm"
        >
          <div class="mb-2"># {{ t('tutorial.claude.globalInstall') }}</div>
          <div class="whitespace-nowrap text-gray-300">
            {{ installCommand }}
          </div>
        </div>
        <p class="text-sm text-gray-600 dark:text-gray-400">
          {{ t('tutorial.claude.installDesc') }}
        </p>

        <div
          class="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-500/40 dark:bg-blue-950/30 sm:p-4"
        >
          <h6 class="mb-2 text-sm font-medium text-blue-800 dark:text-blue-300 sm:text-base">
            {{ t('tutorial.claude.tipsTitle') }}
          </h6>
          <ul class="space-y-1 text-xs text-blue-700 dark:text-blue-300 sm:text-sm">
            <template v-if="platform === 'windows'">
              <li>• {{ t('tutorial.claude.tipWindowsPowershell') }}</li>
              <li>• {{ t('tutorial.claude.tipWindowsAdmin') }}</li>
            </template>
            <template v-else-if="platform === 'macos'">
              <li>• {{ t('tutorial.claude.tipMacSudo') }}</li>
              <li>• {{ t('tutorial.claude.tipMacNvm') }}</li>
            </template>
            <template v-else>
              <li>• {{ t('tutorial.claude.tipLinuxNvm') }}</li>
              <li>• {{ t('tutorial.claude.tipLinuxWsl') }}</li>
            </template>
          </ul>
        </div>
      </div>

      <!-- 验证安装 -->
      <div
        class="rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-500/40 dark:bg-green-950/30 sm:p-4"
      >
        <h6 class="mb-2 font-medium text-green-800 dark:text-green-300">
          {{ t('tutorial.claude.verifyTitle') }}
        </h6>
        <p class="mb-3 text-sm text-green-700 dark:text-green-300">
          {{ t('tutorial.claude.verifyDesc') }}
        </p>
        <div
          class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
        >
          <div class="whitespace-nowrap text-gray-300">{{ CMD.version }}</div>
        </div>
        <p class="mt-2 text-sm text-green-700 dark:text-green-300">
          {{ t('tutorial.claude.verifySuccess') }}
        </p>
      </div>
    </div>

    <!-- 第三步：设置环境变量 -->
    <div class="mb-6 sm:mb-10">
      <h4
        class="mb-3 flex items-center text-lg font-semibold text-gray-800 dark:text-gray-300 sm:mb-4 sm:text-xl"
      >
        <span
          class="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-purple-500 text-xs font-bold text-white sm:mr-3 sm:h-8 sm:w-8 sm:text-sm"
          >3</span
        >
        {{ t('tutorial.claude.envStep') }}
      </h4>

      <div
        class="mb-4 rounded-xl border border-purple-100 bg-gradient-to-r from-purple-50 to-pink-50 p-4 dark:border-purple-500/40 dark:from-purple-950/30 dark:to-pink-950/30 sm:mb-6 sm:p-6"
      >
        <h5
          class="mb-2 flex items-center text-base font-semibold text-gray-800 dark:text-gray-200 sm:mb-3 sm:text-lg"
        >
          <i class="fas fa-cog mr-2 text-purple-600" />
          {{ t('tutorial.claude.envTitle') }}
        </h5>
        <p class="mb-3 text-sm text-gray-700 dark:text-gray-300 sm:mb-4 sm:text-base">
          {{ t('tutorial.claude.envDesc') }}
        </p>

        <div class="space-y-4">
          <!-- Windows 环境变量设置 -->
          <template v-if="platform === 'windows'">
            <div
              class="rounded-lg border border-purple-200 bg-white p-3 dark:border-purple-700 dark:bg-gray-800 sm:p-4"
            >
              <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
                {{ t('tutorial.claude.windowsMethodTemp') }}
              </h6>
              <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
                {{ t('tutorial.shared.runInPowershell') }}
              </p>
              <div
                class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
              >
                <div class="whitespace-nowrap text-gray-300">{{ envCommands.psTempBase }}</div>
                <div class="whitespace-nowrap text-gray-300">{{ envCommands.psTempToken }}</div>
              </div>
              <p class="mt-2 text-xs text-yellow-700 dark:text-yellow-400">
                {{
                  t('tutorial.claude.replaceKeyTip', {
                    placeholder: apiKeyPlaceholder,
                    tab: t('layout.tabs.apiKeys.name')
                  })
                }}
              </p>
            </div>

            <div
              class="rounded-lg border border-purple-200 bg-white p-3 dark:border-purple-700 dark:bg-gray-800 sm:p-4"
            >
              <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
                {{ t('tutorial.claude.windowsMethodPermanent') }}
              </h6>
              <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
                {{ t('tutorial.claude.windowsPermanentDesc') }}
              </p>
              <div
                class="mb-3 overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
              >
                <div class="mb-2"># {{ t('tutorial.shared.userEnvComment') }}</div>
                <div class="whitespace-nowrap text-gray-300">{{ envCommands.psUserBase }}</div>
                <div class="whitespace-nowrap text-gray-300">{{ envCommands.psUserToken }}</div>
              </div>
              <p class="mt-2 text-xs text-blue-700 dark:text-blue-300">
                {{ t('tutorial.shared.reopenPowershell') }}
              </p>
            </div>
          </template>

          <!-- macOS / Linux 环境变量设置 -->
          <template v-else>
            <div
              class="rounded-lg border border-purple-200 bg-white p-3 dark:border-purple-700 dark:bg-gray-800 sm:p-4"
            >
              <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
                {{ t('tutorial.claude.unixMethodTemp') }}
              </h6>
              <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
                {{ t('tutorial.shared.runInTerminal') }}
              </p>
              <div
                class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
              >
                <div class="whitespace-nowrap text-gray-300">{{ envCommands.exportBase }}</div>
                <div class="whitespace-nowrap text-gray-300">{{ envCommands.exportToken }}</div>
              </div>
              <p class="mt-2 text-xs text-yellow-700 dark:text-yellow-400">
                {{
                  t('tutorial.claude.replaceKeyTip', {
                    placeholder: apiKeyPlaceholder,
                    tab: t('layout.tabs.apiKeys.name')
                  })
                }}
              </p>
            </div>

            <div
              class="rounded-lg border border-purple-200 bg-white p-3 dark:border-purple-700 dark:bg-gray-800 sm:p-4"
            >
              <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
                {{ t('tutorial.claude.unixMethodPermanent') }}
              </h6>
              <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
                {{ t('tutorial.shared.addToShellConfig', { file: shellRc }) }}
              </p>
              <div
                class="mb-3 overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
              >
                <div class="whitespace-nowrap text-gray-300">{{ envCommands.exportBase }}</div>
                <div class="whitespace-nowrap text-gray-300">{{ envCommands.exportToken }}</div>
              </div>
              <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
                {{ t('tutorial.shared.thenRun') }}
              </p>
              <div
                class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
              >
                <div class="whitespace-nowrap text-gray-300">
                  {{ sourceCommand }}
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>

      <!-- VSCode 插件配置 -->
      <div
        class="mt-6 rounded-lg border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-500/40 dark:bg-indigo-950/30 sm:p-4"
      >
        <h6 class="mb-2 font-medium text-indigo-800 dark:text-indigo-300">
          {{ t('tutorial.claude.vscodeTitle') }}
        </h6>
        <p class="mb-3 text-sm text-indigo-700 dark:text-indigo-300">
          {{ t('tutorial.claude.vscodeDesc') }}
        </p>
        <div class="mb-3 space-y-2">
          <p class="text-sm text-indigo-700 dark:text-indigo-300">
            <strong>{{ t('tutorial.claude.vscodeConfigLocation') }}</strong>
            <code class="break-words rounded bg-indigo-100 px-1 dark:bg-indigo-900">{{
              vscodeConfigPath
            }}</code>
          </p>
          <p class="text-xs text-indigo-600 dark:text-indigo-400">
            {{ t('tutorial.claude.vscodeCreateFile') }}
          </p>
        </div>
        <div
          class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
        >
          <div class="whitespace-nowrap text-gray-300">{</div>
          <div class="whitespace-nowrap text-gray-300">{{ CMD.vscodeConfig }}</div>
          <div class="whitespace-nowrap text-gray-300">}</div>
        </div>
      </div>

      <!-- 验证环境变量设置 -->
      <div
        class="mt-6 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-500/40 dark:bg-blue-950/30 sm:p-4"
      >
        <h6 class="mb-2 font-medium text-blue-800 dark:text-blue-300">
          {{ t('tutorial.claude.verifyEnvTitle') }}
        </h6>
        <p class="mb-3 text-sm text-blue-700 dark:text-blue-300">
          {{ t('tutorial.claude.verifyEnvDesc') }}
        </p>

        <div class="space-y-4">
          <div>
            <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
              {{
                platform === 'windows'
                  ? t('tutorial.shared.verifyInPowershell')
                  : t('tutorial.shared.verifyInTerminal')
              }}
            </h6>
            <div
              class="space-y-1 overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
            >
              <template v-if="platform === 'windows'">
                <div class="whitespace-nowrap text-gray-300">{{ CMD.echoWinBase }}</div>
                <div class="whitespace-nowrap text-gray-300">{{ CMD.echoWinToken }}</div>
              </template>
              <template v-else>
                <div class="whitespace-nowrap text-gray-300">{{ CMD.echoBase }}</div>
                <div class="whitespace-nowrap text-gray-300">{{ CMD.echoToken }}</div>
              </template>
            </div>
          </div>
        </div>

        <div class="mt-3 space-y-2">
          <p class="text-sm text-blue-700 dark:text-blue-300">
            <strong>{{ t('tutorial.claude.expectedOutput') }}</strong>
          </p>
          <div class="rounded bg-gray-100 p-2 font-mono text-sm dark:bg-gray-700">
            <div>{{ currentBaseUrl }}</div>
            <div>{{ CMD.keyExample }}</div>
          </div>
          <p class="text-xs text-blue-700 dark:text-blue-300">
            {{ t('tutorial.claude.emptyOutputTip') }}
          </p>
        </div>
      </div>
    </div>

    <!-- 第四步：开始使用 -->
    <div class="mb-6 sm:mb-8">
      <h4
        class="mb-3 flex items-center text-lg font-semibold text-gray-800 dark:text-gray-300 sm:mb-4 sm:text-xl"
      >
        <span
          class="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-orange-500 text-xs font-bold text-white sm:mr-3 sm:h-8 sm:w-8 sm:text-sm"
          >4</span
        >
        {{ t('tutorial.claude.startTitle') }}
      </h4>
      <div
        class="rounded-xl border border-orange-100 bg-gradient-to-r from-orange-50 to-yellow-50 p-4 dark:border-orange-500/40 dark:from-orange-950/30 dark:to-yellow-950/30 sm:p-6"
      >
        <p class="mb-3 text-sm text-gray-700 dark:text-gray-300 sm:mb-4 sm:text-base">
          {{ t('tutorial.claude.startDesc') }}
        </p>

        <div class="space-y-4">
          <div>
            <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
              {{ t('tutorial.claude.launch') }}
            </h6>
            <div
              class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
            >
              <div class="whitespace-nowrap text-gray-300">{{ CMD.claude }}</div>
            </div>
          </div>

          <div>
            <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
              {{ t('tutorial.claude.inProject') }}
            </h6>
            <div
              class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
            >
              <div class="mb-2"># {{ t('tutorial.claude.enterProject') }}</div>
              <div class="whitespace-nowrap text-gray-300">
                {{ cdProjectCommand }}
              </div>
              <div class="mb-2 mt-2"># {{ t('tutorial.claude.launch') }}</div>
              <div class="whitespace-nowrap text-gray-300">{{ CMD.claude }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 故障排除 -->
    <div class="mb-8">
      <h4
        class="mb-3 flex items-center text-lg font-semibold text-gray-800 dark:text-gray-300 sm:mb-4 sm:text-xl"
      >
        <i class="fas fa-wrench mr-2 text-red-600 sm:mr-3" />
        {{ t('tutorial.claude.troubleshooting', { platform: platformName }) }}
      </h4>
      <div class="space-y-4">
        <details
          class="rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
        >
          <summary
            class="cursor-pointer p-3 text-sm font-medium text-gray-800 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 sm:p-4 sm:text-base"
          >
            {{ t('tutorial.claude.permissionDenied') }}
          </summary>
          <div class="px-3 pb-3 text-gray-600 dark:text-gray-400 sm:px-4 sm:pb-4">
            <p class="mb-2">{{ t('tutorial.claude.permissionDeniedDesc') }}</p>
            <ul class="list-inside list-disc space-y-1 text-sm">
              <template v-if="platform === 'windows'">
                <li>{{ t('tutorial.claude.runPowershellAsAdmin') }}</li>
                <i18n-t keypath="tutorial.claude.npmUserPrefix" scope="global" tag="li">
                  <template #command>
                    <code class="rounded bg-gray-200 px-1 text-xs dark:bg-gray-700 sm:text-sm">{{
                      CMD.npmPrefix
                    }}</code>
                  </template>
                </i18n-t>
              </template>
              <template v-else>
                <li>{{ t('tutorial.claude.sudoInstall') }}</li>
                <li>{{ t('tutorial.claude.nvmInstall') }}</li>
              </template>
            </ul>
          </div>
        </details>

        <details
          v-if="platform === 'windows'"
          class="rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
        >
          <summary
            class="cursor-pointer p-3 text-sm font-medium text-gray-800 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 sm:p-4 sm:text-base"
          >
            {{ t('tutorial.claude.executionPolicy') }}
          </summary>
          <div class="px-3 pb-3 text-gray-600 dark:text-gray-400 sm:px-4 sm:pb-4">
            <p class="mb-2">{{ t('tutorial.claude.executionPolicyDesc') }}</p>
            <div
              class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
            >
              <div class="whitespace-nowrap text-gray-300">{{ CMD.executionPolicy }}</div>
            </div>
          </div>
        </details>

        <details
          class="rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
        >
          <summary
            class="cursor-pointer p-3 text-sm font-medium text-gray-800 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 sm:p-4 sm:text-base"
          >
            {{ t('tutorial.claude.envNotApplied') }}
          </summary>
          <div class="px-3 pb-3 text-gray-600 dark:text-gray-400 sm:px-4 sm:pb-4">
            <p class="mb-2">{{ t('tutorial.claude.envNotAppliedDesc') }}</p>
            <ul class="list-inside list-disc space-y-1 text-sm">
              <template v-if="platform === 'windows'">
                <li>{{ t('tutorial.claude.restartPowershell') }}</li>
                <li>{{ t('tutorial.claude.signOutWindows') }}</li>
                <i18n-t keypath="tutorial.claude.verifySetting" scope="global" tag="li">
                  <template #command>
                    <code class="rounded bg-gray-200 px-1 text-xs dark:bg-gray-700 sm:text-sm">{{
                      CMD.echoWinBase
                    }}</code>
                  </template>
                </i18n-t>
              </template>
              <template v-else>
                <li>{{ t('tutorial.claude.reopenTerminal') }}</li>
                <i18n-t keypath="tutorial.claude.orRun" scope="global" tag="li">
                  <template #command>
                    <code class="rounded bg-gray-200 px-1 text-xs dark:bg-gray-700 sm:text-sm">{{
                      sourceCommand
                    }}</code>
                  </template>
                </i18n-t>
                <i18n-t keypath="tutorial.claude.verifySetting" scope="global" tag="li">
                  <template #command>
                    <code class="rounded bg-gray-200 px-1 text-xs dark:bg-gray-700 sm:text-sm">{{
                      CMD.echoBase
                    }}</code>
                  </template>
                </i18n-t>
              </template>
            </ul>
          </div>
        </details>

        <details
          v-if="platform === 'linux'"
          class="rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800"
        >
          <summary
            class="cursor-pointer p-3 text-sm font-medium text-gray-800 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700 sm:p-4 sm:text-base"
          >
            {{ t('tutorial.claude.wslFiles') }}
          </summary>
          <div class="px-3 pb-3 text-gray-600 dark:text-gray-400 sm:px-4 sm:pb-4">
            <p class="mb-2">{{ t('tutorial.claude.wslFilesDesc') }}</p>
            <div
              class="overflow-x-auto rounded bg-gray-900 p-2 font-mono text-xs text-green-400 sm:p-3 sm:text-sm"
            >
              <div class="whitespace-nowrap text-gray-300">{{ wslCdCommand }}</div>
            </div>
          </div>
        </details>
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
const { currentBaseUrl } = useTutorialUrls()

const isWindows = computed(() => props.platform === 'windows')
const shellRc = computed(() => (props.platform === 'macos' ? '~/.zshrc' : '~/.bashrc'))
const sourceCommand = computed(() => `source ${shellRc.value}`)
const apiKeyPlaceholder = computed(() => t('tutorial.shared.yourApiKey'))
// Commands and values that are typed or copied as is: never translated
const CMD = {
  version: 'claude --version',
  claude: 'claude',
  vscodeConfig: '"primaryApiKey": "crs"',
  echoWinBase: 'echo $env:ANTHROPIC_BASE_URL',
  echoWinToken: 'echo $env:ANTHROPIC_AUTH_TOKEN',
  echoBase: 'echo $ANTHROPIC_BASE_URL',
  echoToken: 'echo $ANTHROPIC_AUTH_TOKEN',
  keyExample: 'cr_xxxxxxxxxxxxxxxxxx',
  npmPrefix: 'npm config set prefix %APPDATA%\\npm',
  executionPolicy: 'Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser'
}
const USER_TARGET = '[System.EnvironmentVariableTarget]::User'
// Only the API key placeholder is translated
const envCommands = computed(() => {
  const url = currentBaseUrl.value
  const key = apiKeyPlaceholder.value
  const setUser = (name, value) =>
    `[System.Environment]::SetEnvironmentVariable("${name}", "${value}", ${USER_TARGET})`
  return {
    psTempBase: `$env:ANTHROPIC_BASE_URL = "${url}"`,
    psTempToken: `$env:ANTHROPIC_AUTH_TOKEN = "${key}"`,
    psUserBase: setUser('ANTHROPIC_BASE_URL', url),
    psUserToken: setUser('ANTHROPIC_AUTH_TOKEN', key),
    exportBase: `export ANTHROPIC_BASE_URL="${url}"`,
    exportToken: `export ANTHROPIC_AUTH_TOKEN="${key}"`
  }
})
const installCommand = computed(() =>
  isWindows.value
    ? 'npm install -g @anthropic-ai/claude-code'
    : 'sudo npm install -g @anthropic-ai/claude-code'
)
const vscodeConfigPath = computed(() =>
  isWindows.value
    ? `C:\\Users\\${t('tutorial.shared.yourUsername')}\\.claude\\config.json`
    : '~/.claude/config.json'
)
const cdProjectCommand = computed(
  () => `cd ${isWindows.value ? 'C:\\path\\to\\your\\project' : '/path/to/your/project'}`
)
const wslCdCommand = computed(
  () => `cd /mnt/c/Users/${t('tutorial.shared.yourUsername')}/${t('tutorial.claude.projectFolder')}`
)

const platformName = computed(() => {
  const names = { windows: 'Windows', macos: 'macOS', linux: 'Linux / WSL2' }
  return names[props.platform]
})
</script>
