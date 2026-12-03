import { useCallback, useEffect, useState } from 'react'
import { Check, Info } from 'lucide-react'
import Header from '../components/Header.jsx'
import Translator from '../components/Translator.jsx'
import TranslationHistory from '../components/TranslationHistory.jsx'
import Footer from '../components/Footer.jsx'
import { apiUrl } from '../lib/api.js'

const HISTORY_KEY = 'somali-audio-history-v2'

function readHistory() {
  try {
    const records = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]')
    return Array.isArray(records) ? records : []
  } catch {
    return []
  }
}

function readTheme() {
  try {
    return localStorage.getItem('somali-translate-theme') === 'dark'
  } catch {
    return false
  }
}

export default function Home() {
  const [sourceLanguage, setSourceLanguage] = useState('so')
  const [targetLanguage, setTargetLanguage] = useState('en')
  const [history, setHistory] = useState(readHistory)
  const [dark, setDark] = useState(readTheme)
  const [serviceStatus, setServiceStatus] = useState('checking')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try { localStorage.setItem('somali-translate-theme', dark ? 'dark' : 'light') } catch { /* optional */ }
  }, [dark])

  useEffect(() => {
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)) } catch { /* history is an optional convenience */ }
  }, [history])

  useEffect(() => {
    let disposed = false
    let controller
    const checkService = () => {
      controller?.abort()
      controller = new AbortController()
      fetch(apiUrl('/api/health'), { signal: controller.signal })
        .then((response) => {
          if (!response.ok) throw new Error('Health check failed')
          return response.json()
        })
        .then((data) => {
          if (!disposed) setServiceStatus(data.audioTranslationConfigured ? 'ready' : 'unconfigured')
        })
        .catch((error) => {
          if (!disposed && error.name !== 'AbortError') setServiceStatus('offline')
        })
    }
    const checkWhenVisible = () => {
      if (document.visibilityState === 'visible') checkService()
    }

    checkService()
    const refreshTimer = window.setInterval(checkService, 15000)
    window.addEventListener('focus', checkService)
    document.addEventListener('visibilitychange', checkWhenVisible)
    return () => {
      disposed = true
      controller?.abort()
      window.clearInterval(refreshTimer)
      window.removeEventListener('focus', checkService)
      document.removeEventListener('visibilitychange', checkWhenVisible)
    }
  }, [])

  const saveSession = useCallback((request) => {
    const record = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileName: request.fileName,
      durationSeconds: request.durationSeconds,
      sourceLanguage: request.sourceLanguage,
      targetLanguage: request.targetLanguage,
      createdAt: Date.now(),
      favorite: false,
    }
    setHistory((items) => {
      const alreadySaved = items.some((item) => item.fileName === record.fileName && item.sourceLanguage === record.sourceLanguage && item.targetLanguage === record.targetLanguage && Date.now() - item.createdAt < 3000)
      return alreadySaved ? items : [record, ...items].slice(0, 50)
    })
  }, [])

  const toggleFavorite = (id) => setHistory((items) => items.map((item) => item.id === id ? { ...item, favorite: !item.favorite } : item))

  return (
    <div id="top" className="app-page">
      <Header dark={dark} onToggleTheme={() => setDark((current) => !current)} />
      <main>
      <section className="hero-section">
          <div className="hero-copy animate-fade-up">
            <div className="eyebrow hero-eyebrow"><span className="eyebrow-line" /> LANGUAGE, BRIDGED</div>
            <h1>Speak Somali<br />&amp; English<br /><span>Hear it back.</span></h1>
            <p>Record or upload a short clip. Hear it spoken back in Somali or English.</p>
            <div className="hero-proof">
              <span className="proof-icon"><Check size={14} strokeWidth={2.7} /></span>
            <span>Audio in. Translated audio out.</span>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" />
            <div className="hero-globe"><span className="globe-latitude" /><span className="globe-longitude" /><span className="globe-center">S<span>↔</span>E</span></div>
            <div className="floating-note note-so"><span className="note-flag">🇸🇴</span><span>Isku xir</span><span className="note-dot" /></div>
            <div className="floating-note note-en"><span className="note-flag">🇬🇧</span><span>Connect</span><span className="note-dot" /></div>
            <span className="art-sparkle sparkle-a">✳</span><span className="art-sparkle sparkle-b">✳</span>
          </div>
        </section>

        <div className="content-wrap">
          <Translator
            sourceLanguage={sourceLanguage}
            setSourceLanguage={setSourceLanguage}
            targetLanguage={targetLanguage}
            setTargetLanguage={setTargetLanguage}
            serviceConfigured={serviceStatus === 'ready'}
            onSessionComplete={saveSession}
          />

          {serviceStatus !== 'checking' && serviceStatus !== 'ready' && (
            <div className="provider-notice" role="status">
              <span className="provider-notice-icon"><Info size={17} /></span>
              <p><strong>{serviceStatus === 'offline'
                ? (import.meta.env.PROD ? 'Translation API is unreachable' : 'Translation service is offline')
                : 'ElevenLabs audio translation is not configured'}</strong>
                {serviceStatus === 'offline'
                  ? (import.meta.env.PROD
                    ? ' Check VITE_API_BASE_URL and make sure the API service is running.'
                    : ' Start the local API server to enable audio translation.')
                  : (import.meta.env.PROD
                    ? " Set ELEVENLABS_API_KEY in the API service's environment, then restart that service."
                    : ' Add ELEVENLABS_API_KEY to the server .env file, then restart the server.')}
              </p>
            </div>
          )}

          <div className="supporting-sections">
            <TranslationHistory items={history} onToggleFavorite={toggleFavorite} onClear={() => setHistory([])} />
            <TranslationHistory items={history} onToggleFavorite={toggleFavorite} favoritesOnly />
          </div>

          <section className="about-card" id="about">
            <div className="about-icon"><Info size={19} /></div>
            <div className="about-copy">
              <div className="eyebrow">BUILT FOR CONNECTION</div>
              <h2>Two languages. A world of understanding.</h2>
              <p>Somali Translate turns spoken Somali into English audio and spoken English into Somali audio. Record a short clip or upload an audio file, then play or download the translated voice.</p>
            </div>
            <div className="about-languages"><span>🇸🇴</span><span className="about-arrow">↔</span><span>🇬🇧</span></div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
