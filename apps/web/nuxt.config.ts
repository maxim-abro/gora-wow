export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  devtools: { enabled: false },
  css: ['@fontsource-variable/manrope/index.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'ru' },
      title: 'GORA · Хроника приключений',
      meta: [{ name: 'robots', content: 'noindex,nofollow' }],
    },
  },
})
