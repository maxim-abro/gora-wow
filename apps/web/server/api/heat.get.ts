import { readHeat } from '../utils/store'

export default defineEventHandler(event => {
  requireLocal(event)
  const { character } = getQuery(event)
  if (typeof character !== 'string' || !character || character.length > 128) throw createError({ statusCode: 400 })
  return readHeat(character)
})
