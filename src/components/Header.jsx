import { ArrowUpRight, Languages, Moon, Sun } from 'lucide-react'

export default function Header({ dark, onToggleTheme }) {
  return (
    <header className="site-header">
      <a className="brand" href="#top" aria-label="Somali Translate home">
        <span className="brand-mark"><Languages size={20} strokeWidth={2.1} /></span>
        <span className="brand-name">somali<span>translate</span></span>
      </a>
      <nav className="header-nav" aria-label="Main navigation">
        <a href="#translator" className="nav-link active">Translator</a>
        <a href="#history" className="nav-link">History</a>
        <a href="#about" className="nav-link">About</a>
      </nav>
      <div className="header-actions">
        <a className="header-cta" href="#translator">Start translating <ArrowUpRight size={15} /></a>
        <button className="theme-toggle" type="button" onClick={onToggleTheme} aria-label={`Switch to ${dark ? 'light' : 'dark'} mode`} title={`Switch to ${dark ? 'light' : 'dark'} mode`}>
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </header>
  )
}
