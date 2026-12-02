import { ChevronDown } from 'lucide-react'

const LANGUAGES = [
  { code: 'so', name: 'Somali', flag: '🇸🇴' },
  { code: 'en', name: 'English', flag: '🇬🇧' },
]

export default function LanguageSelector({ value, onChange, allowAuto = false, label, disabled = false }) {
  const options = allowAuto
    ? [{ code: 'auto', name: 'Detect language', flag: '✨' }, ...LANGUAGES]
    : LANGUAGES

  return (
    <label className="language-select-wrap">
      <span className="sr-only">{label}</span>
      <select className="language-select" value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} disabled={disabled}>
        {options.map((language) => (
          <option value={language.code} key={language.code}>
            {language.flag}  {language.name}
          </option>
        ))}
      </select>
      <ChevronDown className="language-chevron" size={16} aria-hidden="true" />
    </label>
  )
}
