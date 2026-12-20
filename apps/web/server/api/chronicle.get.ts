import { readChronicle } from '../utils/store'

export default defineEventHandler(event => {
  requireLocal(event)
  return readChronicle()
})
