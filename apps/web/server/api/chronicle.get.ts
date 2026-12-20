import { readChronicle } from '../utils/store'

export default defineEventHandler(event => {
  const host = getRequestHost(event)
  const address = event.node.req.socket.remoteAddress || ''
  // The Nuxt dev proxy hands requests to Nitro over an internal socket.
  const local = (import.meta.dev && !address) || ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
    || !local
    || getRequestHeader(event, 'sec-fetch-site') === 'cross-site') {
    throw createError({ statusCode: 403 })
  }
  setResponseHeader(event, 'cache-control', 'no-store')
  return readChronicle()
})
