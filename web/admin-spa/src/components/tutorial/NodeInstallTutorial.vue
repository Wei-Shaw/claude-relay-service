<template>
  <div class="mb-4 sm:mb-10 sm:mb-6">
    <h4
      class="mb-3 flex items-center text-lg font-semibold text-gray-800 dark:text-gray-300 sm:mb-4 sm:text-xl"
    >
      <span
        class="mr-2 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-xs font-bold text-white sm:mr-3 sm:h-8 sm:w-8 sm:text-sm"
        >{{ stepNumber }}</span
      >
      {{ t('tutorial.node.title') }}
    </h4>
    <p class="mb-4 text-sm text-gray-600 dark:text-gray-400 sm:mb-4 sm:mb-6 sm:text-base">
      {{ t('tutorial.node.requires', { tool: toolName ?? t('tutorial.cliTool') }) }}
    </p>

    <!-- Windows -->
    <div v-if="platform === 'windows'" class="node-install-section">
      <div
        class="mb-4 rounded-xl border border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 dark:border-blue-500/40 dark:from-blue-950/30 dark:to-indigo-950/30 sm:mb-6 sm:p-6"
      >
        <h5
          class="mb-2 flex items-center text-base font-semibold text-gray-800 dark:text-gray-200 sm:mb-3 sm:text-lg"
        >
          <i class="fab fa-windows mr-2 text-blue-600" />
          {{ t('tutorial.node.windows.title') }}
        </h5>
        <div class="mb-3 sm:mb-4">
          <p class="mb-2 text-sm text-gray-700 dark:text-gray-300 sm:mb-3 sm:text-base">
            {{ t('tutorial.node.windows.methodOfficial') }}
          </p>
          <ol
            class="ml-2 list-inside list-decimal space-y-1 text-xs text-gray-600 dark:text-gray-400 sm:ml-4 sm:space-y-2 sm:text-sm"
          >
            <i18n-t keypath="tutorial.node.windows.openBrowser" scope="global" tag="li">
              <template #url>
                <code
                  class="rounded bg-gray-100 px-1 py-1 text-xs dark:bg-gray-800 dark:text-yellow-400 sm:px-2 sm:text-sm"
                  >{{ NODE_URL }}</code
                >
              </template>
            </i18n-t>
            <li>{{ t('tutorial.node.windows.clickLts') }}</li>
            <i18n-t keypath="tutorial.node.windows.doubleClick" scope="global" tag="li">
              <template #file>
                <code
                  class="rounded bg-gray-100 px-1 py-1 text-xs dark:bg-gray-800 dark:text-yellow-400 sm:px-2 sm:text-sm"
                  >{{ FILES.msi }}</code
                >
              </template>
            </i18n-t>
            <li>{{ t('tutorial.node.windows.followWizard') }}</li>
          </ol>
        </div>
        <div class="mb-3 sm:mb-4">
          <p class="mb-2 text-sm text-gray-700 dark:text-gray-300 sm:mb-3 sm:text-base">
            {{ t('tutorial.node.methodPackageManager') }}
          </p>
          <p class="mb-2 text-xs text-gray-600 dark:text-gray-400 sm:text-sm">
            {{ t('tutorial.node.windows.chocoScoopIntro') }}
          </p>
          <div
            class="overflow-x-auto rounded-lg bg-gray-900 p-3 font-mono text-xs text-green-400 dark:border dark:border-gray-700 dark:bg-gray-900 sm:p-4 sm:text-sm"
          >
            <div class="mb-2"># {{ t('tutorial.node.windows.useChocolatey') }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.choco }}</div>
            <div class="mb-2 mt-3"># {{ t('tutorial.node.windows.orUseScoop') }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.scoop }}</div>
          </div>
        </div>
        <div
          class="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-500/40 dark:bg-blue-950/30 sm:p-4"
        >
          <h6 class="mb-2 text-sm font-medium text-blue-800 dark:text-blue-300 sm:text-base">
            {{ t('tutorial.node.windows.notesTitle') }}
          </h6>
          <ul class="space-y-1 text-xs text-blue-700 dark:text-blue-300 sm:text-sm">
            <li>• {{ t('tutorial.node.windows.notePowershell') }}</li>
            <li>• {{ t('tutorial.node.windows.noteAdmin') }}</li>
            <li>• {{ t('tutorial.node.windows.noteAntivirus') }}</li>
          </ul>
        </div>
      </div>
      <VerifyInstall :terminal="t('tutorial.powershellOrCmd')" />
    </div>

    <!-- macOS -->
    <div v-else-if="platform === 'macos'" class="node-install-section">
      <div
        class="mb-4 rounded-xl border border-gray-200 bg-gradient-to-r from-gray-50 to-gray-50 p-4 dark:border-gray-700 dark:from-gray-800 dark:to-gray-800 sm:mb-6 sm:p-6"
      >
        <h5
          class="mb-2 flex items-center text-base font-semibold text-gray-800 dark:text-gray-200 sm:mb-3 sm:text-lg"
        >
          <i class="fab fa-apple mr-2 text-gray-700 dark:text-gray-400" />
          {{ t('tutorial.node.macos.title') }}
        </h5>
        <div class="mb-4">
          <p class="mb-3 text-gray-700 dark:text-gray-300">
            {{ t('tutorial.node.macos.methodHomebrew') }}
          </p>
          <p class="mb-2 text-xs text-gray-600 dark:text-gray-400 sm:text-sm">
            {{ t('tutorial.node.macos.homebrewIntro') }}
          </p>
          <div
            class="overflow-x-auto rounded-lg bg-gray-900 p-3 font-mono text-xs text-green-400 dark:border dark:border-gray-700 dark:bg-gray-900 sm:p-4 sm:text-sm"
          >
            <div class="mb-2"># {{ t('tutorial.node.macos.updateHomebrew') }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.brewUpdate }}</div>
            <div class="mb-2 mt-3"># {{ t('tutorial.node.macos.installNode') }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.brewInstall }}</div>
          </div>
        </div>
        <div class="mb-4">
          <p class="mb-3 text-gray-700 dark:text-gray-300">
            {{ t('tutorial.node.macos.methodOfficial') }}
          </p>
          <ol
            class="ml-2 list-inside list-decimal space-y-1 text-xs text-gray-600 dark:text-gray-400 sm:ml-4 sm:space-y-2 sm:text-sm"
          >
            <i18n-t keypath="tutorial.node.macos.visit" scope="global" tag="li">
              <template #url>
                <code
                  class="rounded bg-gray-100 px-1 py-1 text-xs dark:bg-gray-700 sm:px-2 sm:text-sm"
                  >{{ NODE_URL }}</code
                >
              </template>
            </i18n-t>
            <li>{{ t('tutorial.node.macos.downloadLts') }}</li>
            <i18n-t keypath="tutorial.node.macos.openPkg" scope="global" tag="li">
              <template #file>
                <code
                  class="rounded bg-gray-100 px-1 py-1 text-xs dark:bg-gray-700 sm:px-2 sm:text-sm"
                  >{{ FILES.pkg }}</code
                >
              </template>
            </i18n-t>
            <li>{{ t('tutorial.node.macos.followInstaller') }}</li>
          </ol>
        </div>
        <div
          class="rounded-lg border border-gray-200 bg-gray-50 p-3 dark:border-gray-600 dark:bg-gray-800 sm:p-4"
        >
          <h6 class="mb-2 text-sm font-medium text-gray-800 dark:text-gray-300 sm:text-base">
            {{ t('tutorial.node.macos.notesTitle') }}
          </h6>
          <ul class="space-y-1 text-xs text-gray-700 dark:text-gray-300 sm:text-sm">
            <li>
              •
              <i18n-t keypath="tutorial.node.macos.noteSudo" scope="global">
                <template #sudo>
                  <code class="rounded bg-gray-200 px-1 text-xs dark:bg-gray-700 sm:text-sm">{{
                    CMD.sudo
                  }}</code>
                </template>
              </i18n-t>
            </li>
            <li>• {{ t('tutorial.node.macos.noteFirstRun') }}</li>
            <li>• {{ t('tutorial.node.macos.noteTerminal') }}</li>
          </ul>
        </div>
      </div>
      <VerifyInstall terminal="Terminal" />
    </div>

    <!-- Linux -->
    <div v-else class="node-install-section">
      <div
        class="mb-4 rounded-xl border border-orange-100 bg-gradient-to-r from-orange-50 to-amber-50 p-4 dark:border-orange-500/40 dark:from-orange-950/30 dark:to-amber-950/30 sm:mb-6 sm:p-6"
      >
        <h5
          class="mb-2 flex items-center text-base font-semibold text-gray-800 dark:text-gray-200 sm:mb-3 sm:text-lg"
        >
          <i class="fab fa-linux mr-2 text-orange-600" />
          {{ t('tutorial.node.linux.title') }}
        </h5>
        <div class="mb-4">
          <p class="mb-3 text-gray-700 dark:text-gray-300">
            {{ t('tutorial.node.linux.methodNvm') }}
          </p>
          <p class="mb-2 text-xs text-gray-600 dark:text-gray-400 sm:text-sm">
            {{ t('tutorial.node.linux.nvmIntro') }}
          </p>
          <div
            class="overflow-x-auto rounded-lg bg-gray-900 p-3 font-mono text-xs text-green-400 dark:border dark:border-gray-700 dark:bg-gray-900 sm:p-4 sm:text-sm"
          >
            <div class="mb-2"># {{ t('tutorial.node.linux.installNvm') }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.nvmInstall }}</div>
            <div class="mb-2 mt-3"># {{ t('tutorial.node.linux.reloadShell') }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.sourceBashrc }}</div>
            <div class="mb-2 mt-3"># {{ t('tutorial.node.linux.installLts') }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.nvmLts }}</div>
          </div>
        </div>
        <div class="mb-4">
          <p class="mb-3 text-gray-700 dark:text-gray-300">
            {{ t('tutorial.node.methodPackageManager') }}
          </p>
          <div
            class="overflow-x-auto rounded-lg bg-gray-900 p-3 font-mono text-xs text-green-400 dark:border dark:border-gray-700 dark:bg-gray-900 sm:p-4 sm:text-sm"
          >
            <div class="mb-2">{{ CMD.ubuntuComment }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.ubuntuSetup }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.ubuntuInstall }}</div>
            <div class="mb-2 mt-3">{{ CMD.fedoraComment }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.fedoraInstall }}</div>
            <div class="mb-2 mt-3">{{ CMD.archComment }}</div>
            <div class="whitespace-nowrap text-gray-300">{{ CMD.archInstall }}</div>
          </div>
        </div>
        <div
          class="rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-500/40 dark:bg-orange-950/30 sm:p-4"
        >
          <h6 class="mb-2 text-sm font-medium text-orange-800 dark:text-orange-300 sm:text-base">
            {{ t('tutorial.node.linux.notesTitle') }}
          </h6>
          <ul class="space-y-1 text-xs text-orange-700 dark:text-orange-300 sm:text-sm">
            <li>• {{ t('tutorial.node.linux.noteWsl') }}</li>
            <li>• {{ t('tutorial.node.linux.noteNvm') }}</li>
            <li>• {{ t('tutorial.node.linux.noteShellConfig') }}</li>
          </ul>
        </div>
      </div>
      <VerifyInstall />
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import VerifyInstall from './VerifyInstall.vue'

defineProps({
  platform: {
    type: String,
    required: true,
    validator: (value) => ['windows', 'macos', 'linux'].includes(value)
  },
  stepNumber: {
    type: [Number, String],
    default: 1
  },
  // Defaults to the translated "CLI tool"
  toolName: {
    type: String,
    default: undefined
  }
})

const { t } = useI18n()
const NODE_URL = 'https://nodejs.org/'
const FILES = { msi: '.msi', pkg: '.pkg' }
// Commands and shell comments that are typed or copied as is: never translated
const CMD = {
  sudo: 'sudo',
  choco: 'choco install nodejs',
  scoop: 'scoop install nodejs',
  brewUpdate: 'brew update',
  brewInstall: 'brew install node',
  nvmInstall: 'curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash',
  sourceBashrc: 'source ~/.bashrc',
  nvmLts: 'nvm install --lts',
  ubuntuComment: '# Ubuntu/Debian',
  ubuntuSetup: 'curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -',
  ubuntuInstall: 'sudo apt-get install -y nodejs',
  fedoraComment: '# Fedora',
  fedoraInstall: 'sudo dnf install nodejs',
  archComment: '# Arch Linux',
  archInstall: 'sudo pacman -S nodejs npm'
}
</script>
