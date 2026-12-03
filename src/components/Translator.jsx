import { useId } from 'react'
import { ArrowLeftRight, AudioLines, Check, CircleStop, FileAudio2, LoaderCircle, Mic, RotateCcw, Upload } from 'lucide-react'
import LanguageSelector from './LanguageSelector.jsx'
import useAudioTranslation from '../hooks/useAudioTranslation.js'

const languageLabel = (code) => ({ so: 'Somali', en: 'English', auto: 'Auto-detect' })[code] || code
const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const audioExtension = (mimeType) => mimeType.includes('flac') ? 'flac' : mimeType.includes('wav') ? 'wav' : mimeType.includes('mp4') ? 'm4a' : 'mp3'

export default function Translator({
  sourceLanguage,
  setSourceLanguage,
  targetLanguage,
  setTargetLanguage,
  serviceConfigured,
  onSessionComplete,
}) {
  const fileInputId = useId()
  const audio = useAudioTranslation({ sourceLanguage, targetLanguage, onSessionComplete })
  const isRecording = audio.status === 'recording'
  const isProcessing = audio.status === 'processing'
  const locked = isRecording || isProcessing

  const swapLanguages = () => {
    if (locked) return
    const nextSource = targetLanguage
    setSourceLanguage(nextSource)
    setTargetLanguage(sourceLanguage === 'auto' ? 'so' : sourceLanguage)
  }
  const changeSource = (value) => {
    setSourceLanguage(value)
    if (value === targetLanguage) setTargetLanguage(value === 'so' ? 'en' : 'so')
  }
  const changeTarget = (value) => {
    setTargetLanguage(value)
    if (value === sourceLanguage) setSourceLanguage(value === 'so' ? 'en' : 'so')
  }
  const pickAudio = (event) => {
    audio.chooseFile(event.currentTarget.files?.[0])
    event.currentTarget.value = ''
  }

  return (
    <section className="translator-shell audio-translator" id="translator" aria-label="Audio translator">
      <div className="translator-topline">
        <div className="translator-title"><span className={`live-dot ${isRecording ? 'live-dot-active' : ''}`} /><span>AUDIO TRANSLATOR</span><span className="secure-label"><AudioLines size={13} /> ELEVENLABS DUBBING V1</span></div>
        <span className="shortcut-hint">Record a clip or upload audio</span>
      </div>

      <div className="language-bar audio-language-bar">
        <div className="language-side">
          <span className="language-caption">SPEAK IN</span>
          <LanguageSelector value={sourceLanguage} onChange={changeSource} allowAuto label="Spoken language" disabled={locked} />
        </div>
        <button className="swap-button" type="button" onClick={swapLanguages} disabled={locked} aria-label="Swap languages" title="Swap languages">
          <ArrowLeftRight size={17} />
        </button>
        <div className="language-side target-language-side">
          <span className="language-caption">HEAR IN</span>
          <LanguageSelector value={targetLanguage} onChange={changeTarget} label="Translated language" disabled={locked} />
        </div>
        <span className="translation-quality"><span className="quality-indicator" /> {languageLabel(sourceLanguage)} → {languageLabel(targetLanguage)}</span>
      </div>

      <div className={`audio-stage ${isRecording ? 'audio-stage-live' : ''}`} aria-live="polite">
        <div className="audio-orbit audio-orbit-one" /><div className="audio-orbit audio-orbit-two" />
        <div className={`audio-core ${isRecording ? 'audio-core-live' : ''}`}>
          {isProcessing ? <LoaderCircle size={28} className="spin-icon" /> : isRecording ? <AudioLines size={29} /> : audio.status === 'complete' ? <Check size={27} /> : <Mic size={26} />}
        </div>
        <div className={`audio-waveform ${isRecording || isProcessing ? 'waveform-active' : ''}`} aria-hidden="true">
          {Array.from({ length: 31 }, (_, index) => <span key={index} style={{ '--bar': `${12 + ((index * 17 + 13) % 31)}px`, '--delay': `${(index % 9) * -0.11}s` }} />)}
        </div>
        <div className="audio-status-line">
          <strong>{isProcessing ? 'Translating your audio…' : isRecording ? `Recording · ${formatTime(audio.recordingSeconds)}` : audio.status === 'complete' ? 'Your translated audio is ready' : audio.status === 'error' ? 'Audio needs attention' : audio.status === 'ready' ? 'Audio clip ready' : 'Speak, then listen'}</strong>
          <span>{isProcessing ? 'ElevenLabs is transcribing and dubbing your clip. This can take a short while.' : isRecording ? 'Speak clearly. Recordings stop automatically after 60 seconds.' : audio.status === 'complete' ? `${languageLabel(targetLanguage)} audio dubbed in the original speaker's voice · play it below or download it.` : audio.status === 'ready' ? 'Preview your recording, then translate it into the selected language.' : `Record or upload a clip in ${sourceLanguage === 'auto' ? 'Somali or English' : languageLabel(sourceLanguage)} to hear it in ${languageLabel(targetLanguage)}.`}</span>
        </div>
      </div>

      {(audio.sourceAudioUrl || audio.translatedAudioUrl) && (
        <div className="audio-file-panels">
          {audio.sourceAudioUrl && <div className="audio-file-panel"><div className="audio-file-heading"><FileAudio2 size={15} /><span>Original audio</span><small>{audio.fileName}</small></div><audio controls preload="metadata" src={audio.sourceAudioUrl}>Your browser cannot play this audio.</audio></div>}
          {audio.translatedAudioUrl && <div className="audio-file-panel translated-file-panel"><div className="audio-file-heading"><AudioLines size={15} /><span>{languageLabel(targetLanguage)} audio</span><small>Original voice preserved</small></div><audio controls autoPlay preload="auto" src={audio.translatedAudioUrl}>Your browser cannot play this audio.</audio><a className="audio-download" href={audio.translatedAudioUrl} download={`somali-translate-${targetLanguage}.${audioExtension(audio.translatedAudioType)}`}>Download translated audio</a></div>}
        </div>
      )}

      <div className="audio-controls">
        {isRecording ? (
          <button className="audio-main-button audio-stop-button" type="button" onClick={audio.stopRecording}><CircleStop size={18} /> Stop recording</button>
        ) : isProcessing ? (
          <button className="audio-main-button" type="button" disabled><LoaderCircle size={18} className="spin-icon" /> Translating audio…</button>
        ) : audio.status === 'ready' ? (
          <button className="audio-main-button" type="button" onClick={audio.translate} disabled={!serviceConfigured}><AudioLines size={18} /> Translate audio <span className="audio-button-arrow">→</span></button>
        ) : (
          <button className="audio-main-button" type="button" onClick={audio.startRecording} disabled={!serviceConfigured}><Mic size={18} /> Record audio <span className="audio-button-arrow">→</span></button>
        )}
        <div className="audio-secondary-actions">
          {!isRecording && !isProcessing && audio.status !== 'ready' && (
            <label className="audio-upload-button" htmlFor={fileInputId}><Upload size={15} /> Upload audio<input id={fileInputId} type="file" accept="audio/*" onChange={pickAudio} disabled={!serviceConfigured} /></label>
          )}
          {audio.status === 'ready' && <label className="audio-upload-button" htmlFor={fileInputId}><Upload size={15} /> Choose another<input id={fileInputId} type="file" accept="audio/*" onChange={pickAudio} disabled={!serviceConfigured} /></label>}
          {audio.status !== 'idle' && !isRecording && !isProcessing && <button className="audio-reset-button" type="button" onClick={audio.reset}><RotateCcw size={14} /> Start over</button>}
        </div>
      </div>
      <div className="audio-privacy"><span className="privacy-dot" /> Free-plan dubs include an ElevenLabs watermark. Transcription and dubbing usage may be charged to your account.</div>

      {audio.error && <div className="audio-error" role="alert"><span>!</span><p>{audio.error}</p><button type="button" onClick={audio.reset}>Clear</button></div>}

      {!serviceConfigured && <div className="provider-notice audio-provider-notice" role="status">
        <span className="provider-notice-icon"><FileAudio2 size={16} /></span>
        <p><strong>ElevenLabs audio translation is not configured.</strong> {import.meta.env.PROD
          ? <>Set <code>ELEVENLABS_API_KEY</code> in Netlify environment variables, then redeploy.</>
          : <>Add <code>ELEVENLABS_API_KEY</code> to the server-side <code>.env</code> file, then restart the server.</>}</p>
      </div>}
    </section>
  )
}
