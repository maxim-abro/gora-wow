export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  devtools: { enabled: false },
  css: [
    '@fontsource/eb-garamond/700.css',
    '@fontsource/eb-garamond/800.css',
    '@fontsource/pt-sans/400.css',
    '@fontsource/pt-sans/700.css',
    '~/assets/chronicle.css',
    '~/assets/explorer.css',
    '~/assets/history.css',
  ],
  app: {
    head: {
      htmlAttrs: { lang: 'ru' },
      title: 'GORA · Хроника приключений',
      link: [{ rel: 'icon', href: '/wow/favicon.png' }],
      meta: [{ name: 'robots', content: 'noindex,nofollow' }],
    },
  },
})
