import { defaultCountries, parseCountry } from 'react-international-phone'

export const PREFERRED_PHONE_COUNTRIES = ['gh', 'gb', 'us', 'ca', 'de']

export const PHONE_COUNTRY_DATA = defaultCountries.map((country) => {
  if (country[1] === 'gh') {
    return [country[0], country[1], country[2], { default: '.. ... ....', '/^0/': '... ... ....' }]
  }
  if (country[1] === 'gb' && typeof country[3] === 'string') {
    return [country[0], country[1], country[2], { default: country[3], '/^0/': `.${country[3]}` }]
  }
  return country
})

export const SEARCHABLE_PHONE_COUNTRIES = PHONE_COUNTRY_DATA
  .map(parseCountry)
  .sort((left, right) => {
    const leftPriority = PREFERRED_PHONE_COUNTRIES.indexOf(left.iso2)
    const rightPriority = PREFERRED_PHONE_COUNTRIES.indexOf(right.iso2)
    if (leftPriority !== -1 || rightPriority !== -1) {
      if (leftPriority === -1) return 1
      if (rightPriority === -1) return -1
      if (leftPriority !== rightPriority) return leftPriority - rightPriority
    }
    return left.name.localeCompare(right.name)
  })
