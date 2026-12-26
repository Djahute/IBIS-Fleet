import { useContext, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, CarFront, Check, ChevronRight, CircleCheck, Clock3, Eye, EyeOff, IdCard, LockKeyhole, MapPin, Phone, RefreshCw, ShieldCheck, Star, UserRound, MessageCircle } from 'lucide-react'
import { supabase, supabaseSetupMessage } from '../lib/supabase.js'
import { ANY_AVAILABLE_VEHICLE, DRIVER_AVATAR_BUCKET, GHANA_CARD_BUCKET, GREATER_ACCRA_RADAR_SECTORS, IBIS_WHATSAPP_NUMBER, REMITTANCE_NETWORKS, TRAFFITECH_CAMERA_FALLBACKS, buttonClass, inputClass, money, secondaryButtonClass } from '../lib/catalog.js'
import { AppShellContext } from '../components/Navbar.jsx'
import { Field, GoogleIcon, Notice } from '../components/CommonUI.jsx'
import { PerimeterRadar } from '../components/PerimeterRadar.jsx'
import { PortalProgressStep } from '../components/DriverPortalComponents.jsx'
import { Shell } from '../components/Navbar.jsx'
import { compressImage, driverPortraitImage, haversineDistanceMeters, initialBearingDegrees, mergeTraffitechCameras, playCameraProximityChime, readDriverRemittanceHistory, remittanceProofMetadata, showFloatingToast, writeDriverRemittanceHistory } from '../lib/helpers.js'
import { isValidGhanaPhoneNumber, normalizeGhanaPhoneNumber } from '../lib/phoneUtils.js'

export function DriverPortalPage() {
  const { portalDriver, setPortalDriver } = useContext(AppShellContext)
  const [phone, setPhone] = useState('')
  const [identifier, setIdentifier] = useState('')
  const identifierInputRef = useRef(null)
  const identifierTouchedRef = useRef(false)
  const [pin, setPin] = useState('')
  const [showPin, setShowPin] = useState(false)
  const [resetPinOpen, setResetPinOpen] = useState(false)
  const [resetIdentifier, setResetIdentifier] = useState('')
  const [resetIdentity, setResetIdentity] = useState('')
  const [resetPin, setResetPin] = useState('')
  const [resetPinConfirmation, setResetPinConfirmation] = useState('')
  const [showResetPin, setShowResetPin] = useState(false)
  const [resetPinBusy, setResetPinBusy] = useState(false)
  const [resetPinError, setResetPinError] = useState('')
  const [resetPinNotice, setResetPinNotice] = useState('')
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [savingAvatar, setSavingAvatar] = useState(false)
  const [googleAuthBusy, setGoogleAuthBusy] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [gps, setGps] = useState(null)
  const [gpsRefreshKey, setGpsRefreshKey] = useState(0)
  const [gpsError, setGpsError] = useState('')
  const [cameras, setCameras] = useState(TRAFFITECH_CAMERA_FALLBACKS)
  const [radarMessage, setRadarMessage] = useState('')
  const [radarError, setRadarError] = useState('')
  const [lockedSectorId, setLockedSectorId] = useState('')
  const [expandedProgressStep, setExpandedProgressStep] = useState('')
  const [showContractBreakdown, setShowContractBreakdown] = useState(false)
  const [cameraName, setCameraName] = useState('')
  const [speedZone, setSpeedZone] = useState('town')
  const [reportingCamera, setReportingCamera] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [soundError, setSoundError] = useState('')
  const [sosConfirmation, setSosConfirmation] = useState(false)
  const [sosBusy, setSosBusy] = useState(false)
  const [sosError, setSosError] = useState('')
  const [sosResult, setSosResult] = useState(null)
  const [remittanceHistory, setRemittanceHistory] = useState([])
  const [remittanceHistoryDriverId, setRemittanceHistoryDriverId] = useState('')
  const [paymentNetwork, setPaymentNetwork] = useState(REMITTANCE_NETWORKS[0])
  const [transactionReference, setTransactionReference] = useState('')
  const [amountPaid, setAmountPaid] = useState('')
  const [remittanceReceiptFile, setRemittanceReceiptFile] = useState(null)
  const [remittanceReceiptPreviewUrl, setRemittanceReceiptPreviewUrl] = useState('')
  const [remittanceSubmitting, setRemittanceSubmitting] = useState(false)
  const [remittanceError, setRemittanceError] = useState('')
  const [remittanceNotice, setRemittanceNotice] = useState('')
  const audioContextRef = useRef(null)
  const driverAuthTypeRef = useRef('pin')

  function persistDriverSession(nextProfile, nextPin = pin, nextIdentifier = identifier, authType = driverAuthTypeRef.current) {
    if (!nextProfile?.id) return
    try {
      window.localStorage.setItem('ibis_driver_session', JSON.stringify({
        profile: nextProfile,
        pin: nextPin,
        identifier: nextIdentifier,
        authType
      }))
    } catch (storageError) {
      setError(`Your Driver Portal session could not be saved on this device: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
    }
  }

  useEffect(() => {
    const queryIdentifier = new URLSearchParams(window.location.search).get('identifier')?.trim()
    if (!queryIdentifier || identifierTouchedRef.current || identifierInputRef.current?.value.trim()) return
    setIdentifier(queryIdentifier)
  }, [])
  const alertedCameraIds = useRef(new Set())
  const remittanceReceiptInputRef = useRef(null)

  function avatarStorageKey(driverId) {
    return `ibis_avatar_${driverId}`
  }

  function avatarPhotoStorageKey(driverId) {
    return `ibis_avatar_url_${driverId}`
  }

  function applySavedAvatarPreference(nextProfile) {
    if (!nextProfile?.id) return nextProfile
    try {
      const savedPhotoUrl = window.localStorage.getItem(avatarPhotoStorageKey(nextProfile.id))
      if (savedPhotoUrl) return { ...nextProfile, profile_photo_url: savedPhotoUrl, portal_avatar_key: null }
      const savedKey = window.localStorage.getItem(avatarStorageKey(nextProfile.id))
      if (savedKey && driverPortraitImage(nextProfile.gender, savedKey)) {
        return { ...nextProfile, portal_avatar_key: savedKey, profile_photo_url: null }
      }
      return nextProfile.profile_photo_url
        ? { ...nextProfile, portal_avatar_key: null }
        : nextProfile
    } catch (storageError) {
      setError(`The saved avatar preference could not be loaded: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      return nextProfile
    }
  }

  useEffect(() => {
    if (!profile?.id) {
      setRemittanceHistory([])
      setRemittanceHistoryDriverId('')
      return undefined
    }
    const driverId = String(profile.id)
    setRemittanceHistoryDriverId('')
    try {
      setRemittanceHistory(readDriverRemittanceHistory(profile.id).filter((record) => record && typeof record === 'object'))
      setRemittanceHistoryDriverId(driverId)
      setRemittanceError('')
    } catch (historyError) {
      setRemittanceHistory([])
      setRemittanceHistoryDriverId(driverId)
      setRemittanceError(`Saved remittance history could not be loaded: ${historyError instanceof Error ? historyError.message : 'browser storage is unavailable.'}`)
    }
  }, [profile?.id])

  useEffect(() => {
    if (!remittanceReceiptPreviewUrl) return undefined
    return () => URL.revokeObjectURL(remittanceReceiptPreviewUrl)
  }, [remittanceReceiptPreviewUrl])

  useEffect(() => {
    const resetGoogleAuthBusy = () => setGoogleAuthBusy(false)
    const resetGoogleAuthBusyWhenVisible = () => {
      if (document.visibilityState === 'visible') resetGoogleAuthBusy()
    }
    window.addEventListener('pageshow', resetGoogleAuthBusy)
    document.addEventListener('visibilitychange', resetGoogleAuthBusyWhenVisible)
    return () => {
      window.removeEventListener('pageshow', resetGoogleAuthBusy)
      document.removeEventListener('visibilitychange', resetGoogleAuthBusyWhenVisible)
    }
  }, [])

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    let savedDriverSession = null
    try {
      const savedValue = JSON.parse(window.localStorage.getItem('ibis_driver_session') || 'null')
      if (savedValue?.profile?.id) {
        savedDriverSession = savedValue
        driverAuthTypeRef.current = savedValue.authType === 'google' ? 'google' : 'pin'
        const savedProfile = applySavedAvatarPreference(savedValue.profile)
        setProfile(savedProfile)
        setPortalDriver(savedProfile)
        setPhone(savedProfile.phone || '')
        setIdentifier(savedValue.identifier || savedProfile.email || savedProfile.phone || '')
        setPin(typeof savedValue.pin === 'string' ? savedValue.pin : '')
      }
    } catch (storageError) {
      setError(`Your saved Driver Portal session could not be loaded: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
    }
    async function syncAuthenticatedProfile(session) {
      if (!active) return
      if (!session?.user) {
        if (savedDriverSession?.authType === 'pin' && savedDriverSession.identifier && /^\d{4}$/.test(savedDriverSession.pin || '')) {
          try {
            const { data, error: profileError } = await supabase.rpc('get_driver_portal_profile', {
              p_identifier: savedDriverSession.identifier,
              p_pin: savedDriverSession.pin
            })
            if (profileError) throw profileError
            const profileData = Array.isArray(data) ? data[0] : data
            if (!profileData) throw new Error('The saved Driver Portal credentials could not be verified. Sign in again.')
            const { data: avatarPreferences, error: avatarError } = await supabase.rpc('get_driver_portal_avatar_preferences', {
              p_identifier: savedDriverSession.identifier,
              p_pin: savedDriverSession.pin
            })
            if (avatarError) throw avatarError
            if (!active) return
            const nextProfile = applySavedAvatarPreference({ ...profileData, ...avatarPreferences })
            savedDriverSession = { ...savedDriverSession, profile: nextProfile }
            setProfile(nextProfile)
            setPortalDriver(nextProfile)
            setPhone(nextProfile.phone || '')
            setIdentifier(savedDriverSession.identifier)
            setPin(savedDriverSession.pin)
            setError('')
          } catch (profileError) {
            if (active) setError(profileError instanceof Error ? `Your saved Driver Portal session could not be refreshed: ${profileError.message}` : 'Your saved Driver Portal session could not be refreshed.')
          }
          return
        }
        setProfile(null)
        setPortalDriver(null)
        setPhone('')
        setPin('')
        return
      }
      try {
        const googleIdentity = session.user.identities?.find((identity) => identity.provider === 'google')
        const identityData = googleIdentity?.identity_data
        const verifiedEmail = String(identityData?.email || '').trim().toLowerCase()
        const sessionEmail = String(session.user.email || '').trim().toLowerCase()
        const emailVerified = identityData?.email_verified === true
          || identityData?.email_verified === 'true'
          || (identityData?.email_verified == null && Boolean(session.user.email_confirmed_at))
        if (!googleIdentity || !verifiedEmail || !emailVerified || verifiedEmail !== sessionEmail) {
          throw new Error('Continue with a Google account that has a verified email address.')
        }
        const { data, error: authProfileError } = await supabase.rpc('get_driver_portal_profile_by_auth')
        if (authProfileError) throw authProfileError
        if (!data) {
          throw new Error(`No driver application matches the verified Google email ${verifiedEmail}. Use the email from your application or sign in with your phone and PIN.`)
        }
        if (!active) return
        const { data: avatarPreferences, error: avatarError } = await supabase.rpc('get_driver_portal_avatar_preferences')
        if (avatarError) throw avatarError
        if (!active) return
        setError('')
        const nextProfile = applySavedAvatarPreference({ ...data, ...avatarPreferences })
        const savedPin = savedDriverSession?.profile?.id === nextProfile.id && typeof savedDriverSession.pin === 'string'
          ? savedDriverSession.pin
          : ''
        driverAuthTypeRef.current = 'google'
        savedDriverSession = {
          profile: nextProfile,
          pin: savedPin,
          identifier: nextProfile.email || nextProfile.phone || '',
          authType: 'google'
        }
        setProfile(nextProfile)
        setPortalDriver(nextProfile)
        setPhone(data.phone || '')
        setIdentifier(savedDriverSession.identifier)
        setPin(savedPin)
        setAvatarFailed(false)
      } catch (authProfileError) {
        const message = authProfileError instanceof Error
          ? authProfileError.message
          : typeof authProfileError === 'string' && authProfileError.trim()
            ? authProfileError.trim()
            : authProfileError && typeof authProfileError === 'object' && 'message' in authProfileError
              ? String(authProfileError.message)
              : 'The signed-in account could not be matched to a driver profile.'
        if (active) setError(message)
      }
    }
    supabase.auth.getSession()
      .then(({ data, error: sessionError }) => {
        if (sessionError) throw sessionError
        return syncAuthenticatedProfile(data.session)
      })
      .catch((sessionError) => {
        if (active) setError(sessionError instanceof Error ? sessionError.message : 'Driver Portal authentication could not be checked.')
      })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => syncAuthenticatedProfile(session))
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [setPortalDriver])

  useEffect(() => {
    if (profile?.id) persistDriverSession(profile)
  }, [profile, pin, identifier])

  useEffect(() => {
    const handleGlobalSignOut = () => {
      try {
        window.localStorage.removeItem('ibis_driver_session')
      } catch (storageError) {
        setError(`Your Driver Portal session could not be cleared: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      }
      driverAuthTypeRef.current = 'pin'
      setProfile(null)
      setPortalDriver(null)
      setPin('')
      setGps(null)
      setLockedSectorId('')
      setExpandedProgressStep('')
      setShowContractBreakdown(false)
      setSosResult(null)
      setSosConfirmation(false)
      alertedCameraIds.current.clear()
    }
    window.addEventListener('ibis-global-signout', handleGlobalSignOut)
    return () => window.removeEventListener('ibis-global-signout', handleGlobalSignOut)
  }, [setPortalDriver])

  async function continueWithGoogle() {
    if (!supabase) { setError(supabaseSetupMessage); return }
    setGoogleAuthBusy(true)
    setError('')
    try {
      await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/driver-portal` }
      })
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Google sign-in could not be started.')
    } finally {
      setGoogleAuthBusy(false)
    }
  }

  useEffect(() => {
    if (profile) return undefined
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setPin('')
        setError('')
      }
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [profile])

  useEffect(() => {
    if (!profile?.id || !supabase) return undefined
    let active = true
    async function loadCameras() {
      try {
        const { data, error: cameraError } = await supabase
          .from('traffitech_cameras')
          .select('id, location_name, corridor, latitude, longitude, speed_limit_kmh, verified')
          .eq('verified', true)
        if (!active) return
        if (cameraError) {
          setRadarMessage(`Live camera data is unavailable: ${cameraError.message}`)
          return
        }
        setCameras(mergeTraffitechCameras(data || []))
        setRadarMessage('')
      } catch (cameraError) {
        if (active) setRadarMessage(`Live camera data is unavailable: ${cameraError instanceof Error ? cameraError.message : 'network request failed.'}`)
      }
    }
    loadCameras()
    return () => { active = false }
  }, [profile?.id])

  useEffect(() => {
    if (!profile?.id) return undefined
    setGps(null)
    if (!navigator.geolocation) {
      setGpsError('Device GPS is unavailable; the radar is using a verified Greater Accra sector.')
      return undefined
    }
    setGpsError('')
    const watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setGps({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
          speedKmh: coords.speed == null ? null : Math.max(0, Math.round(coords.speed * 3.6))
        })
        setGpsError('')
      },
      (locationError) => {
        const messages = {
          1: 'Location permission is unavailable; the radar is using a verified Greater Accra sector.',
          2: 'Device location could not be determined; the radar is using a verified Greater Accra sector.',
          3: 'Device GPS timed out; the radar is using a verified Greater Accra sector.'
        }
        setGps(null)
        setGpsError(messages[locationError.code] || 'Live location is currently unavailable.')
      },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 6000 }
    )
    return () => navigator.geolocation.clearWatch(watchId)
  }, [profile?.id, gpsRefreshKey])

  useEffect(() => {
    if (!gps) return
    const cameraIds = new Set(cameras.map((camera) => String(camera.id)))
    alertedCameraIds.current.forEach((id) => {
      if (!cameraIds.has(id)) alertedCameraIds.current.delete(id)
    })
    cameras.forEach((camera) => {
      const distance = haversineDistanceMeters(gps.latitude, gps.longitude, Number(camera.latitude), Number(camera.longitude))
      const id = String(camera.id)
      const gpsIsAccurate = Number.isFinite(gps.accuracy) && gps.accuracy <= 120
      if (!gpsIsAccurate) alertedCameraIds.current.delete(id)
      if (distance > 450) alertedCameraIds.current.delete(id)
      if (gpsIsAccurate && distance <= 400 && !alertedCameraIds.current.has(id) && soundEnabled) {
        const played = playCameraProximityChime(audioContextRef.current)
        if (played) alertedCameraIds.current.add(id)
      }
    })
  }, [gps, cameras, soundEnabled])

  useEffect(() => () => {
    const audioContext = audioContextRef.current
    if (audioContext && audioContext.state !== 'closed') audioContext.close()
  }, [])

  function enableProximitySound() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) {
      setSoundError('This browser does not support Web Audio proximity alerts.')
      return
    }
    try {
      if (!audioContextRef.current) audioContextRef.current = new AudioContextClass()
      audioContextRef.current.resume()
        .then(() => {
          setSoundEnabled(true)
          setSoundError('')
        })
        .catch((audioError) => setSoundError(audioError instanceof Error ? audioError.message : 'Proximity sound could not be enabled.'))
    } catch (audioError) {
      setSoundError(audioError instanceof Error ? audioError.message : 'Proximity sound could not be enabled.')
    }
  }

  async function reportCamera() {
    setRadarError('')
    setRadarMessage('')
    if (!supabase) { setRadarError(supabaseSetupMessage); return }
    if (!gps) { setRadarError('Wait for a live GPS location before pinning a camera.'); return }
    if (!Number.isFinite(gps.accuracy) || gps.accuracy > 120) {
      setRadarError('GPS accuracy must be 120m or better before pinning a camera.')
      return
    }
    if (!['Verified', 'Placed'].includes(profile?.vetting_status)) {
      setRadarError('Camera reports are available to verified and placed drivers.')
      return
    }
    if (gps.speedKmh != null && gps.speedKmh > 5) {
      setRadarError('For your safety, pull over before submitting a camera location.')
      return
    }
    if (!cameraName.trim()) { setRadarError('Enter a short location name for this camera.'); return }
    setReportingCamera(true)
    try {
      const { data, error: reportError } = await supabase.rpc('report_traffitech_camera', {
        p_phone: phone,
        p_pin: pin,
        p_location_name: cameraName.trim(),
        p_latitude: gps.latitude,
        p_longitude: gps.longitude,
        p_speed_limit_kmh: speedZone === 'town' ? 50 : 90
      })
      if (reportError) throw reportError
      if (data?.auth_error) throw new Error(data.auth_error)
      if (!data?.camera) throw new Error('The camera report was accepted without a camera record.')
      setCameras((current) => mergeTraffitechCameras([...current, data.camera]))
      setCameraName('')
      setRadarMessage('Camera location reported and added to the shared radar.')
      showFloatingToast('Camera pin added to TraffiTech radar')
    } catch (reportError) {
      setRadarError(reportError instanceof Error ? reportError.message : 'The camera location could not be submitted.')
    } finally {
      setReportingCamera(false)
    }
  }

  async function triggerSos() {
    setSosBusy(true)
    setSosError('')
    if (!supabase) {
      setSosError(supabaseSetupMessage)
      setSosBusy(false)
      return
    }
    try {
      const location = await new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
          reject(new Error('Location services are unavailable. Call emergency services directly.'))
          return
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: 15000
        })
      })
      const { coords } = location
      if (coords.accuracy != null && coords.accuracy > 1000) {
        setSosError(`GPS accuracy is too low (±${Math.round(coords.accuracy)}m). Move outdoors and try again, or call emergency services directly.`)
        setSosBusy(false)
        return
      }
      const { data, error: alertError } = await supabase.rpc('trigger_driver_sos', {
        p_phone: phone,
        p_pin: pin,
        p_latitude: coords.latitude,
        p_longitude: coords.longitude,
        p_accuracy: coords.accuracy
      })
      if (alertError) throw alertError
      if (data?.auth_error) throw new Error(data.auth_error)
      if (!data?.google_maps_url) throw new Error('The SOS was sent, but its live map location was not returned.')
      setGps({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        speedKmh: coords.speed == null ? null : Math.max(0, Math.round(coords.speed * 3.6))
      })
      setGpsError('')
      setSosResult(data)
      setSosConfirmation(false)
    } catch (alertError) {
      const isLocationError = alertError && typeof alertError === 'object'
        && 'code' in alertError && [1, 2, 3].includes(alertError.code)
      const message = isLocationError
        ? 'Your live location could not be retrieved. Use the Police 191 or Emergency 112 buttons while you check location permission.'
        : alertError instanceof Error ? alertError.message : 'The Emergency SOS could not be sent.'
      setSosError(message)
    } finally {
      setSosBusy(false)
    }
  }

  async function logIn(event) {
    event.preventDefault()
    const trimmedIdentifier = identifier.trim()
    const isEmail = trimmedIdentifier.includes('@')
    if (!trimmedIdentifier) { setError('Enter your Email Address or Phone Number.'); return }
    if (!isEmail && !isValidGhanaPhoneNumber(trimmedIdentifier)) {
      setError('Enter a valid email address or Ghana phone number, such as 024 123 4567 or +233 24 123 4567.')
      return
    }
    if (!/^\d{4}$/.test(pin)) { setError('Enter your four-digit Portal PIN.'); return }
    if (!supabase) { setError(supabaseSetupMessage); return }
    enableProximitySound()
    setBusy(true)
    setError('')
    let profileData
    try {
      const { data, error: loginError } = await supabase.rpc('get_driver_portal_profile', {
        p_identifier: trimmedIdentifier,
        p_pin: pin
      })
      if (loginError) throw loginError
      profileData = Array.isArray(data) ? data[0] : data
    } catch (loginError) {
      const message = loginError instanceof Error
        ? loginError.message
        : loginError && typeof loginError === 'object' && typeof loginError.message === 'string'
          ? loginError.message
          : typeof loginError === 'string' && loginError.trim()
            ? loginError.trim()
            : 'An unexpected error prevented the Driver Portal from opening.'
      setError(message)
      setBusy(false)
      return
    }
    if (profileData?.auth_error) {
      setError(profileData.auth_error)
      setBusy(false)
      return
    }
    if (!profileData) {
      setError(`No driver profile matched that ${isEmail ? 'email address' : 'phone number'} and PIN. Check both values and try again.`)
      setBusy(false)
      return
    }
    driverAuthTypeRef.current = 'pin'
    setPhone(profileData.phone || '')
    setIdentifier(trimmedIdentifier)
    setAvatarFailed(false)
    let avatarPreferences = {}
    try {
      const { data: fetchedAvatarPreferences, error: avatarError } = await supabase.rpc('get_driver_portal_avatar_preferences', {
        p_identifier: trimmedIdentifier,
        p_pin: pin
      })
      if (avatarError) throw avatarError
      avatarPreferences = fetchedAvatarPreferences || {}
    } catch (avatarError) {
      const message = avatarError instanceof Error
        ? avatarError.message
        : avatarError && typeof avatarError === 'object' && typeof avatarError.message === 'string'
          ? avatarError.message
          : 'Avatar preferences are currently unavailable.'
      setError(`Driver profile loaded, but avatar preferences could not be loaded: ${message}`)
    }
    const nextProfile = applySavedAvatarPreference({ ...profileData, ...avatarPreferences })
    setProfile(nextProfile)
    setPortalDriver(nextProfile)
    setBusy(false)
  }

  async function resetDriverPin(event) {
    event.preventDefault()
    setResetPinError('')
    setResetPinNotice('')
    const trimmedIdentifier = resetIdentifier.trim()
    const isEmail = trimmedIdentifier.includes('@')
    if (!trimmedIdentifier || (!isEmail && !isValidGhanaPhoneNumber(trimmedIdentifier))) {
      setResetPinError('Enter the registered email address or a valid Ghana phone number.')
      return
    }
    if (!resetIdentity.trim()) {
      setResetPinError('Enter your registered Ghana Card Number or full name.')
      return
    }
    if (!/^\d{4}$/.test(resetPin)) {
      setResetPinError('Choose a new PIN with exactly four digits.')
      return
    }
    if (resetPin !== resetPinConfirmation) {
      setResetPinError('The new PIN entries do not match.')
      return
    }
    if (!supabase) {
      setResetPinError(supabaseSetupMessage)
      return
    }
    setResetPinBusy(true)
    try {
      const { data, error: resetError } = await supabase.rpc('reset_driver_portal_pin', {
        p_identifier: trimmedIdentifier,
        p_identity: resetIdentity.trim(),
        p_new_pin: resetPin
      })
      if (resetError) throw resetError
      if (!data) throw new Error('Those details could not be verified. Check them and try again, or contact the Weija Desk.')
      setResetPinNotice('Your PIN has been reset. Sign in with your new 4-digit PIN.')
      setResetPinOpen(false)
      setResetIdentifier('')
      setResetIdentity('')
      setResetPin('')
      setResetPinConfirmation('')
      setIdentifier(trimmedIdentifier)
      setPin('')
    } catch (resetError) {
      setResetPinError(resetError instanceof Error ? resetError.message : 'Your PIN could not be reset. Please try again or contact the Weija Desk.')
    } finally {
      setResetPinBusy(false)
    }
  }

  function selectRemittanceReceipt(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setRemittanceReceiptFile(null)
      setRemittanceReceiptPreviewUrl('')
      event.currentTarget.value = ''
      setRemittanceError('Choose an image screenshot for the remittance receipt.')
      return
    }
    try {
      setRemittanceReceiptPreviewUrl(URL.createObjectURL(file))
      setRemittanceReceiptFile(file)
      setRemittanceError('')
      setRemittanceNotice('')
    } catch (previewError) {
      setRemittanceReceiptFile(null)
      setRemittanceReceiptPreviewUrl('')
      event.currentTarget.value = ''
      setRemittanceError(previewError instanceof Error ? `The receipt preview could not be created: ${previewError.message}` : 'The receipt preview could not be created.')
    }
  }

  async function submitRemittanceProof(event) {
    event.preventDefault()
    setRemittanceError('')
    setRemittanceNotice('')
    if (!supabase) { setRemittanceError(supabaseSetupMessage); return }
    if (!profile?.id || profile.vetting_status !== 'Placed') {
      setRemittanceError('Weekly remittance proof is available after a vehicle is assigned.')
      return
    }
    if (!transactionReference.trim()) {
      setRemittanceError('Enter the transaction ID or reference.')
      return
    }
    const parsedAmount = Number(amountPaid)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setRemittanceError('Enter an amount paid greater than GHS 0.')
      return
    }
    if (!remittanceReceiptFile) {
      setRemittanceError('Upload a receipt screenshot before submitting.')
      return
    }

    setRemittanceSubmitting(true)
    try {
      const compressedReceipt = await compressImage(remittanceReceiptFile, 1200)
      if (compressedReceipt.size > 5 * 1024 * 1024) {
        throw new Error('The compressed receipt exceeds the 5 MB upload limit. Choose a smaller screenshot.')
      }
      const paymentId = crypto.randomUUID()
      const submittedAt = new Date().toISOString()
      const proof = {
        paymentId,
        driverId: String(profile.id),
        driverName: String(profile.full_name || 'Driver'),
        driverPhone: String(profile.phone || phone || ''),
        paymentNetwork,
        transactionReference: transactionReference.trim(),
        amountPaid: Number(parsedAmount.toFixed(2)),
        status: 'Pending Verification',
        submittedAt,
        receiptPath: `${paymentId}.jpg`,
        version: 1
      }
      const { error: uploadError } = await supabase.storage
        .from(GHANA_CARD_BUCKET)
        .upload(proof.receiptPath, compressedReceipt, {
          contentType: 'image/jpeg',
          cacheControl: '3600',
          upsert: false,
          metadata: remittanceProofMetadata(proof, proof.status, proof.version)
        })
      if (uploadError) throw uploadError

      setRemittanceHistory((current) => [proof, ...current.filter((record) => record.paymentId !== paymentId)])
      setRemittanceHistoryDriverId(String(profile.id))
      let localHistoryWarning = ''
      try {
        const savedHistory = readDriverRemittanceHistory(profile.id)
        writeDriverRemittanceHistory(profile.id, [proof, ...savedHistory.filter((record) => record.paymentId !== paymentId)])
      } catch (storageError) {
        localHistoryWarning = `The proof was uploaded, but this device could not save its local history: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`
      }
      setRemittanceNotice('Receipt submitted. Status: Pending Verification.')
      if (localHistoryWarning) setRemittanceError(localHistoryWarning)
      showFloatingToast('Weekly remittance proof submitted')
      setTransactionReference('')
      setAmountPaid('')
      setRemittanceReceiptFile(null)
      setRemittanceReceiptPreviewUrl('')
      if (remittanceReceiptInputRef.current) remittanceReceiptInputRef.current.value = ''
    } catch (uploadError) {
      setRemittanceError(uploadError instanceof Error ? uploadError.message : 'The remittance proof could not be submitted.')
    } finally {
      setRemittanceSubmitting(false)
    }
  }

  async function uploadProfilePhoto(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!canEditPortrait) { setError('Only the signed-in driver can change this profile photo.'); return }
    if (!file.type.startsWith('image/')) { setError('Choose a valid image file for your profile photo.'); return }
    if (!supabase || !profile) { setError(supabaseSetupMessage || 'Log in before changing your profile photo.'); return }
    setBusy(true)
    setSavingAvatar(true)
    setError('')
    try {
      const compressedPhoto = await compressImage(file, 600)
      const photoPath = `${profile.id}/${crypto.randomUUID()}.jpg`
      const { error: uploadError } = await supabase.storage
        .from(DRIVER_AVATAR_BUCKET)
        .upload(photoPath, compressedPhoto, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
      if (uploadError) { setError(`Your profile photo could not be uploaded: ${uploadError.message}`); return }
      const photoUrl = supabase.storage.from(DRIVER_AVATAR_BUCKET).getPublicUrl(photoPath).data.publicUrl
      const { data: authSession } = await supabase.auth.getSession()
      const { data: updateData, error: updateError } = authSession.session?.user
        ? await supabase.rpc('update_driver_profile_photo_by_auth', { p_photo_url: photoUrl })
        : await supabase.rpc('update_driver_profile_photo', {
            p_phone: phone,
            p_pin: pin,
            p_photo_url: photoUrl
          })
      if (updateError) { setError(`The photo uploaded, but could not be linked to your profile: ${updateError.message}`); return }
      if (!updateData) { setError('The photo uploaded, but the profile update was not authorized. Sign in again and retry.'); return }
      try {
        window.localStorage.setItem(avatarPhotoStorageKey(profile.id), photoUrl)
        window.localStorage.removeItem(avatarStorageKey(profile.id))
      } catch (storageError) {
        setError(`The custom photo was saved, but its preference could not be saved on this device: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      }
      setAvatarFailed(false)
      const nextProfile = { ...profile, profile_photo_url: photoUrl, portal_avatar_key: null }
      setProfile(nextProfile)
      setPortalDriver(nextProfile)
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'The profile photo could not be saved.')
    } finally {
      setBusy(false)
      setSavingAvatar(false)
    }
  }

  async function refreshProfile() {
    if (!supabase) { setError(supabaseSetupMessage); return }
    setBusy(true)
    setError('')
    try {
      const { data: authSession } = await supabase.auth.getSession()
      const profileResult = authSession.session?.user
        ? await supabase.rpc('get_driver_portal_profile_by_auth')
        : await supabase.rpc('get_driver_portal_profile', {
            p_identifier: identifier || phone,
            p_pin: pin
          })
      const { data, error: refreshError } = profileResult
      if (refreshError) { setError('Your profile could not be refreshed. Please log in again.'); return }
      if (data?.auth_error) { setError(data.auth_error); return }
      if (!data) { setError('Your profile could not be refreshed. Please log in again.'); return }
      const avatarResult = authSession.session?.user
        ? await supabase.rpc('get_driver_portal_avatar_preferences')
        : await supabase.rpc('get_driver_portal_avatar_preferences', {
            p_identifier: identifier || phone,
            p_pin: pin
          })
      if (avatarResult.error) throw avatarResult.error
      const nextProfile = applySavedAvatarPreference({ ...data, ...avatarResult.data })
      setProfile(nextProfile)
      setPortalDriver(nextProfile)
      setAvatarFailed(false)
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : 'Your profile could not be refreshed.')
    } finally {
      setBusy(false)
    }
  }

  async function saveAvatarSelection(avatarKey) {
    if (!canEditPortrait) { setError('Only the signed-in driver can change this portrait.'); return }
    if (!supabase || !profile) { setError('Log in before selecting an avatar.'); return }
    const optimisticProfile = { ...profile, portal_avatar_key: avatarKey, profile_photo_url: null }
    setProfile(optimisticProfile)
    setPortalDriver(optimisticProfile)
    setAvatarFailed(false)
    setSavingAvatar(true)
    setError('')
    try {
      const { error: sessionError } = await supabase.auth.getSession()
      if (sessionError) throw sessionError
      const { data, error: avatarError } = await supabase.rpc('set_driver_portal_avatar', {
        p_identifier: identifier || phone,
        p_pin: pin,
        p_avatar_key: avatarKey
      })
      if (avatarError) throw avatarError
      try {
        window.localStorage.setItem(avatarStorageKey(profile.id), avatarKey)
        window.localStorage.removeItem(avatarPhotoStorageKey(profile.id))
      } catch (storageError) {
        setError(`The selected avatar was saved to your driver profile, but could not be saved on this device: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      }
      const nextProfile = { ...optimisticProfile, ...data, portal_avatar_key: avatarKey, profile_photo_url: null }
      setProfile(nextProfile)
      setPortalDriver(nextProfile)
    } catch (avatarError) {
      setProfile(profile)
      setPortalDriver(profile)
      setError(avatarError instanceof Error ? avatarError.message : 'The selected avatar could not be saved.')
    } finally {
      setSavingAvatar(false)
    }
  }

  const visibleRemittanceHistory = profile?.id && remittanceHistoryDriverId === String(profile.id) ? remittanceHistory : []

  if (!profile) {
    return <Shell title="Driver Portal">
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
        <section className="mx-auto max-w-md overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-800 shadow-2xl shadow-slate-950/30">
          <div className="h-1 bg-gradient-to-r from-amber-700 via-amber-400 to-yellow-200" />
          <div className="p-6 sm:p-8">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300"><LockKeyhole /></div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">Ibis Mobility & Fleet Services</p>
            <h1 className="mt-2 text-2xl font-bold text-white">Driver Portal</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">Check your application and placement progress at any time.</p>
            <form className="mt-6 space-y-4" onSubmit={logIn}>
              <button type="button" className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-500/60 bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-60" onClick={continueWithGoogle} disabled={googleAuthBusy}>
                <GoogleIcon />{googleAuthBusy ? 'Connecting…' : 'Continue with Google'}
              </button>
              <div className="flex items-center gap-3" aria-label="Or sign in with email or phone">
                <span className="h-px flex-1 bg-slate-700" />
                <span className="text-[10px] font-bold tracking-[0.14em] text-slate-400">OR SIGN IN WITH EMAIL OR PHONE</span>
                <span className="h-px flex-1 bg-slate-700" />
              </div>
              <Field label="Email Address or Phone Number" icon={Phone}><input ref={identifierInputRef} className={inputClass} type="text" autoComplete="username" value={identifier} onChange={(event) => { identifierTouchedRef.current = true; setIdentifier(event.target.value) }} placeholder="name@gmail.com or 059 286 7978" required /></Field>
              <Field label="4-Digit PIN" icon={LockKeyhole}>
                <div className="relative">
                  <input className={`${inputClass} pr-12`} type={showPin ? 'text' : 'password'} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="current-password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required />
                  <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:text-amber-300" onClick={() => setShowPin((visible) => !visible)} aria-label={showPin ? 'Hide PIN' : 'Show PIN'} aria-pressed={showPin}>{showPin ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </div>
                <button type="button" className="mt-2 inline-flex text-xs font-semibold text-amber-300 hover:underline" onClick={() => { setResetPinOpen((open) => !open); setResetPinError(''); setResetPinNotice('') }}>Forgot / Reset PIN?</button>
                <a className="ml-3 mt-2 inline-flex text-xs font-semibold text-amber-300 hover:underline" href="https://wa.me/233592867978?text=Hello%20Weija%20Operations%20Desk%2C%20I%20need%20help%20resetting%20my%20Driver%20Portal%20PIN." target="_blank" rel="noreferrer">WhatsApp Weija Desk</a>
              </Field>
              <p className="text-xs leading-relaxed text-slate-400">Use the private 4-digit PIN you created during your application. If you cannot reset it here, contact Operations for help.</p>
              {error && <Notice error>{error}</Notice>}
              <button className={`${buttonClass} w-full`} type="submit" disabled={busy}>{busy ? 'Checking…' : 'Open My Driver Portal'}<ChevronRight size={18} /></button>
            </form>
            {resetPinNotice && <p className="mt-4 rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-200" role="status">{resetPinNotice}</p>}
            {resetPinOpen && <form className="mt-5 space-y-4 rounded-xl border border-amber-400/30 bg-slate-950/70 p-4" onSubmit={resetDriverPin}>
              <h2 className="text-sm font-bold text-white">Reset 4-Digit PIN</h2>
              <Field label="Registered Email or Phone Number" icon={Phone}><input className={inputClass} type="text" autoComplete="username" value={resetIdentifier} onChange={(event) => setResetIdentifier(event.target.value)} placeholder="name@gmail.com or 059 286 7978" required /></Field>
              <Field label="Ghana Card Number or Registered Full Name" icon={IdCard}><input className={inputClass} type="text" autoComplete="name" value={resetIdentity} onChange={(event) => setResetIdentity(event.target.value)} placeholder="GHA-000000000-0 or your full name" required /></Field>
              <Field label="New 4-Digit PIN" icon={LockKeyhole}><div className="relative">
                <input className={`${inputClass} pr-12`} type={showResetPin ? 'text' : 'password'} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="new-password" value={resetPin} onChange={(event) => setResetPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required />
                <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:text-amber-300" onClick={() => setShowResetPin((visible) => !visible)} aria-label={showResetPin ? 'Hide PIN' : 'Show PIN'} aria-pressed={showResetPin}>{showResetPin ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div></Field>
              <Field label="Confirm New PIN" icon={LockKeyhole}><input className={inputClass} type={showResetPin ? 'text' : 'password'} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="new-password" value={resetPinConfirmation} onChange={(event) => setResetPinConfirmation(event.target.value.replace(/\D/g, '').slice(0, 4))} required /></Field>
              {resetPinError && <Notice error>{resetPinError}</Notice>}
              <button className={`${buttonClass} w-full`} type="submit" disabled={resetPinBusy}>{resetPinBusy ? 'Verifying…' : 'Verify Details & Reset PIN'}<ChevronRight size={18} /></button>
              <p className="text-xs leading-relaxed text-slate-400">For assistance, <a className="font-semibold text-amber-300 underline" href="https://wa.me/233592867978?text=Hello%20Weija%20Operations%20Desk%2C%20I%20need%20help%20resetting%20my%20Driver%20Portal%20PIN." target="_blank" rel="noreferrer">WhatsApp Weija Desk at +233 59 286 7978</a>.</p>
            </form>}
            <p className="mt-5 text-center text-sm text-slate-400">New to Ibis Mobility & Fleet Services? <Link className="font-semibold text-amber-300 hover:underline" to="/apply">Apply here</Link></p>
          </div>
        </section>
        <a
          className="mx-auto mt-8 flex w-full max-w-xl flex-col items-center justify-center gap-3 rounded-2xl border border-green-400/40 bg-gradient-to-r from-[#0B2F24] via-[#102A25] to-[#0F172A] p-5 text-center text-white shadow-xl sm:p-6"
          href="https://wa.me/233592867978?text=Hello%20Ibis%20Mobility%20%26%20Fleet%20Services"
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp Ibis Mobility & Fleet Services Weija Operations Desk"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-green-300/40 bg-green-500/20 text-green-200"><MessageCircle size={24} /></span>
          <span className="block text-xs font-bold uppercase tracking-[0.14em] text-green-300">Ibis Mobility &amp; Fleet Services — Weija Operations Desk</span>
          <span className="block text-base font-bold leading-relaxed">059 286 7978</span>
        </a>
      </main>
    </Shell>
  }

  const verified = ['Verified', 'Placed'].includes(profile.vetting_status)
  const rejected = profile.vetting_status === 'Rejected'
  const statusText = profile.vetting_status || 'Pending'
  const maskedCard = profile.ghana_card ? `GHA-•••••••••-${String(profile.ghana_card).slice(-1)}` : 'Ghana Card on file'
  const sectorChoices = GREATER_ACCRA_RADAR_SECTORS.map((sector) => ({
    ...sector,
    checkpoint: cameras.find((camera) => camera.verified === true
      && camera.latitude != null
      && camera.longitude != null
      && Number.isFinite(Number(camera.latitude))
      && Number.isFinite(Number(camera.longitude))
      && sector.match.test(camera.location_name))
  })).filter((sector) => sector.checkpoint)
  const activeSector = sectorChoices.find((sector) => sector.id === lockedSectorId)
    || (!gps ? sectorChoices[0] : null)
  const radarPosition = activeSector
    ? { latitude: Number(activeSector.checkpoint.latitude), longitude: Number(activeSector.checkpoint.longitude) }
    : gps
  const verifiedCameras = cameras.filter((camera) => camera.verified === true
    && camera.latitude != null
    && camera.longitude != null
    && Number.isFinite(Number(camera.latitude))
    && Number.isFinite(Number(camera.longitude)))
  const cameraDistances = radarPosition
    ? verifiedCameras.map((camera) => ({
      ...camera,
      distanceMeters: haversineDistanceMeters(radarPosition.latitude, radarPosition.longitude, Number(camera.latitude), Number(camera.longitude))
    })).sort((first, second) => first.distanceMeters - second.distanceMeters)
    : []
  const nearestCamera = gps && Number.isFinite(gps.accuracy) && gps.accuracy <= 120
    ? verifiedCameras.map((camera) => ({
      ...camera,
      distanceMeters: haversineDistanceMeters(gps.latitude, gps.longitude, Number(camera.latitude), Number(camera.longitude))
    })).find((camera) => camera.distanceMeters <= 400)
    : null
  const nearestCheckpoint = cameraDistances[0]
  const nearestBearing = nearestCheckpoint && radarPosition
    ? initialBearingDegrees(radarPosition.latitude, radarPosition.longitude, Number(nearestCheckpoint.latitude), Number(nearestCheckpoint.longitude))
    : null
  const currentSpeedLimit = speedZone === 'town' ? 50 : 90
  const canPinCamera = ['Verified', 'Placed'].includes(profile.vetting_status)
    && gps
    && Number.isFinite(gps.accuracy)
    && gps.accuracy <= 120
    && !(gps.speedKmh != null && gps.speedKmh > 5)
  const vehicleCategory = profile.vehicle_category || 'Compact Car'
  const baselineTerms = vehicleCategory === 'Motorbike'
    ? { initial_deposit: 1500, weekly_rate: 350, contract_duration_months: 12 }
    : ['Electric Vehicle (EV)', 'EV / Hybrid'].includes(vehicleCategory)
      ? { initial_deposit: 4500, weekly_rate: 900, contract_duration_months: 36 }
      : { initial_deposit: 3500, weekly_rate: 750, contract_duration_months: 36 }
  const vehicleTerms = {
    ...baselineTerms,
    ...(profile.vehicle_terms && typeof profile.vehicle_terms === 'object' && !Array.isArray(profile.vehicle_terms)
      ? profile.vehicle_terms
      : {})
  }
  const depositText = vehicleTerms.initial_deposit == null ? 'Not set' : `GHS ${money(vehicleTerms.initial_deposit)}`
  const weeklyRateText = `GHS ${money(vehicleTerms.weekly_rate)}/wk`
  const contractDuration = vehicleTerms.contract_duration_months ?? baselineTerms.contract_duration_months
  const cardStatus = profile.ghana_card_verification_status
    || (profile.ghana_card_verified === true ? 'Verified' : profile.ghana_card ? 'On file · verification pending' : 'Not provided')
  const guarantorStatus = profile.guarantor_verification_status
    || (profile.has_two_guarantors ? 'Submitted · verification pending' : 'Not confirmed')
  const inspectionStatus = profile.inspection_status
    || (profile.vetting_status === 'Placed' ? 'Confirm inspection record with Weija Desk' : 'Vehicle inspection required before deposit or handover')
  const profilePortraitPath = driverPortraitImage(profile.gender, profile.portal_avatar_key)
  const canEditPortrait = Boolean(
    profile.id
    && portalDriver?.id
    && String(portalDriver.id) === String(profile.id)
  )
  const sosMapUrl = sosResult?.google_maps_url || ''
  const sosMessage = `EMERGENCY SOS: ${profile.full_name} needs assistance. Current status: ${statusText}. Live location: ${sosMapUrl}`
  const sosWhatsappUrl = sosResult
    ? `https://wa.me/${IBIS_WHATSAPP_NUMBER}?text=${encodeURIComponent(sosMessage)}`
    : ''
  const dealerPhone = sosResult?.dealer_phone || ''
  const dealerSosUrl = dealerPhone && isValidGhanaPhoneNumber(dealerPhone)
    ? `https://wa.me/${normalizeGhanaPhoneNumber(dealerPhone)}?text=${encodeURIComponent(sosMessage)}`
    : ''

  return <Shell title="Driver Portal">
    <main className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-6 px-4 pt-6 pb-32 sm:px-6 sm:pt-10 lg:grid-cols-12">
      <div className="self-start space-y-5 lg:sticky lg:top-24 lg:col-span-4">
      <section className="overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-800 p-5 text-white shadow-xl shadow-slate-950/20 sm:p-7">
        <div className="flex flex-col items-center gap-5 text-center">
          <div className="flex shrink-0 flex-col items-center gap-3">
            <div className="portal-avatar-bezel relative flex h-48 w-48 items-center justify-center rounded-full p-2">
              <div className="relative h-full w-full overflow-hidden rounded-full border border-amber-200/70 bg-slate-900">
                {profile.profile_photo_url && !avatarFailed
                  ? <img className="h-full w-full object-cover" src={profile.profile_photo_url} alt={`${profile.full_name} profile`} onError={() => setAvatarFailed(true)} />
                  : profilePortraitPath
                    ? <img className="h-full w-full object-cover" src={profilePortraitPath} alt={`${profile.gender} driver portrait`} />
                    : <UserRound className="absolute inset-0 m-auto text-amber-300" size={62} aria-hidden="true" />}
                <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-200/70 bg-[#0d111a]/90 px-3 py-1 text-[10px] font-black tracking-[0.16em] text-amber-200">SELECTED</span>
              </div>
            </div>
            {canEditPortrait && <label className={`${secondaryButtonClass} cursor-pointer px-3 py-2`}>
              <Camera size={16} /><span>{busy ? 'Saving…' : 'Upload Custom Photo'}</span>
              <input className="sr-only" type="file" accept="image/*" capture="user" disabled={busy || savingAvatar || !canEditPortrait} onChange={uploadProfilePhoto} />
            </label>}
          </div>
          <div className="min-w-0 w-full">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Driver Profile</p>
            <h1 className="mt-1 break-words text-2xl font-bold sm:text-3xl">{profile.full_name}</h1>
            <p className="mt-1 text-sm text-slate-300">{profile.area || 'Area not provided'} · {profile.phone}</p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <span className="rounded-full border border-slate-600 bg-slate-900/70 px-3 py-1 text-xs font-semibold text-slate-200">Ghana Card: {maskedCard}</span>
              {profile.gender && <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">{profile.gender}</span>}
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200"><Star size={13} />Bolt / Uber rating: {profile.bolt_uber_rating ?? '—'}</span>
            </div>
            <div className="mt-4">
              {verified
                ? <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/60 bg-emerald-400/15 px-4 py-2 text-xs font-black tracking-[0.08em] text-emerald-300 shadow-[0_0_18px_rgba(52,211,153,0.18)]"><CircleCheck size={17} />Ibis Mobility & Fleet Services VERIFIED DRIVER</span>
                : <span className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold ${rejected ? 'border-rose-300/50 bg-rose-400/10 text-rose-200' : 'border-slate-400/60 bg-slate-800 text-slate-200'}`}><Clock3 size={16} />{rejected ? 'Application not approved' : 'Under Review'}</span>}
            </div>
            {profile.gender && canEditPortrait && <div className="mt-5">
              <p className="text-left text-xs font-bold uppercase tracking-[0.14em] text-slate-400">{profile.gender} Portraits</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {[1, 2, 3].map((number) => {
                  const key = `${profile.gender.toLowerCase()}-${number}`
                  return <button key={key} type="button" aria-label={`Select ${profile.gender} portrait ${number}`} aria-pressed={profile.portal_avatar_key === key} aria-busy={savingAvatar} onClick={() => saveAvatarSelection(key)} disabled={!canEditPortrait || savingAvatar} className={`overflow-hidden rounded-xl border-2 transition ${profile.portal_avatar_key === key ? 'border-amber-300 ring-2 ring-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.45)]' : 'border-slate-700 hover:border-amber-400/60'}`}>
                    <img className="aspect-square w-full object-cover" src={driverPortraitImage(profile.gender, key)} alt={`${profile.gender} ${key.endsWith('-1') ? 'locs' : key.endsWith('-2') ? 'afro' : 'rider'} portrait`} />
                  </button>
                })}
              </div>
            </div>}
          </div>
        </div>
      </section>
      </div>

      <div className="flex flex-col gap-5 lg:col-span-8">
      {error && <Notice error>{error}</Notice>}

      {!pin && (
        <section className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4 text-white">
          <label className="block text-sm font-semibold" htmlFor="oauth-driver-pin">Enter your 4-digit Driver PIN to use secure portal actions</label>
          <div className="relative mt-2 max-w-xs">
            <input id="oauth-driver-pin" className={`${inputClass} pr-12`} type={showPin ? 'text' : 'password'} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="current-password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} />
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:text-amber-300" onClick={() => setShowPin((visible) => !visible)} aria-label={showPin ? 'Hide PIN' : 'Show PIN'} aria-pressed={showPin}>{showPin ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">Your Google account identifies your profile; this PIN remains required for secure driver actions.</p>
        </section>
      )}

      <section className="order-3 rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-5 text-white shadow-lg sm:p-6">
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold">Your Progress</h2><button type="button" className={`${secondaryButtonClass} px-3 py-2`} onClick={refreshProfile} disabled={busy}><RefreshCw size={15} />{busy ? 'Refreshing…' : 'Refresh Status'}</button></div>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <PortalProgressStep number="01" title="Application Received" state="complete" detail="Your application is in our system." expanded={expandedProgressStep === '01'} onClick={() => setExpandedProgressStep((current) => current === '01' ? '' : '01')} details={[`Application status: ${statusText}`, `Ghana Card: ${cardStatus}`, `Guarantors: ${guarantorStatus}`]} />
          <PortalProgressStep number="02" title="Ghana Card & Video Vetting" state={verified ? 'complete' : rejected ? 'rejected' : 'active'} detail={verified ? 'Identity and eligibility checks completed.' : rejected ? 'Review completed.' : 'Our team is reviewing your documents.'} expanded={expandedProgressStep === '02'} onClick={() => setExpandedProgressStep((current) => current === '02' ? '' : '02')} details={[`Ghana Card: ${cardStatus}`, `Guarantors: ${guarantorStatus}`, `Vetting status: ${statusText}`]} />
          <PortalProgressStep number="03" title="Lot Assignment & Handover" state={profile.vetting_status === 'Placed' ? 'complete' : profile.vetting_status === 'Verified' ? 'active' : 'waiting'} detail={profile.vetting_status === 'Placed' ? 'Your vehicle handover is recorded.' : profile.vetting_status === 'Verified' ? 'You are verified and awaiting assignment.' : 'Available after successful vetting.'} expanded={expandedProgressStep === '03'} onClick={() => setExpandedProgressStep((current) => current === '03' ? '' : '03')} details={[`Assignment status: ${statusText}`, `Weija Desk inspection: ${inspectionStatus}`, 'Onboarding deposits are paid at the dealership only after vehicle inspection.']} />
        </div>
        {rejected && <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm leading-relaxed text-rose-100">Your application was not approved at this time. Contact the Ibis Mobility & Fleet Services desk if you need help or would like clarification.</div>}
      </section>

      <section className="order-1 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-900 p-5 text-white shadow-xl shadow-slate-950/20 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className={`traffitech-radar relative rounded-xl border border-amber-300/30 bg-amber-400/10 p-2.5 text-amber-200 ${gps || activeSector ? 'is-active' : ''}`}><span className="traffitech-radar-pulse" style={{ borderColor: 'rgba(251,191,36,0.8)' }} aria-hidden="true" /><ShieldCheck size={22} aria-hidden="true" /></div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">TraffiTech-GH Driver Shield</p>
              <h2 className="mt-1 text-lg font-bold">400-Meter GPS Camera Radar</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">Live proximity alerts use device GPS when available; verified sector locks keep the radar active indoors. Always follow posted signs and road rules.</p>
            </div>
          </div>
          <button type="button" onClick={enableProximitySound} className="inline-flex shrink-0 items-center justify-center rounded-lg border border-amber-300/40 bg-amber-400/10 px-3 py-2 text-sm font-semibold text-amber-100 transition hover:bg-amber-400/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/30">
            {soundEnabled ? 'Proximity Chime Enabled' : 'Enable Proximity Chime'}
          </button>
        </div>
        <div className="mt-5 grid items-center gap-5 lg:grid-cols-[minmax(0,1fr)_250px]">
          <div className="min-w-0">
            <p className="mb-3 text-center text-xs font-black uppercase tracking-[0.18em] text-amber-200">Live 400m Perimeter Radar</p>
            <PerimeterRadar checkpoint={nearestCheckpoint} bearing={nearestBearing} />
          </div>
          <aside className="grid gap-2 rounded-xl border border-amber-300/20 bg-[#080E1E] p-4" aria-label="Live telemetry readout">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-amber-200">Live Telemetry</p>
            <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Zone</p><p className="mt-1 text-sm font-semibold text-white">{activeSector?.label || nearestCheckpoint?.corridor || profile.area || 'Greater Accra'}</p></div>
            <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Nearest Checkpoint</p><p className="mt-1 text-sm font-semibold text-white">{nearestCheckpoint ? `${nearestCheckpoint.location_name} · ${Math.round(nearestCheckpoint.distanceMeters)}m` : 'No verified checkpoint available'}</p></div>
            <div className="grid grid-cols-3 gap-2">
              <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Speed</p><p className="mt-1 text-lg font-black tabular-nums text-white">{gps?.speedKmh == null ? '—' : gps.speedKmh}<span className="ml-1 text-xs font-semibold text-slate-400">km/h</span></p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Bearing</p><p className="mt-1 text-lg font-black tabular-nums text-white">{nearestBearing == null ? '—' : Math.round(nearestBearing)}°</p></div>
              <div><p className="text-[10px] uppercase tracking-wide text-slate-400">Speed Limit</p><p className="mt-1 text-lg font-black tabular-nums text-white">{currentSpeedLimit}<span className="ml-1 text-xs font-semibold text-slate-400">km/h</span></p></div>
            </div>
            <p className="text-xs text-slate-400">{gps ? `${gps.accuracy <= 120 ? 'Device GPS locked' : 'Device GPS weak fix'}${gps.accuracy == null ? '' : ` · ±${Math.round(gps.accuracy)}m`}` : activeSector ? 'Using verified sector reference · no live GPS fix' : 'Waiting for GPS or a verified sector'}</p>
            <button type="button" className="mt-1 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20" onClick={() => { setLockedSectorId(''); setGps(null); setGpsRefreshKey((current) => current + 1) }}>Enable / Re-Lock GPS</button>
            <button type="button" className="rounded-lg border border-amber-300/30 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/10" onClick={enableProximitySound}>{soundEnabled ? 'Sonar: On' : 'Sonar: Off'}</button>
          </aside>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {[{ id: 'town', label: 'Town · 50 km/h' }, { id: 'highway', label: 'Highway · 90 km/h' }].map((zone) => <button key={zone.id} type="button" aria-pressed={speedZone === zone.id} onClick={() => setSpeedZone(zone.id)} className={`rounded-lg border px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/25 ${speedZone === zone.id ? 'border-amber-400 bg-amber-400/15 text-amber-200' : 'border-slate-600 bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>{zone.label}</button>)}
          <label className="grid gap-1 text-xs font-semibold text-amber-100">
            <span>Lock Greater Accra Sector</span>
            <select className="min-h-10 rounded-lg border border-amber-400/40 bg-[#080E1E] px-3 py-2 text-xs text-white focus:border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300/30" value={activeSector?.id || ''} onChange={(event) => setLockedSectorId(event.target.value)}>
              {gps && <option value="">Use live device GPS</option>}
              {sectorChoices.map((sector) => <option key={sector.id} value={sector.id}>{sector.label} · {sector.checkpoint.location_name}</option>)}
            </select>
          </label>
          <span className="text-xs text-slate-400">Advisory limit {currentSpeedLimit} km/h · {gps?.accuracy != null ? `GPS ±${Math.round(gps.accuracy)}m` : activeSector ? 'Verified sector reference' : 'Awaiting GPS fix'}</span>
        </div>

        <div className="mt-5 border-t border-amber-400/20 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-amber-100">Nearby Camera Hotspots</h3>
            <span className="text-xs font-semibold text-slate-400">{gps && !activeSector ? 'Sorted by live GPS distance' : activeSector ? 'Sorted from verified sector reference' : 'Verified checkpoints'}</span>
          </div>
          {cameraDistances.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {cameraDistances.slice(0, 8).map((camera) => <div key={camera.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-700 bg-[#080E1E] px-3 py-2.5">
              <div className="min-w-0"><p className="truncate text-sm font-bold text-white">{camera.location_name}</p><p className="mt-1 text-xs text-slate-400">{camera.corridor || 'Accra corridor'} · {camera.speed_limit_kmh || 50} km/h</p></div>
              <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${camera.distanceMeters <= 400 ? 'bg-amber-400 text-slate-950' : 'bg-slate-700 text-slate-200'}`}>{camera.distanceMeters < 1000 ? `${Math.round(camera.distanceMeters)}m` : `${(camera.distanceMeters / 1000).toFixed(1)}km`}</span>
            </div>)}
          </div> : <p className="mt-3 text-sm text-slate-400">No verified checkpoints are available in the selected area.</p>}
        </div>

        {gpsError && <p role="status" className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">{gpsError}</p>}
        {radarMessage && <p role="status" className="mt-3 rounded-lg border border-amber-400/25 bg-amber-400/10 p-3 text-sm text-amber-100">{radarMessage}</p>}
        {soundError && <p role="status" className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">{soundError}</p>}
        {nearestCamera && <div role="alert" aria-live="assertive" className="mt-4 animate-pulse rounded-xl border-2 border-amber-300 bg-amber-400 px-4 py-4 text-center text-base font-black leading-relaxed text-slate-950 shadow-[0_0_26px_rgba(251,191,36,0.28)] sm:text-lg">
          TRAFFITECH CAMERA AHEAD — {Math.round(nearestCamera.distanceMeters)}m ({nearestCamera.location_name} • Limit: {nearestCamera.speed_limit_kmh} km/h)
        </div>}

        <div className="mt-5 rounded-xl border border-slate-700 bg-slate-900/70 p-4">
          <div>
            <h3 className="font-bold text-white">Community Camera Pin</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">Verified and placed drivers can share a checkpoint at their current location. Only submit when safely stopped.</p>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label className="grid gap-1 text-xs font-semibold text-slate-300">
              <span>Camera location name</span>
              <input className={inputClass} value={cameraName} onChange={(event) => setCameraName(event.target.value)} maxLength={120} placeholder="e.g. Weija Junction" />
            </label>
            <button type="button" className={`${buttonClass} w-full self-end sm:w-auto`} onClick={reportCamera} disabled={!canPinCamera || reportingCamera}>
              <MapPin size={16} aria-hidden="true" />{reportingCamera ? 'Pinning…' : 'Pin New Camera Here (400m Radar)'}
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-400">This pin will use the {currentSpeedLimit} km/h {speedZone === 'town' ? 'Town' : 'Highway'} limit.</p>
          {!['Verified', 'Placed'].includes(profile.vetting_status) && <p className="mt-2 text-xs text-amber-200">Camera reporting is available after driver verification.</p>}
          {gps?.speedKmh != null && gps.speedKmh > 5 && <p className="mt-2 text-xs font-semibold text-amber-200">Stop safely before submitting a camera pin.</p>}
          {radarError && <p role="alert" className="mt-2 text-sm text-rose-300">{radarError}</p>}
        </div>

        <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
          <h3 className="text-sm font-bold text-amber-100">GPS-MTTD Anti-Scam Checklist</h3>
          <ul className="mt-2 grid gap-2 text-xs leading-relaxed text-slate-300 sm:grid-cols-2">
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-amber-300" />Confirm posted road signs; camera reports are advisory and may be outdated.</li>
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-amber-300" />Never pay a roadside penalty through an unsolicited link or personal mobile-money number.</li>
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-amber-300" />Use official Ghana Police channels to verify any enforcement notice.</li>
            <li className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0 text-amber-300" />Do not handle your phone while driving; pull over or ask a passenger to report.</li>
          </ul>
        </div>
      </section>

      <section className="order-4 rounded-2xl border border-rose-500/40 bg-gradient-to-br from-[#250B13] via-[#170D18] to-[#0F172A] p-5 text-white shadow-lg shadow-rose-950/20 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl border border-rose-400/35 bg-rose-500/15 p-2.5 text-rose-200"><MapPin size={22} aria-hidden="true" /></div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-300">Emergency SOS &amp; Live Location</p>
            <h2 className="mt-1 text-lg font-bold">Need urgent assistance?</h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">SOS shares your name, vehicle summary, and current GPS location with the Ibis Mobility & Fleet Services Operations team.</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <a className="inline-flex items-center justify-center rounded-lg border border-rose-300/40 bg-rose-500/15 px-4 py-2.5 text-sm font-bold text-rose-100 hover:bg-rose-500/25" href="tel:191">Call Police 191</a>
          <a className="inline-flex items-center justify-center rounded-lg border border-rose-300/40 bg-rose-500/15 px-4 py-2.5 text-sm font-bold text-rose-100 hover:bg-rose-500/25" href="tel:112">Call Emergency 112</a>
          {!sosConfirmation
            ? <button type="button" className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-red-600 to-rose-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:from-red-500 hover:to-rose-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-400/30" onClick={() => { setSosError(''); setSosConfirmation(true) }}>{sosResult ? 'Update SOS Location' : 'Start Emergency SOS'}</button>
            : <span className="inline-flex items-center gap-2 rounded-lg border border-rose-300/30 bg-rose-950/50 px-3 py-2 text-xs font-semibold text-rose-100"><Clock3 size={15} />Confirmation required</span>}
        </div>
        {sosConfirmation && <div className="mt-4 rounded-xl border border-rose-400/40 bg-rose-950/50 p-4">
          <p className="text-sm font-semibold text-rose-100">Confirm to share your current GPS location with Ibis Mobility & Fleet Services Operations. If there is immediate danger, call 191 or 112 now.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-red-600 to-rose-600 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60" onClick={triggerSos} disabled={sosBusy}>{sosBusy ? 'Sending SOS…' : 'Confirm & Send SOS'}</button>
            <button type="button" className="rounded-lg border border-slate-500 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-800" onClick={() => setSosConfirmation(false)} disabled={sosBusy}>Cancel</button>
          </div>
        </div>}
        {sosError && <p role="alert" className="mt-3 rounded-lg border border-rose-400/30 bg-rose-950/50 p-3 text-sm text-rose-100">{sosError}</p>}
        {sosResult && <div className="mt-4 rounded-xl border border-rose-300/30 bg-black/20 p-4">
          <p className="font-bold text-rose-100">SOS recorded. Your live location link is ready:</p>
          <a className="mt-2 inline-flex items-center gap-2 break-all text-sm font-semibold text-amber-200 underline underline-offset-2" href={sosMapUrl} target="_blank" rel="noreferrer"><MapPin size={15} className="shrink-0" />Open live location in Google Maps</a>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="inline-flex items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/25" href={sosWhatsappUrl} target="_blank" rel="noreferrer">WhatsApp Ibis Mobility & Fleet Services SOS Desk</a>
            {dealerSosUrl && <a className="inline-flex items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-sm font-semibold text-emerald-100 hover:bg-emerald-500/25" href={dealerSosUrl} target="_blank" rel="noreferrer">WhatsApp Assigned Vehicle Dealer</a>}
          </div>
        </div>}
      </section>

      <section className="order-2 rounded-2xl border border-amber-400/25 bg-white p-5 shadow-lg shadow-slate-900/5 sm:p-6">
        <div className="flex items-center gap-2 text-navy"><CarFront className="text-amber-700" /><h2 className="text-lg font-bold">Selected Vehicle &amp; Terms</h2></div>
        <p className="mt-3 font-semibold text-slate-800">{profile.preferred_vehicle || ANY_AVAILABLE_VEHICLE}</p>
        <div className="mt-2 flex flex-wrap gap-2"><span className="rounded-full border border-cyan-300 bg-cyan-50 px-2.5 py-1 text-xs font-bold text-cyan-900">{profile.vehicle_category || 'Compact Car'}</span><span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{profile.vehicle_condition || 'Slightly Used'}</span>{profile.vehicle_category === 'Electric Vehicle (EV)' && <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">EV Charging: {profile.ev_charging_ready ? 'Ready' : 'Not Confirmed'}</span>}</div>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          <div className="rounded-xl border border-amber-400/30 bg-gradient-to-br from-[#29200f] to-[#111827] p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-amber-200/80 sm:text-xs">Deposit</p><p className="mt-1 text-sm font-black tabular-nums text-amber-100 sm:text-base">{depositText}</p></div>
          <div className="rounded-xl border border-amber-400/30 bg-gradient-to-br from-[#29200f] to-[#111827] p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-amber-200/80 sm:text-xs">Weekly Rate</p><p className="mt-1 text-sm font-black tabular-nums text-amber-100 sm:text-base">{weeklyRateText}</p></div>
          <div className="rounded-xl border border-amber-400/30 bg-gradient-to-br from-[#29200f] to-[#111827] p-3"><p className="text-[10px] font-bold uppercase tracking-wide text-amber-200/80 sm:text-xs">Duration</p><p className="mt-1 text-sm font-black tabular-nums text-amber-100 sm:text-base">{contractDuration} Months</p></div>
        </div>
        <button type="button" className="mt-4 inline-flex min-h-10 items-center rounded-lg border border-amber-700/40 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-950 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/30" aria-expanded={showContractBreakdown} aria-controls="contract-remittance-breakdown" onClick={() => setShowContractBreakdown((visible) => !visible)}>
          {showContractBreakdown ? 'Hide Contract & Remittance Breakdown' : 'View Contract & Remittance Breakdown'}
        </button>
        {showContractBreakdown && <div id="contract-remittance-breakdown" className="mt-3 space-y-3 rounded-xl border border-amber-400/30 bg-[#111827] p-4 text-sm text-slate-100" role="region" aria-label="Contract and remittance breakdown">
          <div><h3 className="font-bold text-amber-200">Weekly payment schedule</h3><p className="mt-1 leading-relaxed">{weeklyRateText} per week for the listed {contractDuration}-month term. Confirm the first due date and remittance method in your signed agreement.</p></div>
          <div><h3 className="font-bold text-amber-200">Maintenance coverage</h3><p className="mt-1 leading-relaxed">Coverage is not recorded in your driver profile. Refer to your signed vehicle agreement or confirm the coverage with the Weija Operations Desk.</p></div>
          <div><h3 className="font-bold text-amber-200">Ownership transfer</h3><p className="mt-1 leading-relaxed">Transfer conditions are contract-specific and are not recorded in your driver profile. Confirm the applicable terms in your signed agreement.</p></div>
        </div>}
      </section>

      <section aria-labelledby="remittance-proof-title" className="order-5 min-w-0 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-900 p-5 text-white shadow-xl shadow-slate-950/20 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Weekly Payment</p>
            <h2 id="remittance-proof-title" className="mt-1 text-lg font-bold">Submit Weekly Remittance Proof</h2>
            <p className="mt-1 text-sm text-slate-300">Upload your receipt screenshot for Operations to verify.</p>
          </div>
          {profile.vetting_status === 'Placed' && <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-200">Active Driver</span>}
        </div>
        {profile.vetting_status !== 'Placed'
          ? <p className="mt-4 rounded-xl border border-slate-700 bg-slate-900/70 p-3 text-sm text-slate-300">Weekly remittance proof is available after a vehicle is assigned.</p>
          : <form className="mt-4 space-y-4" onSubmit={submitRemittanceProof}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-200">
                <span>Payment Network</span>
                <select className={inputClass} value={paymentNetwork} onChange={(event) => setPaymentNetwork(event.target.value)}>
                  {REMITTANCE_NETWORKS.map((network) => <option key={network} value={network}>{network}</option>)}
                </select>
              </label>
              <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-200">
                <span>Amount Paid (GHS)</span>
                <input className={inputClass} type="number" min="0.01" step="0.01" inputMode="decimal" value={amountPaid} onChange={(event) => setAmountPaid(event.target.value)} placeholder="0.00" required />
              </label>
            </div>
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-200">
              <span>Transaction ID / Reference</span>
              <input className={inputClass} type="text" maxLength={120} value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} placeholder="Enter the payment reference" required />
            </label>
            <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-200">
              <span>Receipt Screenshot Upload</span>
              <input
                ref={remittanceReceiptInputRef}
                className="block w-full min-w-0 rounded-lg border border-slate-600 bg-[#080E1E] px-3 py-2 text-sm text-slate-200 file:mr-3 file:rounded-md file:border-0 file:bg-amber-400 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-slate-950"
                type="file"
                accept="image/*"
                onChange={selectRemittanceReceipt}
                required
              />
            </label>
            {remittanceReceiptPreviewUrl && <div className="overflow-hidden rounded-xl border border-slate-700 bg-black/20 p-2">
              <img className="mx-auto max-h-72 max-w-full rounded-lg object-contain" src={remittanceReceiptPreviewUrl} alt="Receipt screenshot preview" />
            </div>}
            {remittanceError && <p role="alert" className="break-words rounded-lg border border-rose-400/30 bg-rose-950/40 p-3 text-sm text-rose-200">{remittanceError}</p>}
            {remittanceNotice && <p role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-950/30 p-3 text-sm text-emerald-200">{remittanceNotice}</p>}
            <button className={`${buttonClass} w-full sm:w-auto`} type="submit" disabled={remittanceSubmitting}>
              {remittanceSubmitting ? 'Uploading Receipt…' : 'Submit Proof for Verification'}
            </button>
          </form>}
        <div className="mt-5 border-t border-slate-700 pt-4">
          <h3 className="text-sm font-bold text-slate-100">Your Remittance History</h3>
          {visibleRemittanceHistory.length === 0
            ? <p className="mt-2 text-sm text-slate-400">No weekly remittance proofs submitted yet.</p>
            : <div className="mt-3 space-y-2">
              {visibleRemittanceHistory.map((proof) => <article key={proof.paymentId} className="flex min-w-0 flex-col gap-2 rounded-xl border border-slate-700 bg-[#080E1E] p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-white">{proof.paymentNetwork} · GHS {money(proof.amountPaid)}</p>
                  <p className="mt-1 break-all text-xs text-slate-400">{proof.transactionReference}</p>
                  <p className="mt-1 text-xs text-slate-500">{new Date(proof.submittedAt).toLocaleString('en-GH')}</p>
                </div>
                <span className={`w-fit shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${proof.status === 'Verified Paid' ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200' : proof.status === 'Flagged' ? 'border-rose-400/40 bg-rose-500/10 text-rose-200' : 'border-amber-400/40 bg-amber-500/10 text-amber-200'}`}>{proof.status}</span>
              </article>)}
            </div>}
        </div>
      </section>

      </div>
    </main>
  </Shell>
}

export default DriverPortalPage
