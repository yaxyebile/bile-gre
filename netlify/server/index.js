import { createServer } from 'node:http'
import { app } from '../../server/index.js'

export default createServer(app)

export const config = {
  path: '/api/*',
}
