import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { app } from './index.js'

const directory = path.dirname(fileURLToPath(import.meta.url))
const distDirectory = path.resolve(directory, '../dist')
const port = Number(process.env.PORT || 3001)

app.use(express.static(distDirectory))
app.get('*', (_request, response) => response.sendFile(path.join(distDirectory, 'index.html'), (error) => {
  if (error) response.status(404).send('Build the frontend with npm run build first.')
}))

app.listen(port, () => {
  console.log(`Somali Translate server listening on http://localhost:${port}`)
})
