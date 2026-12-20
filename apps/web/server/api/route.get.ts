import { readRoute } from '../utils/store'

export default defineEventHandler(event => {
  requireLocal(event)
  const { id } = getQuery(event)
  if (typeof id !== 'string' || !/^[^/]+\/[^/]+$/.test(id)) throw createError({ statusCode: 400 })
  const data = readRoute(id)
  if (!data) throw createError({ statusCode: 404 })
  return data
})
