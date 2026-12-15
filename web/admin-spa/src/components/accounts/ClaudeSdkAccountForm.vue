<template>
  <div class="space-y-5">
    <p
      class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-200"
    >
      {{ t('accounts.form.claudeSdk.tokenNotice') }}
    </p>

    <div>
      <label :class="LABEL" for="claude-sdk-name">{{ t('accounts.form.basic.name') }}</label>
      <input
        id="claude-sdk-name"
        v-model="form.name"
        :class="INPUT"
        :placeholder="t('accounts.form.basic.namePlaceholder')"
        required
        type="text"
      />
    </div>

    <div>
      <label :class="LABEL" for="claude-sdk-priority">{{
        t('accounts.form.priority.label')
      }}</label>
      <input
        id="claude-sdk-priority"
        v-model.number="form.priority"
        :class="INPUT"
        max="100"
        min="1"
        type="number"
      />
      <p :class="HINT">{{ t('accounts.form.priority.hint') }}</p>
    </div>

    <div>
      <span :class="LABEL">{{ t('accounts.form.claudeSdk.groups') }}</span>
      <p v-if="groups.length === 0" :class="HINT">{{ t('accounts.form.group.none') }}</p>
      <div class="flex flex-wrap gap-x-4 gap-y-2">
        <label v-for="g in groups" :key="g.id" class="flex cursor-pointer items-center">
          <input
            v-model="form.groupIds"
            class="mr-2 rounded text-blue-600 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700"
            type="checkbox"
            :value="g.id"
          />
          <span class="text-sm text-gray-700 dark:text-gray-300">{{ g.name }}</span>
        </label>
      </div>
    </div>

    <p v-if="error" class="text-sm text-red-600 dark:text-red-400" role="alert">{{ error }}</p>

    <div class="flex flex-col gap-3 sm:flex-row">
      <button :class="SECONDARY" type="button" @click="$emit('close')">
        {{ t('common.actions.cancel') }}
      </button>
      <button
        class="btn btn-primary flex-1 px-6 py-3 font-semibold"
        :disabled="saving || !form.name.trim()"
        type="button"
        @click="save"
      >
        {{ accountId ? t('common.actions.save') : t('common.actions.create') }}
      </button>
    </div>

    <section
      v-if="accountId"
      class="space-y-3 rounded-lg border border-gray-200 p-4 dark:border-gray-700"
      data-testid="claude-sdk-auth"
    >
      <h4 class="text-sm font-semibold text-gray-800 dark:text-gray-200">
        {{ t('accounts.form.claudeSdk.connection') }}
      </h4>
      <p class="text-sm text-gray-700 dark:text-gray-300" role="status">
        <template v-if="authError">
          <i class="fas fa-exclamation-triangle mr-1 text-red-500" />
          <span class="text-red-600 dark:text-red-400">{{ authError }}</span>
        </template>
        <template v-else-if="auth === null">{{
          t('accounts.form.claudeSdk.readingState')
        }}</template>
        <template v-else-if="auth.loggedIn">
          <i class="fas fa-check-circle mr-1 text-green-600" />
          {{
            auth.email
              ? t('accounts.form.claudeSdk.connectedAs', { email: auth.email })
              : t('accounts.form.claudeSdk.connected')
          }}
          <span v-if="auth.subscriptionType"> ({{ auth.subscriptionType }})</span>
        </template>
        <template v-else>{{ t('accounts.form.claudeSdk.notConnected') }}</template>
      </p>

      <div v-if="loginUrl" class="space-y-2">
        <p :class="HINT">
          {{ t('accounts.form.claudeSdk.loginHint') }}
          <a
            class="text-blue-600 underline dark:text-blue-400"
            :href="loginUrl"
            rel="noopener"
            target="_blank"
            >{{ t('accounts.form.claudeSdk.reopen') }}</a
          >
        </p>
        <div class="flex flex-col gap-2 sm:flex-row">
          <input
            v-model="code"
            :aria-label="t('accounts.form.claudeSdk.codeLabel')"
            :class="[INPUT, 'flex-1']"
            :placeholder="t('accounts.form.claudeSdk.codeLabel')"
            type="text"
          />
          <button
            class="btn btn-primary px-4 py-2"
            :disabled="busy || !code.trim()"
            type="button"
            @click="sendCode"
          >
            {{ t('common.actions.submit') }}
          </button>
        </div>
      </div>

      <div class="flex flex-col gap-2 sm:flex-row">
        <button
          v-if="!auth?.loggedIn"
          class="btn btn-primary px-4 py-2"
          :disabled="busy"
          type="button"
          @click="login"
        >
          {{ t('accounts.form.claudeSdk.login') }}
        </button>
        <button v-else :class="SECONDARY" :disabled="busy" type="button" @click="logout">
          {{ t('accounts.form.claudeSdk.logout') }}
        </button>
        <button :class="SECONDARY" type="button" @click="$emit('success')">
          {{ t('accounts.form.claudeSdk.finish') }}
        </button>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import request from '@/utils/request'
import { getAccountGroupsApi } from '@/utils/http_apis'

// Claude SDK 账户：只保存名称、优先级、分组；登录在 claude-sdk 容器内完成，token 不经过本服务
const props = defineProps({ account: { type: Object, default: null } })
const emit = defineEmits(['close', 'success'])
const { t } = useI18n()

const LABEL = 'mb-2 block text-sm font-semibold text-gray-700 dark:text-gray-300'
const INPUT =
  'form-input w-full border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-200'
const HINT = 'mt-1 text-xs text-gray-500 dark:text-gray-400'
const SECONDARY =
  'flex-1 rounded-xl bg-gray-100 px-4 py-2 font-semibold text-gray-700 transition-colors hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
const BASE = '/admin/claude-sdk-accounts'

const a = props.account
const form = reactive({
  name: a?.name || '',
  priority: Number(a?.priority) || 50,
  groupIds: (a?.groupInfos || []).map((g) => g.id)
})
const accountId = ref(a?.id || '')
const groups = ref([])
const saving = ref(false)
const error = ref('')

const auth = ref(null)
const authError = ref('')
const busy = ref(false)
const loginUrl = ref('')
const code = ref('')

// 登录接口：容器未启动时服务端返回 502（CLAUDE_SDK_UNREACHABLE），request() 已翻译错误信息
const authCall = async (method, suffix = '', data) => {
  busy.value = true
  authError.value = ''
  const res = await request({ url: `${BASE}/${accountId.value}/auth${suffix}`, method, data })
  busy.value = false
  if (res?.success === false) {
    authError.value = res.message
    return null
  }
  return res
}

const refreshAuth = async () => {
  auth.value = (await authCall('GET')) || { loggedIn: false }
}

const login = async () => {
  const res = await authCall('POST', '/login')
  if (res?.url) {
    loginUrl.value = res.url
    window.open(res.url, '_blank', 'noopener')
  }
}

const sendCode = async () => {
  const res = await authCall('POST', '/code', { code: code.value.trim() })
  if (res) {
    loginUrl.value = ''
    code.value = ''
    await refreshAuth()
  }
}

const logout = async () => {
  if (await authCall('POST', '/logout')) {
    await refreshAuth()
  }
}

const save = async () => {
  saving.value = true
  error.value = ''
  const res = await request({
    url: accountId.value ? `${BASE}/${accountId.value}` : BASE,
    method: accountId.value ? 'PUT' : 'POST',
    data: { ...form, name: form.name.trim() }
  })
  saving.value = false
  if (!res?.success) {
    error.value = res?.message || t('errors.requestFailed')
    return
  }
  if (accountId.value) {
    emit('success')
    return
  }
  // 创建后留在本页完成登录
  accountId.value = res.data.id
  refreshAuth()
}

onMounted(async () => {
  const allGroups = await getAccountGroupsApi()
  groups.value = (allGroups?.data || []).filter((g) => g.platform === 'claude')
  if (accountId.value) {
    refreshAuth()
  }
})
</script>
