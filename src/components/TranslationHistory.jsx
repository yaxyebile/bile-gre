import { ArrowDownLeft, ArrowUpRight, AudioLines, Heart, Trash2 } from 'lucide-react'

const languageName = (code) => ({ so: 'Somali', en: 'English', auto: 'Auto-detect' })[code] || code
const durationLabel = (seconds = 0) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export default function TranslationHistory({ items, onToggleFavorite, onClear, favoritesOnly = false }) {
  const visibleItems = favoritesOnly ? items.filter((item) => item.favorite) : items

  return (
    <section className="history-section" id={favoritesOnly ? 'favorites' : 'history'}>
      <div className="section-heading history-heading">
        <div>
          <div className="eyebrow">YOUR LIBRARY</div>
          <h2>{favoritesOnly ? 'Favorite sessions' : 'Recent audio sessions'}</h2>
          <p>{favoritesOnly ? 'Keep useful audio sessions in your favorites.' : 'A private log of clips translated on this device.'}</p>
        </div>
        {!favoritesOnly && items.length > 0 && (
          <button className="text-button danger-button" type="button" onClick={onClear}>
            <Trash2 size={15} /> Clear history
          </button>
        )}
      </div>

      {visibleItems.length ? (
        <div className="history-grid">
          {visibleItems.slice(0, favoritesOnly ? 6 : 4).map((item) => (
            <article className="history-card" key={item.id}>
              <div className="history-card-top">
                <span className="direction-label">
                  {languageName(item.sourceLanguage)} <ArrowUpRight size={13} /> {languageName(item.targetLanguage)}
                </span>
                <button className={`icon-button favorite-button ${item.favorite ? 'is-favorite' : ''}`} type="button" onClick={() => onToggleFavorite(item.id)} aria-label={item.favorite ? 'Remove favorite' : 'Save favorite audio session'} title={item.favorite ? 'Remove favorite' : 'Save favorite audio session'}>
                  <Heart size={16} fill={item.favorite ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div className="history-content">
                <span className="history-source"><AudioLines size={13} /> {item.fileName || 'Audio clip'}</span>
                <span className="history-result"><ArrowDownLeft size={13} /> Translated audio · {durationLabel(item.durationSeconds)}</span>
              </div>
              <div className="history-time">{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(item.createdAt)}</div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-history">
          <span className="empty-icon"><Heart size={20} /></span>
          <div><strong>{favoritesOnly ? 'No favorite sessions yet' : 'Your history starts here'}</strong><span>{favoritesOnly ? 'Save a session with the heart icon.' : 'Completed audio translations will appear here.'}</span></div>
        </div>
      )}
    </section>
  )
}
