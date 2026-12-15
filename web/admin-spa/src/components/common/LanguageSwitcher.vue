<template>
  <div ref="rootRef" class="language-switcher" @focusout="onFocusOut">
    <button
      ref="buttonRef"
      :aria-expanded="open"
      aria-haspopup="listbox"
      :aria-label="t('common.language.select')"
      class="language-button"
      :title="t('common.language.select')"
      type="button"
      @click="open ? close(false) : openMenu()"
      @keydown.down.prevent="openMenu()"
      @keydown.up.prevent="openMenu()"
    >
      <i aria-hidden="true" class="fas fa-language text-base" />
      <span class="hidden sm:inline">{{ currentLabel }}</span>
    </button>
    <transition name="dropdown">
      <ul
        v-if="open"
        ref="listRef"
        :aria-activedescendant="`language-option-${LOCALES[active].code}`"
        :aria-label="t('common.language.select')"
        class="language-menu"
        role="listbox"
        tabindex="-1"
        @keydown.down.prevent="move(1)"
        @keydown.end.prevent="active = LOCALES.length - 1"
        @keydown.enter.prevent="choose(LOCALES[active].code)"
        @keydown.esc.prevent="close(true)"
        @keydown.home.prevent="active = 0"
        @keydown.space.prevent="choose(LOCALES[active].code)"
        @keydown.up.prevent="move(-1)"
      >
        <li
          v-for="(locale, index) in LOCALES"
          :id="`language-option-${locale.code}`"
          :key="locale.code"
          :aria-selected="locale.code === currentLocale"
          class="language-option"
          :class="{ active: index === active, selected: locale.code === currentLocale }"
          :lang="locale.code"
          role="option"
          @click="choose(locale.code)"
          @mouseenter="active = index"
        >
          <span class="flex-1">{{ locale.label }}</span>
          <i v-if="locale.code === currentLocale" aria-hidden="true" class="fas fa-check text-xs" />
        </li>
      </ul>
    </transition>
  </div>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { LOCALES } from '@/i18n/locales.js'
import { currentLocale, setLocale } from '@/i18n/index.js'
import { showToast } from '@/utils/tools'

const { t } = useI18n()

const rootRef = ref()
const buttonRef = ref()
const listRef = ref()
const open = ref(false)
const active = ref(0)

const currentLabel = computed(() => LOCALES.find((l) => l.code === currentLocale.value)?.label)

async function openMenu() {
  active.value = Math.max(
    0,
    LOCALES.findIndex((l) => l.code === currentLocale.value)
  )
  open.value = true
  await nextTick()
  listRef.value?.focus()
}

function close(refocus) {
  open.value = false
  if (refocus) buttonRef.value?.focus()
}

function move(step) {
  active.value = (active.value + step + LOCALES.length) % LOCALES.length
}

function choose(code) {
  close(true)
  setLocale(code).catch(() => showToast(t('common.language.loadFailed'), 'error'))
}

// Closes on click or focus outside the component
function onFocusOut(event) {
  if (!rootRef.value?.contains(event.relatedTarget)) open.value = false
}
</script>

<style scoped>
.language-switcher {
  position: relative;
  display: inline-flex;
  align-items: center;
}

/* Same glass button as ThemeToggle, 44px target */
.language-button {
  @apply flex items-center justify-center gap-2;
  @apply h-11 min-w-[44px] rounded-full px-3;
  @apply bg-white/90 dark:bg-gray-800/90;
  @apply hover:bg-white dark:hover:bg-gray-700;
  @apply border border-gray-200/50 dark:border-gray-600/50;
  @apply text-sm text-gray-600 dark:text-gray-300;
  @apply shadow-md transition-all duration-200 ease-out hover:shadow-lg;
  cursor: pointer;
}

.language-menu {
  @apply absolute right-0 top-full z-50 mt-2;
  @apply min-w-[160px] p-2;
  @apply rounded-xl bg-white shadow-xl dark:bg-gray-800;
  @apply border border-gray-200 dark:border-gray-700;
  outline: none;
}

.language-option {
  @apply flex min-h-[44px] w-full items-center gap-2;
  @apply rounded-lg px-3 py-2;
  @apply text-sm text-gray-700 dark:text-gray-300;
  @apply transition-all duration-150;
  cursor: pointer;
}

.language-option.active {
  @apply bg-gray-100 dark:bg-gray-700;
}

.language-option.selected {
  @apply font-medium text-blue-600 dark:text-blue-400;
}

.dropdown-enter-active {
  transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.dropdown-leave-active {
  transition: all 0.2s cubic-bezier(0.4, 0, 1, 1);
}

.dropdown-enter-from {
  opacity: 0;
  transform: translateY(-10px) scale(0.95);
}

.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-5px) scale(0.98);
}
</style>
