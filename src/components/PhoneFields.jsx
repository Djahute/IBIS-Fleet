import { useEffect, useId, useRef, useState } from 'react'
import { FlagImage, usePhoneInput } from 'react-international-phone'
import { ChevronDown } from 'lucide-react'
import { PHONE_COUNTRY_DATA, SEARCHABLE_PHONE_COUNTRIES } from '../lib/phoneData.js'
import { normalizePhoneInputValue, phoneValueForCountry } from '../lib/phoneUtils.js'

export function SearchablePhoneInput({ label, value, onChange, defaultCountry = 'gh', required = false, compact = false }) {
  const inputId = useId()
  const dropdownId = `${inputId}-countries`
  const containerRef = useRef(null)
  const selectorRef = useRef(null)
  const searchRef = useRef(null)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [preferredCountry, setPreferredCountry] = useState(defaultCountry)
  const normalizedValue = normalizePhoneInputValue(value, preferredCountry)
  const {
    inputValue,
    country,
    setCountry,
    handlePhoneValueChange,
    inputRef
  } = usePhoneInput({
    defaultCountry,
    countries: PHONE_COUNTRY_DATA,
    value: normalizedValue,
    disableDialCodeAndPrefix: true,
    disableDialCodePrefill: true,
    onChange: ({ phone, country: selectedCountry }) => {
      setPreferredCountry(selectedCountry.iso2)
      onChange(normalizePhoneInputValue(phone, selectedCountry.iso2))
    }
  })

  useEffect(() => setPreferredCountry(defaultCountry), [defaultCountry])

  useEffect(() => {
    if (dropdownOpen) searchRef.current?.focus()
  }, [dropdownOpen])

  useEffect(() => {
    if (!dropdownOpen) return undefined
    function closeOnOutsidePointer(event) {
      if (!containerRef.current?.contains(event.target)) setDropdownOpen(false)
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') {
        setDropdownOpen(false)
        selectorRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [dropdownOpen])

  const query = search.trim().toLowerCase()
  const filteredCountries = SEARCHABLE_PHONE_COUNTRIES.filter((option) => (
    !query
    || option.name.toLowerCase().includes(query)
    || `+${option.dialCode}`.includes(query)
    || option.dialCode.startsWith(query.replace(/^\+/, ''))
  ))
  const selectedCountry = SEARCHABLE_PHONE_COUNTRIES.find((option) => option.iso2 === country.iso2) || SEARCHABLE_PHONE_COUNTRIES[0]
  const heightClass = compact ? 'h-11' : 'h-12'

  function chooseCountry(nextCountry) {
    setPreferredCountry(nextCountry.iso2)
    setCountry(nextCountry.iso2, { focusOnInput: false })
    onChange(phoneValueForCountry(inputValue, nextCountry.iso2))
    setDropdownOpen(false)
    setSearch('')
  }

  return (
    <div className="min-w-0 text-sm font-semibold text-slateink">
      <label className="block" htmlFor={inputId}>{label}</label>
      <div ref={containerRef} className="relative mt-1.5 flex min-w-0 rounded-xl focus-within:ring-2 focus-within:ring-amber-500/25">
        <button
          ref={selectorRef}
          type="button"
          className={`inline-flex ${heightClass} shrink-0 items-center gap-2 rounded-l-xl border border-slate-700 border-r-0 bg-[#0d111a] px-3 text-xs font-bold text-amber-100 hover:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/40`}
          aria-label={`Select country, ${selectedCountry.name} +${selectedCountry.dialCode}`}
          aria-haspopup="listbox"
          aria-expanded={dropdownOpen}
          aria-controls={dropdownId}
          onClick={() => setDropdownOpen((open) => !open)}
        >
          <FlagImage iso2={selectedCountry.iso2} size={20} className="shrink-0 rounded-sm" aria-hidden="true" />
          <span>+{selectedCountry.dialCode}</span>
          <ChevronDown size={13} className={`shrink-0 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        <input
          id={inputId}
          ref={inputRef}
          className={`min-w-0 flex-1 rounded-r-xl border border-slate-700 border-l-0 bg-[#080E1E] px-3 text-white shadow-inner outline-none transition placeholder:text-slate-500 focus:border-amber-500 ${heightClass} ${compact ? '!py-2' : 'py-3'}`}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={inputValue}
          onChange={handlePhoneValueChange}
          placeholder={selectedCountry.iso2 === 'gh' ? '24 123 4567' : 'Phone number'}
          aria-label={label}
          required={required}
        />
        {dropdownOpen && (
          <div
            id={dropdownId}
            role="listbox"
            aria-label="Country options"
            className="absolute left-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-amber-400/30 bg-[#0d111a] shadow-2xl"
          >
            <div className="border-b border-slate-700/80 p-2">
              <input
                ref={searchRef}
                type="search"
                className="h-10 w-full rounded-lg border border-slate-700 bg-[#080E1E] px-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-amber-400 focus:ring-2 focus:ring-amber-500/25"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search country or +code"
                aria-label="Search country or dialing code"
                autoComplete="off"
              />
            </div>
            <div className="max-h-60 overflow-y-auto p-1">
              {filteredCountries.length ? filteredCountries.map((option) => (
                <button
                  key={option.iso2}
                  type="button"
                  role="option"
                  aria-selected={option.iso2 === selectedCountry.iso2}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-amber-400/10 ${option.iso2 === selectedCountry.iso2 ? 'bg-amber-400/10 text-amber-100' : 'text-slate-200'}`}
                  onClick={() => chooseCountry(option)}
                >
                  <FlagImage iso2={option.iso2} size={20} className="shrink-0 rounded-sm" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{option.name}</span>
                  <span className="shrink-0 tabular-nums text-slate-400">+{option.dialCode}</span>
                </button>
              )) : (
                <p className="px-3 py-4 text-center text-sm text-slate-400">No matching countries.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function GhanaPhoneField({ label, value, onChange, required = false, compact = false }) {
  return <SearchablePhoneInput label={label} value={value} onChange={onChange} defaultCountry="gh" required={required} compact={compact} />
}

export function InternationalPhoneField({ label = 'International Phone / WhatsApp', value, onChange, defaultCountry = 'gh', required = false, compact = false }) {
  return <SearchablePhoneInput label={label} value={value} onChange={onChange} defaultCountry={defaultCountry} required={required} compact={compact} />
}
