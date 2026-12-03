import 'dotenv/config'
import express from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const app = express()
const port = Number(process.env.PORT || 3001)
const directory = path.dirname(fileURLToPath(import.meta.url))
const distDirectory = path.resolve(directory, '../dist')
const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
const validLanguages = new Set(['so', 'en'])
const validSources = new Set(['so', 'en', 'auto'])
const maxAudioBytes = 25 * 1024 * 1024
const scribeApi = 'https://api.elevenlabs.io/v1/speech-to-text'
const dubbingProjectApi = 'https://api.elevenlabs.io/v1/dubbing/project'
const scribeLanguageCode = (language) => language === 'so' ? 'som' : language
const frontendOrigins = new Set((process.env.FRONTEND_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, ''))
  .filter(Boolean))

app.disable('x-powered-by')
app.use(express.json({ limit: '32kb' }))
app.use('/api', (request, response, next) => {
  const origin = request.get('origin')
  if (!origin) return request.method === 'OPTIONS' ? response.sendStatus(204) : next()

  const isLocalDevelopmentOrigin = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(origin)
  if (!frontendOrigins.has(origin) && !isLocalDevelopmentOrigin) {
    return response.status(403).json({ error: 'This website is not allowed to access the audio translation server.' })
  }

  response.set('Access-Control-Allow-Origin', origin)
  response.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  response.set('Access-Control-Allow-Headers', 'Content-Type')
  response.set('Vary', 'Origin')
  if (request.method === 'OPTIONS') return response.sendStatus(204)
  next()
})

app.get('/api/health', (_request, response) => {
  response.json({ ok: true, provider: 'ElevenLabs', audioTranslationConfigured: Boolean(apiKey) })
})

function apiErrorMessage(body, status, service) {
  let detail = ''
  try {
    const payload = JSON.parse(body)
    detail = payload.detail?.message || payload.detail || payload.message || payload.error || ''
    if (typeof detail !== 'string') detail = JSON.stringify(detail)
  } catch { /* retain the generic status message */ }

  if ((status === 401 || status === 403) && /missing the permission dubbing_write/i.test(detail)) {
    return 'The configured ElevenLabs API key is missing the dubbing_write permission. In the ElevenLabs dashboard, open Developers → API Keys and enable Dubbing write access for this key. If you replace the key, update the server .env file and restart the server.'
  }
  if (status === 401 || status === 403) return `ElevenLabs rejected the API key or this workspace does not have access to ${service}.`
  if (status === 429) return 'ElevenLabs is busy or the workspace has reached its limit. Wait a moment and try again.'
  return detail || `ElevenLabs could not process this audio with ${service} (HTTP ${status}).`
}

function providerErrorMessage(error, fallback) {
  if (typeof error === 'string') return error
  return error?.message || error?.detail?.message || fallback
}

async function getElevenLabsJson(url, signal, service) {
  const result = await fetch(url, { headers: { 'xi-api-key': apiKey }, signal })
  if (!result.ok) {
    const body = await result.text()
    throw new Error(apiErrorMessage(body, result.status, service))
  }
  return result.json()
}

function audioExtension(mimeType) {
  const normalized = mimeType.toLowerCase()
  if (normalized.includes('webm')) return 'webm'
  if (normalized.includes('ogg')) return 'ogg'
  if (normalized.includes('mp4') || normalized.includes('m4a')) return 'm4a'
  if (normalized.includes('wav')) return 'wav'
  if (normalized.includes('mpeg') || normalized.includes('mp3')) return 'mp3'
  if (normalized.includes('flac')) return 'flac'
  if (normalized.includes('aac')) return 'aac'
  if (normalized.includes('3gpp')) return '3gp'
  return 'audio'
}

function canonicalLanguage(languageCode) {
  if (languageCode === 'so' || languageCode === 'som') return 'so'
  if (languageCode === 'en' || languageCode === 'eng') return 'en'
  return null
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

app.post('/api/audio-translation', express.raw({ type: () => true, limit: maxAudioBytes }), async (request, response) => {
  const requestedSourceLanguage = String(request.query.sourceLanguage || 'auto')
  const targetLanguage = String(request.query.targetLanguage || '')
  const contentType = String(request.headers['content-type'] || '').split(';')[0].trim().toLowerCase()

  if (!apiKey) {
    response.status(503).json({ error: 'Add ELEVENLABS_API_KEY to the server .env file to enable audio translation.' })
    return
  }
  if (!validSources.has(requestedSourceLanguage) || !validLanguages.has(targetLanguage) || requestedSourceLanguage === targetLanguage) {
    response.status(400).json({ error: 'Choose Somali or English as the target, and a different source language.' })
    return
  }
  if (!contentType.startsWith('audio/')) {
    response.status(415).json({ error: 'Choose an audio recording to translate.' })
    return
  }
  if (!Buffer.isBuffer(request.body) || !request.body.length) {
    response.status(400).json({ error: 'The audio recording is empty. Record or choose another clip.' })
    return
  }

  const abortController = new AbortController()
  response.on('close', () => {
    if (!response.writableEnded) abortController.abort()
  })

  try {
    const fileName = `somali-translate-audio.${audioExtension(contentType)}`
    const audioBlob = new Blob([request.body], { type: contentType })
    const scribeForm = new FormData()
    scribeForm.append('file', audioBlob, fileName)
    scribeForm.append('model_id', 'scribe_v2')
    scribeForm.append('timestamps_granularity', 'none')
    scribeForm.append('tag_audio_events', 'false')
    if (requestedSourceLanguage !== 'auto') {
      // Scribe accepts ISO-639-3 for Somali; English remains ISO-639-1.
      scribeForm.append('language_code', scribeLanguageCode(requestedSourceLanguage))
    }

    const transcriptionResponse = await fetch(scribeApi, {
      method: 'POST',
      headers: { 'xi-api-key': apiKey },
      body: scribeForm,
      signal: abortController.signal,
    })
    if (!transcriptionResponse.ok) {
      const body = await transcriptionResponse.text()
      const message = apiErrorMessage(body, transcriptionResponse.status, 'Speech-to-Text')
      console.error(`ElevenLabs Scribe failed (${requestedSourceLanguage}): ${message}`)
      response.status(transcriptionResponse.status === 429 ? 429 : transcriptionResponse.status >= 500 ? 502 : transcriptionResponse.status)
        .json({ error: message })
      return
    }

    const transcription = await transcriptionResponse.json()
    if (!String(transcription.text || '').trim()) {
      response.status(422).json({ error: 'ElevenLabs Scribe could not hear speech in this recording. Try a clearer or longer clip.' })
      return
    }

    const detectedSourceLanguage = canonicalLanguage(transcription.language_code)
    if (!detectedSourceLanguage) {
      response.status(422).json({ error: 'This app translates Somali and English audio only. Scribe detected another language.' })
      return
    }
    if (requestedSourceLanguage !== 'auto' && detectedSourceLanguage !== requestedSourceLanguage) {
      response.status(422).json({
        error: `The selected source is ${requestedSourceLanguage === 'so' ? 'Somali' : 'English'}, but Scribe detected ${detectedSourceLanguage === 'so' ? 'Somali' : 'English'}. Change the spoken language and try again.`,
      })
      return
    }
    if (detectedSourceLanguage === targetLanguage) {
      response.status(400).json({ error: 'The recording and translated language are the same. Change the source or target language.' })
      return
    }

    const projectForm = new FormData()
    projectForm.append('file', audioBlob, fileName)
    projectForm.append('reference', `Somali Translate ${new Date().toISOString()}`)
    projectForm.append('model_id', 'dubbing_v1')
    // Dubbing Projects uses BCP-47/base language tags; Scribe above uses `som` for the same Somali audio.
    projectForm.append('source_language', detectedSourceLanguage)
    projectForm.append('target_language', targetLanguage)

    const projectResponse = await fetch(dubbingProjectApi, {
      method: 'POST',
      headers: { 'xi-api-key': apiKey },
      body: projectForm,
      signal: abortController.signal,
    })
    if (!projectResponse.ok) {
      const body = await projectResponse.text()
      const message = apiErrorMessage(body, projectResponse.status, 'Dubbing v1')
      console.error(`ElevenLabs Dubbing v1 rejected request (${detectedSourceLanguage} -> ${targetLanguage}): ${message}`)
      response.status(projectResponse.status === 429 ? 429 : projectResponse.status >= 500 ? 502 : projectResponse.status)
        .json({ error: message })
      return
    }

    const project = await projectResponse.json()
    const projectId = project.project_id
    let languageId = project.language_ids?.[0]
    if (!projectId) throw new Error('ElevenLabs did not return a dubbing project ID.')
    if (!languageId) {
      const refreshedProject = await getElevenLabsJson(`${dubbingProjectApi}/${encodeURIComponent(projectId)}`, abortController.signal, 'Dubbing v1')
      languageId = refreshedProject.language_ids?.[0]
    }
    if (!languageId) throw new Error('ElevenLabs did not create the requested target-language dub.')

    const deadline = Date.now() + 4 * 60 * 1000
    let latestProject = project
    let languageTarget
    while (Date.now() < deadline) {
      if (abortController.signal.aborted) return
      await sleep(1800)
      ;[latestProject, languageTarget] = await Promise.all([
        getElevenLabsJson(`${dubbingProjectApi}/${encodeURIComponent(projectId)}`, abortController.signal, 'Dubbing v1'),
        getElevenLabsJson(`${dubbingProjectApi}/${encodeURIComponent(projectId)}/language/${encodeURIComponent(languageId)}`, abortController.signal, 'Dubbing v1'),
      ])
      if (latestProject.status === 'failed') {
        throw new Error(providerErrorMessage(latestProject.error, 'ElevenLabs could not transcribe this recording for dubbing.'))
      }
      if (languageTarget.status === 'failed') {
        throw new Error(providerErrorMessage(languageTarget.error, 'ElevenLabs could not translate this recording.'))
      }
      if (languageTarget.status === 'completed') break
    }

    if (languageTarget?.status !== 'completed') {
      response.status(504).json({ error: 'This audio is taking longer than expected. Please try again later.' })
      return
    }

    const outputUrl = languageTarget.outputs?.lossless_audio
    if (!outputUrl) throw new Error('ElevenLabs completed the dub but did not return its audio file.')
    const audioResponse = await fetch(outputUrl, { signal: abortController.signal })
    if (!audioResponse.ok) throw new Error('ElevenLabs completed the dub, but the audio file could not be downloaded.')

    const resultType = audioResponse.headers.get('content-type') || 'audio/flac'
    response.set('Content-Type', resultType.toLowerCase().startsWith('audio/') ? resultType : 'audio/flac')
    response.set('Cache-Control', 'no-store')
    response.set('X-Audio-Translation-Provider', 'ElevenLabs')
    response.send(Buffer.from(await audioResponse.arrayBuffer()))
  } catch (error) {
    if (abortController.signal.aborted) return
    console.error('Audio translation failed:', error.message)
    response.status(502).json({ error: error.message || 'ElevenLabs could not translate this audio. Please try again.' })
  }
})

app.use((error, _request, response, next) => {
  if (response.headersSent) return next(error)
  if (error.type === 'entity.too.large') {
    response.status(413).json({ error: 'Audio files must be 25 MB or smaller.' })
    return
  }
  console.error('Audio request failed:', error.message)
  response.status(400).json({ error: 'Could not read the audio file. Try recording it again or choose another file.' })
})

app.use(express.static(distDirectory))
app.get('*', (_request, response) => response.sendFile(path.join(distDirectory, 'index.html'), (error) => {
  if (error) response.status(404).send('Build the frontend with npm run build first.')
}))

app.listen(port, () => {
  console.log(`Somali Translate server listening on http://localhost:${port}`)
})
