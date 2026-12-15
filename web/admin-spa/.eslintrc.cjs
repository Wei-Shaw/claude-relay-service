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
  overrides: [
    {
      files: ['src/**'],
      // Tests hold Chinese fixtures on purpose; locales.js holds each language's own name
      excludedFiles: ['src/**/__tests__/**', 'src/i18n/locales.js'],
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
        // no-missing-keys off: the plugin cannot prefix keys with the file name (common.json -> common.*); i18n:check verifies used keys and parity instead.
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
}
