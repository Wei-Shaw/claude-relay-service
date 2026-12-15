// Globs des zones déjà traduites : chaque zone convertie y ajoute les siens,
// la liste sera remplacée par 'src/**' quand toutes les zones seront converties.
const I18N_DONE = [
  'src/views/ApiKeysView.vue',
  'src/views/ApiKeyUsageRecordsView.vue',
  'src/utils/apiKeysExport.js',
  'src/App.vue',
  'src/components/accounts/AccountForm.vue',
  'src/components/apistats/**',
  'src/components/common/**',
  'src/components/layout/**',
  'src/components/tutorial/**',
  'src/utils/request.js',
  'src/utils/useTestState.js',
  'src/views/DashboardView.vue',
  'src/components/dashboard/**',
  'src/stores/dashboard.js',
  'src/utils/useChartConfig.js',
  'src/utils/useTutorialUrls.js',
  'src/views/TutorialView.vue',
  'src/stores/apistats.js',
  'src/utils/useTestState.js',
  'src/views/ApiStatsView.vue',
  'src/components/user/**',
  'src/stores/auth.js',
  'src/stores/user.js',
  'src/utils/request.js',
  'src/utils/useTestState.js',
  'src/views/LoginView.vue',
  'src/views/UserDashboardView.vue',
  'src/views/UserLoginView.vue',
  'src/views/UserManagementView.vue',
  'src/views/QuotaCardsView.vue',
  'src/views/BalanceScriptsView.vue',
  'src/views/RequestDetailsView.vue',
  'src/components/admin/**',
  'src/main.js',
  'src/router/**',
  'src/stores/theme.js',
  'src/utils/http_apis.js',
  'src/utils/tools.js',
  'src/components/settings/**',
  'src/utils/request.js',
  'src/utils/useTestState.js',
  'src/views/SettingsView.vue',
  'src/stores/settings.js',
  'src/stores/clients.js',
  'src/components/accounts/AccountBalanceScriptModal.vue',
  'src/components/accounts/AccountErrorHistoryModal.vue',
  'src/components/accounts/AccountExpiryEditModal.vue',
  'src/components/accounts/AccountScheduledTestModal.vue',
  'src/components/accounts/AccountUsageDetailModal.vue',
  'src/components/accounts/ApiKeyManagementModal.vue',
  'src/components/accounts/BalanceDisplay.vue',
  'src/components/accounts/CcrAccountForm.vue',
  'src/components/accounts/GroupManagementModal.vue',
  'src/components/accounts/OAuthFlow.vue',
  'src/components/accounts/ProxyConfig.vue',
  'src/components/accounts/TempUnavailablePolicyFields.vue',
  'src/stores/accounts.js',
  'src/views/AccountsView.vue',
  'src/views/AccountUsageRecordsView.vue',
  'src/components/apikeys/**',
  'src/stores/apiKeys.js'
]

module.exports = {
  root: true,
  env: {
    node: true,
    browser: true,
    es2021: true
  },
  extends: [
    'plugin:vue/vue3-strongly-recommended',
    'eslint:recommended',
    'plugin:prettier/recommended'
  ],
  parserOptions: {
    sourceType: 'module',
    ecmaVersion: 'latest'
  },
  plugins: ['prettier'],
  rules: {
    'vue/multi-word-component-names': 'off',
    'vue/no-v-html': 'off',
    'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
    'no-debugger': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
    'prettier/prettier': 'error',
    'vue/attributes-order': [
      'error',
      {
        order: [
          'DEFINITION',
          'LIST_RENDERING',
          'CONDITIONALS',
          'RENDER_MODIFIERS',
          'GLOBAL',
          'UNIQUE',
          'TWO_WAY_BINDING',
          'OTHER_DIRECTIVES',
          'OTHER_ATTR',
          'EVENTS',
          'CONTENT'
        ],
        alphabetical: true
      }
    ]
  },
  settings: {
    'vue-i18n': {
      localeDir: {
        pattern: './src/i18n/locales/*/*.json',
        localeKey: 'path',
        localePattern: 'src/i18n/locales/(?<locale>[^/]+)/[^/]+\\.json$'
      }
    }
  },
  overrides: I18N_DONE.length
    ? [
        {
          files: I18N_DONE,
          extends: ['plugin:@intlify/vue-i18n/base'],
          rules: {
            '@intlify/vue-i18n/no-raw-text': [
              'error',
              {
                ignorePattern: '^[\\s\\d\\p{P}$%/·:()…+-]*$',
                // Static text attributes too (title="…"), on every element and on Element Plus props
                attributes: {
                  '/.+/': ['title', 'placeholder', 'alt', 'aria-label', 'label', 'content'],
                  '/^el-/': [
                    'placeholder',
                    'title',
                    'label',
                    'content',
                    'description',
                    'confirm-button-text',
                    'cancel-button-text'
                  ]
                }
              }
            ],
            // no-missing-keys off: the plugin cannot prefix keys with the file name (common.json -> common.*); no-unused-keys off: it reports on JSON files (not linted) and would false-positive until all zones are converted. i18n:check guards parity.
            '@intlify/vue-i18n/no-missing-keys': 'off',
            'no-restricted-syntax': [
              'error',
              {
                selector: 'Literal[value=/[一-龥]/]',
                message: 'Hard-coded Chinese text: use t() with a locale key.'
              },
              {
                selector: 'TemplateElement[value.raw=/[一-龥]/]',
                message: 'Hard-coded Chinese text: use t() with a locale key.'
              }
            ],
            // Same check inside template expressions (:title="`色系: ${name}`", {{ a ? '是' : '否' }})
            'vue/no-restricted-syntax': [
              'error',
              {
                selector: 'Literal[value=/[一-龥]/]',
                message: 'Hard-coded Chinese text: use t() with a locale key.'
              },
              {
                selector: 'TemplateElement[value.raw=/[一-龥]/]',
                message: 'Hard-coded Chinese text: use t() with a locale key.'
              }
            ]
          }
        }
      ]
    : []
}
