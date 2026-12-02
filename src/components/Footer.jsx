import { Languages } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="site-footer">
      <a className="brand footer-brand" href="#top">
        <span className="brand-mark"><Languages size={18} strokeWidth={2.1} /></span>
        <span className="brand-name">somali<span>translate</span></span>
      </a>
      <p>Connecting Somali and English through language.</p>
      <span className="footer-note">Made for clear communication <span aria-hidden="true">✳</span></span>
    </footer>
  )
}
