import { useCallback, useEffect, useRef, useState } from 'react'

const MAX_RECORDING_SECONDS = 60
const MAX_AUDIO_BYTES = 25 * 1024 * 1024

function supportedRecordingType() {
  const choices = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm']
  return choices.find((type) => window.MediaRecorder?.isTypeSupported(type)) || ''
}

export default function useAudioTranslation({ sourceLanguage, targetLanguage, onSessionComplete }) {
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState('')
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [sourceAudio, setSourceAudio] = useState(null)
  const [sourceAudioUrl, setSourceAudioUrl] = useState('')
  const [translatedAudioUrl, setTranslatedAudioUrl] = useState('')
  const [fileName, setFileName] = useState('')
  const [durationSeconds, setDurationSeconds] = useState(0)
  const [translatedAudioType, setTranslatedAudioType] = useState('audio/mpeg')
  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const timerRef = useRef(null)
  const abortRef = useRef(null)
  const processingRef = useRef(false)
  const recordingStartingRef = useRef(false)
  const sourceUrlRef = useRef('')
  const translatedUrlRef = useRef('')
  const completionRef = useRef(onSessionComplete)

  useEffect(() => { completionRef.current = onSessionComplete }, [onSessionComplete])

  const stopStream = useCallback(() => {
    window.clearInterval(timerRef.current)
    timerRef.current = null
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const clearResult = useCallback(() => {
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current)
    if (translatedUrlRef.current) URL.revokeObjectURL(translatedUrlRef.current)
    sourceUrlRef.current = ''
    translatedUrlRef.current = ''
    setSourceAudioUrl('')
    setTranslatedAudioUrl('')
  }, [])

  const acceptAudio = useCallback((blob, name, duration = 0) => {
    if (!blob?.size) {
      setError('The audio clip is empty. Record or choose another clip.')
      setStatus('error')
      return
    }
    if (blob.size > MAX_AUDIO_BYTES) {
      setError('This recording is larger than 25 MB. Choose a shorter clip.')
      setStatus('error')
      return
    }
    clearResult()
    const url = URL.createObjectURL(blob)
    sourceUrlRef.current = url
    setSourceAudio(blob)
    setSourceAudioUrl(url)
    setFileName(name || 'audio-recording')
    setDurationSeconds(Math.round(duration))
    setError('')
    setStatus('ready')
  }, [clearResult])

  const startRecording = useCallback(async () => {
    if (status === 'recording' || status === 'processing' || recordingStartingRef.current) return
    recordingStartingRef.current = true
    setError('')
    clearResult()
    setSourceAudio(null)
    setFileName('')
    setDurationSeconds(0)
    setRecordingSeconds(0)
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error('Audio recording is not supported by this browser. Choose an audio file instead.')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      streamRef.current = stream
      const mimeType = supportedRecordingType()
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorderRef.current = recorder
      chunksRef.current = []
      const startedAt = Date.now()
      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data)
      }
      recorder.onerror = () => {
        stopStream()
        setError('The microphone recording stopped unexpectedly. Please try again.')
        setStatus('error')
      }
      recorder.onstop = () => {
        const duration = Math.min(MAX_RECORDING_SECONDS, (Date.now() - startedAt) / 1000)
        const type = recorder.mimeType || mimeType || 'audio/webm'
        const extension = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'
        acceptAudio(new Blob(chunksRef.current, { type }), `recording-${Date.now()}.${extension}`, duration)
        chunksRef.current = []
        recorderRef.current = null
        stopStream()
      }
      recorder.start(250)
      setStatus('recording')
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000)
        setRecordingSeconds(elapsed)
        if (elapsed >= MAX_RECORDING_SECONDS && recorder.state === 'recording') recorder.stop()
      }, 1000)
    } catch (recordError) {
      stopStream()
      setError(recordError.message || 'Could not access the microphone. Check browser permissions.')
      setStatus('error')
    } finally {
      recordingStartingRef.current = false
    }
  }, [acceptAudio, clearResult, status, stopStream])

  const stopRecording = useCallback(() => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }, [])

  const chooseFile = useCallback((file) => {
    if (!file) return
    if (!file.type.startsWith('audio/')) {
      setError('Choose an audio file such as MP3, WAV, M4A, OGG, or WEBM.')
      setStatus('error')
      return
    }
    acceptAudio(file, file.name)
  }, [acceptAudio])

  const translate = useCallback(async () => {
    if (!sourceAudio || status === 'processing' || processingRef.current) return
    processingRef.current = true
    setError('')
    if (translatedUrlRef.current) URL.revokeObjectURL(translatedUrlRef.current)
    translatedUrlRef.current = ''
    setTranslatedAudioUrl('')
    const controller = new AbortController()
    abortRef.current = controller
    let requestTimedOut = false
    const timeoutId = window.setTimeout(() => {
      requestTimedOut = true
      controller.abort()
    }, 4 * 60 * 1000 + 30_000)
    setStatus('processing')
    const query = new URLSearchParams({ sourceLanguage, targetLanguage })
    try {
      const response = await fetch(`/api/audio-translation?${query}`, {
        method: 'POST',
        headers: {
          'Content-Type': sourceAudio.type || 'audio/webm',
        },
        body: sourceAudio,
        signal: controller.signal,
      })
      if (!response.ok) {
        let message = 'ElevenLabs could not translate this audio. Please try again.'
        try { message = (await response.json()).error || message } catch { /* use generic message */ }
        throw new Error(message)
      }
      const translatedBlob = await response.blob()
      if (!translatedBlob.size) throw new Error('ElevenLabs returned an empty audio file.')
      if (await translatedBlob.slice(0, 1).text() === '{') {
        let message = 'ElevenLabs could not translate this audio. Please try again.'
        try { message = JSON.parse(await translatedBlob.text()).error || message } catch { /* use generic message */ }
        throw new Error(message)
      }
      const url = URL.createObjectURL(translatedBlob)
      translatedUrlRef.current = url
      setTranslatedAudioUrl(url)
      setTranslatedAudioType(translatedBlob.type || 'audio/mpeg')
      setStatus('complete')
      completionRef.current?.({
        fileName,
        durationSeconds,
        sourceLanguage,
        targetLanguage,
        createdAt: Date.now(),
      })
    } catch (translationError) {
      if (translationError.name !== 'AbortError' || requestTimedOut) {
        setError(requestTimedOut ? 'Audio translation timed out. Check the ElevenLabs job or try again with a shorter clip.' : translationError.message || 'Network error. Check your connection and try again.')
        setStatus('error')
      }
    } finally {
      window.clearTimeout(timeoutId)
      processingRef.current = false
      if (abortRef.current === controller) abortRef.current = null
    }
  }, [durationSeconds, fileName, sourceAudio, sourceLanguage, status, targetLanguage])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    stopStream()
    clearResult()
    setSourceAudio(null)
    setFileName('')
    setDurationSeconds(0)
    setRecordingSeconds(0)
    setError('')
    setStatus('idle')
  }, [clearResult, stopStream])

  useEffect(() => () => {
    abortRef.current?.abort()
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    stopStream()
    if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current)
    if (translatedUrlRef.current) URL.revokeObjectURL(translatedUrlRef.current)
  }, [stopStream])

  return {
    status,
    error,
    recordingSeconds,
    durationSeconds,
    fileName,
    sourceAudioUrl,
    translatedAudioUrl,
    translatedAudioType,
    startRecording,
    stopRecording,
    chooseFile,
    translate,
    reset,
    canTranslate: Boolean(sourceAudio) && status !== 'processing',
  }
}
