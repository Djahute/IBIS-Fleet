import { createClient } from '@supabase/supabase-js'

const configuredUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
const fallbackUrl = 'https://girdjeiyadeuvvltyztn.supabase.co'

function isHttpUrl(value) {
  try {
    const parsedUrl = new URL(value)
    return (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:') && Boolean(parsedUrl.hostname)
  } catch {
    return false
  }
}

const hasValidUrl = configuredUrl && isHttpUrl(configuredUrl)
const url = hasValidUrl ? configuredUrl : fallbackUrl

export const supabase = anonKey ? createClient(url, anonKey) : null
export const supabaseSetupMessage = !anonKey
  ? 'Supabase is not configured. Add VITE_SUPABASE_ANON_KEY to your environment, then reload.'
  : !hasValidUrl
    ? 'VITE_SUPABASE_URL is invalid. The Ibis Mobility & Fleet Services project endpoint is being used; correct this variable in Netlify.'
    : ''
