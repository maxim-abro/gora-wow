import { readChronicle } from '../utils/store'

export default defineNitroPlugin((nitro) => {
  function sync() {
    try {
      readChronicle(undefined, undefined, true)
    } catch {
      console.warn('GORA · Ошибка синхронизации. Проверь доступ к папкам WoW и SQLite.')
    }
  }
  sync()
  const timer = setInterval(sync, 15000)
  timer.unref()
  nitro.hooks.hook('close', () => clearInterval(timer))
})
