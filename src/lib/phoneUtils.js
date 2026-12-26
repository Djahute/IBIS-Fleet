import { SEARCHABLE_PHONE_COUNTRIES } from './phoneData.js'

export function normalizeGhanaPhoneNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.startsWith('0')) return `233${digits.slice(1)}`
  return digits
}

export function isValidGhanaPhoneNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  const local = digits.startsWith('233') ? `0${digits.slice(3)}` : digits
  const allowedPrefixes = new Set(['020', '024', '025', '026', '027', '050', '053', '054', '055', '056', '057', '059'])
  return /^0\d{9}$/.test(local)
    && allowedPrefixes.has(local.slice(0, 3))
    && !/^(\d)\1{6}$/.test(local.slice(3))
}

export function isValidE164PhoneNumber(phone) {
  return /^\+[1-9]\d{7,14}$/.test(String(phone || '').trim())
}

export function normalizeInternationalWhatsApp(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0')) return `233${digits.slice(1)}`
  return digits
}

export function ghanaNationalPhoneNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  const withoutCountryCode = digits.startsWith('233') ? digits.slice(3) : digits
  return withoutCountryCode.startsWith('0') ? withoutCountryCode.slice(1) : withoutCountryCode
}

export function ghanaPhoneE164(phone) {
  const national = ghanaNationalPhoneNumber(phone)
  return national ? `+233${national}` : ''
}

export function phoneCountryFromNumber(value, preferredCountry = '') {
  const raw = String(value || '').trim()
  if (!raw.startsWith('+')) return null
  const digits = raw.replace(/\D/g, '')
  return SEARCHABLE_PHONE_COUNTRIES.reduce((match, country) => {
    if (!digits.startsWith(country.dialCode)) return match
    return !match
      || country.dialCode.length > match.dialCode.length
      || (country.dialCode.length === match.dialCode.length && country.iso2 === preferredCountry)
      ? country
      : match
  }, null)
}

export function phoneNationalDigits(value, defaultCountry = 'gh') {
  const raw = String(value || '').trim()
  let digits = raw.replace(/\D/g, '')
  let countryIso2 = defaultCountry
  if (!digits) return ''
  if (raw.startsWith('+')) {
    const country = phoneCountryFromNumber(raw, defaultCountry)
    if (country) {
      digits = digits.slice(country.dialCode.length)
      countryIso2 = country.iso2
    }
  } else {
    const country = SEARCHABLE_PHONE_COUNTRIES.find((item) => item.iso2 === defaultCountry)
    if (country && digits.startsWith(country.dialCode)) digits = digits.slice(country.dialCode.length)
  }
  return digits.startsWith('0') && countryIso2 !== 'it' ? digits.slice(1) : digits
}

export function normalizePhoneInputValue(value, defaultCountry = 'gh') {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const country = (raw.startsWith('+') && phoneCountryFromNumber(raw, defaultCountry))
    || SEARCHABLE_PHONE_COUNTRIES.find((item) => item.iso2 === defaultCountry)
    || SEARCHABLE_PHONE_COUNTRIES.find((item) => item.iso2 === 'gh')
  const national = phoneNationalDigits(raw, country.iso2)
  return national ? `+${country.dialCode}${national}` : ''
}

export function phoneValueForCountry(value, countryIso2) {
  const country = SEARCHABLE_PHONE_COUNTRIES.find((item) => item.iso2 === countryIso2)
  if (!country) return ''
  const national = phoneNationalDigits(value, countryIso2)
  return national ? `+${country.dialCode}${national}` : ''
}

export function phoneCountryForResidence(residence) {
  const name = String(residence || '').replace(/\s*\(\+\d+\)\s*$/, '').trim().toLowerCase()
  return SEARCHABLE_PHONE_COUNTRIES.find((country) => country.name.toLowerCase() === name)?.iso2 || ''
}
