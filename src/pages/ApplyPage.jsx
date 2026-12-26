import { useContext, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BadgeCheck, Calendar, CalendarDays, Camera, CarFront, Check, ChevronRight, Clock3, ExternalLink, Eye, EyeOff, IdCard, LockKeyhole, Mail, MapPin, ShieldCheck, Star, Sun, UserRound, MessageCircle } from 'lucide-react'
import { supabase, supabaseSetupMessage } from '../lib/supabase.js'
import { ANY_AVAILABLE_VEHICLE, APPLY_SUPPORT_WHATSAPP_URL, DRIVER_AVATAR_BUCKET, FLEET_CATEGORIES, FLEET_CONDITIONS, GHANA_CARD_BUCKET, GREATER_ACCRA_ZONES, IBIS_WHATSAPP_NUMBER, STANDARD_FLEET_CATALOG, VEHICLE_INVENTORY_FALLBACK_MESSAGE, buttonClass, ghanaCardPattern, inputClass, licenseClasses, money, paymentChoices, secondaryButtonClass } from '../lib/catalog.js'
import { AppShellContext } from '../components/Navbar.jsx'
import { Field, GateQuestion, GoogleIcon, Notice, VehicleSpecStrip, VehicleThumbnail, VehicleTrustBullets } from '../components/CommonUI.jsx'
import { FleetVehicleVisual } from '../components/FleetVehicleVisual.jsx'
import { GhanaPhoneField } from '../components/PhoneFields.jsx'
import { Shell } from '../components/Navbar.jsx'
import { compressImage, isDisposableEmail, removeGhanaCardPhoto, showFloatingToast, vehicleSummary } from '../lib/helpers.js'
import { isValidGhanaPhoneNumber } from '../lib/phoneUtils.js'

export function ApplyPage() {
  const { session, signOutEverywhere } = useContext(AppShellContext)
  const location = useLocation()
  const requestedTrack = ['Compact Cars', 'Electric Vehicles (EV)', 'Motorbikes (Work & Pay)'].includes(location.state?.fleetTrack)
    ? location.state.fleetTrack
    : ''
  const APPLY_DRAFT_KEY = 'ibis-mobility-apply-draft-v3'
  const OAUTH_CONTEXT_KEY = 'ibis-mobility-oauth-ctx'
  const safeDraftFormKeys = [
    'preferred_car',
    'payment_preference',
    'deposit_ready',
    'years_experience',
    'app_rating'
  ]
  const sanitizeDraft = (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    const formData = value.form && typeof value.form === 'object' && !Array.isArray(value.form)
      ? value.form
      : {}
    const safeForm = Object.fromEntries(
      safeDraftFormKeys
        .filter((key) => typeof formData[key] === 'string')
        .map((key) => [key, formData[key]])
    )
    const selectedCatalogModel = STANDARD_FLEET_CATALOG.find((model) => model.name === value.selectedCatalogModel?.name) || null
    const selectedVehicleId = typeof value.selectedVehicleId === 'string' ? value.selectedVehicleId : ''
    const tracks = ['Compact Cars', 'Electric Vehicles (EV)', 'Motorbikes (Work & Pay)']
    return {
      licenseGate: ['Yes', 'No'].includes(value.licenseGate) ? value.licenseGate : '',
      guarantorGate: ['Yes', 'No'].includes(value.guarantorGate) ? value.guarantorGate : '',
      fleetCategory: [...FLEET_CATEGORIES, ...tracks].includes(value.fleetCategory) ? value.fleetCategory : 'All Fleet',
      programDoor: tracks.includes(value.programDoor) ? value.programDoor : '',
      vehicleCondition: FLEET_CONDITIONS.includes(value.vehicleCondition) ? value.vehicleCondition : 'Slightly Used',
      selectedCatalogModel,
      selectedVehicleId,
      motorbikeRulesAcknowledged: value.motorbikeRulesAcknowledged === true,
      evChargingReady: value.evChargingReady === true,
      guidedStep: selectedCatalogModel || selectedVehicleId ? 2 : 1,
      form: safeForm
    }
  }
  const loadApplyDraft = () => {
    try {
      const previousDraftKeys = ['ibis-mobility-apply-draft-v2', 'ibis-fleet-apply-draft-v1']
      let savedRaw = window.localStorage.getItem(APPLY_DRAFT_KEY)
      if (!savedRaw) {
        for (const previousKey of previousDraftKeys) {
          const previousRaw = window.localStorage.getItem(previousKey)
          if (!previousRaw) continue
          try {
            savedRaw = JSON.stringify(sanitizeDraft(JSON.parse(previousRaw)))
            window.localStorage.setItem(APPLY_DRAFT_KEY, savedRaw)
            break
          } catch {
            continue
          }
        }
      }
      previousDraftKeys.forEach((key) => window.localStorage.removeItem(key))
      const sessionKeys = Array.from({ length: window.sessionStorage.length }, (_, index) => window.sessionStorage.key(index)).filter(Boolean)
      sessionKeys.forEach((key) => {
        if (key?.startsWith('ibis-fleet-')) {
          const value = window.sessionStorage.getItem(key)
          const nextKey = key.replace('ibis-fleet-', 'ibis-mobility-')
          if (value !== null) window.sessionStorage.setItem(nextKey, value)
          window.sessionStorage.removeItem(key)
        }
      })
      const saved = JSON.parse(savedRaw || '{}')
      const sanitized = sanitizeDraft(saved)
      if (savedRaw && JSON.stringify(saved) !== JSON.stringify(sanitized)) {
        window.localStorage.setItem(APPLY_DRAFT_KEY, JSON.stringify(sanitized))
      }
      return sanitized
    } catch {
      return {}
    }
  }
  const loadOAuthContext = () => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(OAUTH_CONTEXT_KEY) || 'null')
      if (!saved || typeof saved !== 'object') return null
      const tracks = ['Compact Cars', 'Electric Vehicles (EV)', 'Motorbikes (Work & Pay)']
      const selectedCatalogModel = STANDARD_FLEET_CATALOG.find((model) => model.name === saved.selectedCatalogModel?.name) || null
      return {
        selectedTrack: tracks.includes(saved.selectedTrack) ? saved.selectedTrack : '',
        selectedCatalogModel,
        selectedCondition: FLEET_CONDITIONS.includes(saved.selectedCondition) ? saved.selectedCondition : 'Slightly Used',
        guidedStep: selectedCatalogModel ? 2 : 1
      }
    } catch {
      return null
    }
  }
  const initialDraftRef = useRef(null)
  if (initialDraftRef.current === null) initialDraftRef.current = loadApplyDraft()
  const initialDraft = initialDraftRef.current
  const oauthContextRef = useRef(undefined)
  if (oauthContextRef.current === undefined) oauthContextRef.current = loadOAuthContext()
  const initialOAuthContext = oauthContextRef.current
  const [licenseGate, setLicenseGate] = useState(initialDraft.licenseGate || '')
  const [guarantorGate, setGuarantorGate] = useState(initialDraft.guarantorGate || '')
  const [fleetCategory, setFleetCategory] = useState(requestedTrack || (initialOAuthContext
    ? (initialOAuthContext.selectedTrack || 'All Fleet')
    : (initialDraft.fleetCategory || 'All Fleet')))
  const [programDoor, setProgramDoor] = useState(requestedTrack || (initialOAuthContext
    ? initialOAuthContext.selectedTrack
    : (initialDraft.programDoor || '')))
  const [vehicleCondition, setVehicleCondition] = useState(initialOAuthContext?.selectedCondition || initialDraft.vehicleCondition || 'Slightly Used')
  const [selectedCatalogModel, setSelectedCatalogModel] = useState(requestedTrack
    ? null
    : initialOAuthContext
      ? initialOAuthContext.selectedCatalogModel
      : (initialDraft.selectedCatalogModel || null))
  const [catalogExpanded, setCatalogExpanded] = useState(false)
  const [catalogSearch, setCatalogSearch] = useState('')
  const [motorbikeRulesAcknowledged, setMotorbikeRulesAcknowledged] = useState(Boolean(initialDraft.motorbikeRulesAcknowledged))
  const [evChargingReady, setEvChargingReady] = useState(Boolean(initialDraft.evChargingReady))
  const [guidedStep, setGuidedStep] = useState(requestedTrack
    ? 1
    : initialOAuthContext
      ? initialOAuthContext.guidedStep
      : (initialDraft.guidedStep || 1))
  const [form, setForm] = useState({
    full_name: '', email: '', phone_number: '', ghana_card_number: '', gender: '', area_of_residence: '', license_class: '',
    years_experience: '', app_rating: '', preferred_car: ANY_AVAILABLE_VEHICLE, payment_preference: '', deposit_ready: '', portal_pin: '',
    guarantor_1_name: '', guarantor_1_phone: '', guarantor_1_relationship: '', guarantor_1_occupation: '',
    guarantor_1_ghana_card: '', guarantor_1_residential_area: '',
    guarantor_2_name: '', guarantor_2_phone: '', guarantor_2_relationship: '', guarantor_2_occupation: '',
    guarantor_2_ghana_card: '', guarantor_2_residential_area: '',
    ...(initialDraft.form && typeof initialDraft.form === 'object' ? initialDraft.form : {})
  })
  const [showPortalPin, setShowPortalPin] = useState(false)
  const [vehicles, setVehicles] = useState([])
  const [selectedVehicleId, setSelectedVehicleId] = useState(requestedTrack || initialOAuthContext ? '' : (initialDraft.selectedVehicleId || ''))
  const [vehiclesLoading, setVehiclesLoading] = useState(true)
  const [vehiclesError, setVehiclesError] = useState('')
  const [ghanaCardPhoto, setGhanaCardPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [profilePhoto, setProfilePhoto] = useState(null)
  const [profilePhotoPreview, setProfilePhotoPreview] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [submissionWarning, setSubmissionWarning] = useState('')
  const [nameConfirmed, setNameConfirmed] = useState(Boolean(initialDraft.nameConfirmed))
  const [submitAttempted, setSubmitAttempted] = useState(false)
  const [busy, setBusy] = useState(false)
  const submissionInProgress = useRef(false)
  const [error, setError] = useState(supabaseSetupMessage)
  const [duplicateApplication, setDuplicateApplication] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [googleConnected, setGoogleConnected] = useState(false)
  const [googleAuthBusy, setGoogleAuthBusy] = useState(false)
  const [googleAuthUserId, setGoogleAuthUserId] = useState('')
  const [googleUser, setGoogleUser] = useState(null)
  const [googleAvatarFailed, setGoogleAvatarFailed] = useState(false)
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
  const update = (key) => (event) => {
    const value = key === 'ghana_card_number' ? event.target.value.toUpperCase() : event.target.value
    setDuplicateApplication(null)
    setForm((current) => ({ ...current, [key]: value }))
  }

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    async function syncGoogleSession(session) {
      const user = session?.user
      if (!active) return
      if (!user) {
        setGoogleConnected(false)
        setGoogleAuthUserId('')
        setGoogleUser(null)
        setGoogleAvatarFailed(false)
        return
      }
      const metadata = user.user_metadata || {}
      const oauthContext = oauthContextRef.current
      const googleName = metadata.full_name || metadata.name || ''
      setGoogleConnected(true)
      setGoogleAuthUserId(user.id || '')
      setGoogleUser(user)
      setGoogleAvatarFailed(false)
      setForm((current) => ({
        ...current,
        full_name: oauthContext ? googleName : (current.full_name?.trim() ? current.full_name : googleName),
        email: oauthContext ? (user.email || '') : (current.email?.trim() ? current.email : (user.email || ''))
      }))
      if (oauthContext) {
        setProgramDoor(oauthContext.selectedTrack)
        setFleetCategory(oauthContext.selectedTrack || 'All Fleet')
        setSelectedCatalogModel(oauthContext.selectedCatalogModel)
        setVehicleCondition(oauthContext.selectedCondition)
        setSelectedVehicleId('')
        setGuidedStep(oauthContext.guidedStep)
        oauthContextRef.current = null
        try {
          window.sessionStorage.removeItem(OAUTH_CONTEXT_KEY)
        } catch {
          setError('Your Google account connected, but the saved sign-in context could not be cleared from this browser session.')
        }
      }
    }
    supabase.auth.getSession()
      .then(({ data, error: sessionError }) => {
        if (sessionError) throw sessionError
        return syncGoogleSession(data.session)
      })
      .catch((sessionError) => {
        if (active) setError(sessionError instanceof Error ? sessionError.message : 'Google sign-in state could not be checked.')
      })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => syncGoogleSession(session))
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  async function continueWithGoogle() {
    if (!supabase) { setError(supabaseSetupMessage); return }
    setGoogleAuthBusy(true)
    setError('')
    try {
      window.sessionStorage.setItem(OAUTH_CONTEXT_KEY, JSON.stringify({
        selectedTrack: programDoor,
        selectedCatalogModel,
        selectedCondition: vehicleCondition,
        guidedStep
      }))
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/apply` }
      })
      if (oauthError) throw oauthError
    } catch (authError) {
      try {
        window.sessionStorage.removeItem(OAUTH_CONTEXT_KEY)
      } catch {
        // The OAuth error remains the primary issue if session storage is unavailable.
      }
      setError(authError instanceof Error ? authError.message : 'Google sign-in could not be started.')
    } finally {
      setGoogleAuthBusy(false)
    }
  }
  async function switchGoogleAccount() {
    if (!supabase) { setError(supabaseSetupMessage); return }
    setGoogleAuthBusy(true)
    setError('')
    try {
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) throw signOutError
      setGoogleConnected(false)
      setGoogleUser(null)
      setGoogleAuthUserId('')
      setGoogleAvatarFailed(false)
      setForm((current) => ({ ...current, full_name: '', email: '' }))
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Could not switch Google accounts.')
    } finally {
      setGoogleAuthBusy(false)
    }
  }
  const googleMetadata = googleUser?.user_metadata || {}
  const googleDisplayName = googleMetadata.full_name || googleMetadata.name || form.full_name || 'Google user'
  const googleAvatarUrl = googleMetadata.avatar_url || googleMetadata.picture || ''
  const selectedVehicle = Array.isArray(vehicles)
    ? vehicles.find((vehicle) => String(vehicle?.id || '') === String(selectedVehicleId || ''))
    : null
  const selectedCategory = selectedVehicle?.vehicle_category || selectedCatalogModel?.category || (fleetCategory === 'Compact Cars' ? 'Compact Car' : fleetCategory === 'Electric Vehicles (EV)' ? 'Electric Vehicle (EV)' : fleetCategory === 'Motorbikes (Work & Pay)' ? 'Motorbike' : 'Compact Car')
  const selectedCondition = selectedVehicle?.condition || selectedCatalogModel?.condition || vehicleCondition
  const motorbikeSelected = selectedCategory === 'Motorbike'
  const evSelected = selectedCategory === 'Electric Vehicle (EV)'
  const anyAvailableLabel = fleetCategory === 'Compact Cars'
    ? 'Any Available Compact Car'
    : fleetCategory === 'Electric Vehicles (EV)'
      ? 'Any Available Electric Vehicle (EV)'
      : fleetCategory === 'Motorbikes (Work & Pay)'
        ? 'Any Available Work & Pay Motorbike'
        : 'Any Available Fleet Vehicle'
  const rejected = licenseGate === 'No' || guarantorGate === 'No'
  const ready = licenseGate === 'Yes' && guarantorGate === 'Yes'
  const cardFormatError = (submitAttempted || form.ghana_card_number.length > 0) && !ghanaCardPattern.test(form.ghana_card_number)
  const portalPin = form.portal_pin
  const readinessPercent = [33, 67, 100][Math.max(0, Math.min(2, guidedStep - 1))]

  useEffect(() => {
    if (!ghanaCardPhoto) { setPhotoPreview(''); return undefined }
    const previewUrl = URL.createObjectURL(ghanaCardPhoto)
    setPhotoPreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [ghanaCardPhoto])

  useEffect(() => {
    if (!profilePhoto) { setProfilePhotoPreview(''); return undefined }
    const previewUrl = URL.createObjectURL(profilePhoto)
    setProfilePhotoPreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [profilePhoto])

  useEffect(() => {
    const draft = {
      form: Object.fromEntries(
        safeDraftFormKeys
          .filter((key) => typeof form[key] === 'string')
          .map((key) => [key, form[key]])
      ),
      licenseGate,
      guarantorGate,
      fleetCategory,
      programDoor,
      vehicleCondition,
      selectedCatalogModel,
      selectedVehicleId,
      motorbikeRulesAcknowledged,
      evChargingReady,
      nameConfirmed,
      guidedStep
    }
    try {
      window.localStorage.setItem(APPLY_DRAFT_KEY, JSON.stringify(draft))
      window.clearTimeout(window.__ibisDraftToastTimer)
      window.__ibisDraftToastTimer = window.setTimeout(() => showFloatingToast('Application draft auto-saved'), 900)
    } catch {
      // Draft persistence is best-effort on restrictive mobile browsers.
    }
  }, [form, licenseGate, guarantorGate, fleetCategory, programDoor, vehicleCondition, selectedCatalogModel, selectedVehicleId, motorbikeRulesAcknowledged, evChargingReady, nameConfirmed, guidedStep])

  useEffect(() => {
    let active = true
    if (!supabase) {
      setVehiclesLoading(false)
      setVehiclesError(VEHICLE_INVENTORY_FALLBACK_MESSAGE)
      return () => { active = false }
    }

    supabase
      .from('available_vehicles')
      .select('id, car_model, car_year, transmission, initial_deposit, driver_daily_rate, driver_weekly_rate, driver_monthly_rate, contract_duration_months, status, photo_url, insurance_tracker_terms, vehicle_category, condition, specs_summary')
      .eq('status', 'Available')
      .order('car_year', { ascending: false })
      .then(({ data, error: inventoryError }) => {
        if (!active) return
        if (inventoryError) {
          console.warn('Could not load available public vehicle inventory; using the general vehicle option:', inventoryError.message)
          setVehiclesError(VEHICLE_INVENTORY_FALLBACK_MESSAGE)
          return
        }
        setVehicles(Array.isArray(data) ? data.map((vehicle) => ({
          ...vehicle,
          vehicle_category: vehicle?.vehicle_category || 'Compact Car',
          condition: vehicle?.condition || 'Slightly Used',
          specs_summary: vehicle?.specs_summary || '',
          car_model: vehicle?.car_model || 'Fleet Vehicle',
          transmission: vehicle?.transmission || 'Automatic'
        })) : [])
      })
      .catch((inventoryError) => {
        if (active) {
          console.warn('Could not load available public vehicle inventory; using the general vehicle option:', inventoryError)
          setVehiclesError(VEHICLE_INVENTORY_FALLBACK_MESSAGE)
        }
      })
      .finally(() => {
        if (active) setVehiclesLoading(false)
      })

    return () => { active = false }
  }, [])

  function chooseVehicle(vehicle) {
    setSelectedVehicleId(vehicle ? String(vehicle.id) : '')
    setSelectedCatalogModel(null)
    setForm((current) => ({ ...current, preferred_car: vehicle ? vehicleSummary(vehicle) : ANY_AVAILABLE_VEHICLE }))
  }

  function chooseCatalogModel(model) {
    setSelectedVehicleId('')
    setSelectedCatalogModel(model)
    setFleetCategory(model.category === 'Compact Car' ? 'Compact Cars' : model.category === 'Electric Vehicle (EV)' ? 'Electric Vehicles (EV)' : 'Motorbikes (Work & Pay)')
    setVehicleCondition(model.condition)
    setForm((current) => ({
      ...current,
      preferred_car: model.name,
      license_class: model.category === 'Motorbike' ? 'Class A' : current.license_class
    }))
  }

  function changeGuarantorGate(value) {
    setGuarantorGate(value)
    if (value !== 'Yes') {
      setForm((current) => ({
        ...current,
        guarantor_1_name: '',
        guarantor_1_phone: '',
        guarantor_1_relationship: '',
        guarantor_1_occupation: '',
        guarantor_1_ghana_card: '',
        guarantor_1_residential_area: '',
        guarantor_2_name: '',
        guarantor_2_phone: '',
        guarantor_2_relationship: '',
        guarantor_2_occupation: '',
        guarantor_2_ghana_card: '',
        guarantor_2_residential_area: ''
      }))
    }
  }

  function chooseGhanaCardPhoto(event) {
    const file = event.target.files?.[0]
    setPhotoError('')
    if (!file) { setGhanaCardPhoto(null); return }
    if (!file.type.startsWith('image/')) {
      event.target.value = ''
      setGhanaCardPhoto(null)
      setPhotoError('Choose a valid image file for the front of your Ghana Card.')
      return
    }
    setGhanaCardPhoto(file)
  }

  function chooseProfilePhoto(event) {
    const file = event.target.files?.[0]
    if (!file) { setProfilePhoto(null); return }
    if (!file.type.startsWith('image/')) {
      event.target.value = ''
      setProfilePhoto(null)
      setError('Choose a valid image file for your profile photo.')
      return
    }
    setProfilePhoto(file)
  }

  async function submit(event) {
    event.preventDefault()
    if (submissionInProgress.current) return
    setSubmitAttempted(true)
    setError('')
    setDuplicateApplication(null)
    if (!ready) {
      setError(rejected
        ? 'Ibis Mobility & Fleet Services currently recruits drivers with a valid Class B+ license, an active Bolt, Uber, or Yango account, and two credible guarantors.'
        : 'Please answer both eligibility questions before submitting.')
      return
    }
    if (motorbikeSelected && !motorbikeRulesAcknowledged) {
      setError('Acknowledge all Work & Pay Motorbike Program Rules before submitting.')
      return
    }
    if (evSelected && !evChargingReady) {
      setError('Confirm EV charging access before submitting.')
      return
    }
    if (!ghanaCardPattern.test(form.ghana_card_number)) {
      setError('Invalid Ghana Card format. Must be GHA-XXXXXXXXX-X')
      return
    }
    if (!isValidGhanaPhoneNumber(form.phone_number)) {
      setError('Enter a valid Ghana phone number, such as 024 123 4567 or +233 24 123 4567.')
      return
    }
    if (form.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Enter a valid Email Address.')
      return
    }
    if (form.email?.trim() && isDisposableEmail(form.email)) {
      setError('Use a personal email address. Disposable and test email domains are not accepted.')
      return
    }
    if (motorbikeSelected ? form.license_class !== 'Class A' : !licenseClasses.includes(form.license_class)) {
      setGuidedStep(2)
      setError(motorbikeSelected ? 'Motorbike applications require a DVLA Class A license.' : 'Car and EV applications require a DVLA Class B–F license.')
      return
    }
    if (!form.gender) {
      setGuidedStep(2)
      setError('Choose Male or Female for your applicant profile.')
      return
    }
    if (!isValidGhanaPhoneNumber(form.guarantor_1_phone) || !isValidGhanaPhoneNumber(form.guarantor_2_phone)) {
      setGuidedStep(3)
      setError('Both guarantors must provide valid Ghana mobile numbers.')
      return
    }
    if (![1, 2].every((number) => ghanaCardPattern.test(form[`guarantor_${number}_ghana_card`] || ''))) {
      setGuidedStep(3)
      setError('Enter a valid Ghana Card number for each guarantor.')
      return
    }
    if (!/^\d{4}$/.test(form.portal_pin)) {
      setError('Choose a private 4-digit Driver Portal PIN before submitting.')
      return
    }
    if (!nameConfirmed) { setError('Confirm that the entered name matches your physical Ghana Card.'); return }
    if (!ghanaCardPhoto) { setPhotoError('Upload a clear photo of the front of your Ghana Card.'); return }
    if (!profilePhoto) { setError('Upload a clear, live Driver Selfie / Profile Photo for KYC verification.'); return }
    if (!supabase) { setError(supabaseSetupMessage); return }
    submissionInProgress.current = true
    setBusy(true)
    let photoPath = ''
    try {
      const { data: duplicateResult, error: duplicateCheckError } = await supabase.rpc('check_existing_driver_application', {
        p_phone: form.phone_number,
        p_ghana_card: form.ghana_card_number
      })
      if (duplicateCheckError) {
        setError(`We could not verify whether an application already exists: ${duplicateCheckError.message}`)
        return
      }
      if (duplicateResult?.exists) {
        setDuplicateApplication(duplicateResult)
        return
      }

      const compressedPhoto = await compressImage(ghanaCardPhoto)
      photoPath = `${crypto.randomUUID()}.jpg`
      const { error: uploadError } = await supabase.storage
        .from(GHANA_CARD_BUCKET)
        .upload(photoPath, compressedPhoto, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
      if (uploadError) {
        const cleanupMessage = await removeGhanaCardPhoto(photoPath)
        setError(`${uploadError.message} Confirm the private "${GHANA_CARD_BUCKET}" storage bucket and upload policy are configured.${cleanupMessage ? ` The uploaded image could not be removed: ${cleanupMessage}` : ''}`)
        return
      }
      const preferredVehicle = selectedVehicle ? vehicleSummary(selectedVehicle) : ANY_AVAILABLE_VEHICLE
      const driverApplication = {
        ...form,
        gender: form.gender,
        preferred_car: selectedCatalogModel ? selectedCatalogModel.name : preferredVehicle,
        preferred_vehicle: selectedCatalogModel ? selectedCatalogModel.name : preferredVehicle,
        selected_vehicle_id: selectedVehicle ? String(selectedVehicle.id) : null,
        vehicle_category: selectedVehicle?.vehicle_category || selectedCatalogModel?.category || (fleetCategory === 'Compact Cars' ? 'Compact Car' : fleetCategory === 'Electric Vehicles (EV)' ? 'Electric Vehicle (EV)' : fleetCategory === 'Motorbikes (Work & Pay)' ? 'Motorbike' : 'Compact Car'),
        vehicle_condition: selectedVehicle?.condition || selectedCatalogModel?.condition || vehicleCondition,
        ev_charging_ready: evSelected ? evChargingReady : false,
        portal_pin: portalPin,
        ghana_card_number: form.ghana_card_number,
        ghana_card_photo: photoPath,
        years_experience: Number(form.years_experience),
        app_rating: Number(form.app_rating),
        has_two_guarantors: true,
        vetting_status: 'Pending'
      }
      const { data: submittedApplication, error: insertError } = await supabase.rpc('submit_driver_application', {
        p_application: driverApplication,
        p_email: form.email.trim() || null,
        p_auth_user_id: googleConnected && googleAuthUserId ? googleAuthUserId : null
      })
      if (insertError) {
        const cleanupMessage = await removeGhanaCardPhoto(photoPath)
        if (insertError.code === '23505' || insertError.message?.includes('APPLICATION_ALREADY_EXISTS')) {
          setDuplicateApplication({ exists: true })
          if (cleanupMessage) setError(`The application is already on file. The uploaded Ghana Card photo could not be removed: ${cleanupMessage}`)
          return
        }
        setError(`${insertError.message}${cleanupMessage ? ` The uploaded private image could not be removed: ${cleanupMessage}` : ''}`)
        return
      }
      const driverId = submittedApplication?.id
      if (!driverId) {
        setError('Your application was submitted, but its Driver Portal record could not be confirmed. Please contact support before submitting again.')
        return
      }
      const warnings = []
      if (profilePhoto) {
        try {
          const compressedPhoto = await compressImage(profilePhoto, 600)
          const avatarPath = `${driverId}/${crypto.randomUUID()}.jpg`
          const { error: uploadError } = await supabase.storage
            .from(DRIVER_AVATAR_BUCKET)
            .upload(avatarPath, compressedPhoto, { contentType: 'image/jpeg', cacheControl: '3600', upsert: false })
          if (uploadError) {
            warnings.push(`Your application was submitted, but the profile photo could not be uploaded: ${uploadError.message}`)
          } else {
            const photoUrl = supabase.storage.from(DRIVER_AVATAR_BUCKET).getPublicUrl(avatarPath).data.publicUrl
            const { error: photoUpdateError } = await supabase.rpc('update_driver_profile_photo', {
              p_phone: form.phone_number,
              p_pin: portalPin,
              p_photo_url: photoUrl
            })
            if (photoUpdateError) warnings.push(`Your application was submitted, but the profile photo could not be saved: ${photoUpdateError.message}`)
          }
        } catch (profilePhotoError) {
          warnings.push(`Your application was submitted, but the profile photo could not be processed: ${profilePhotoError instanceof Error ? profilePhotoError.message : 'an unexpected error occurred.'}`)
        }
      }
      setSubmissionWarning(warnings.join(' '))
      try { window.localStorage.removeItem(APPLY_DRAFT_KEY) } catch {}
      setSubmitted(true)
    } catch (submissionError) {
      let message = submissionError instanceof Error ? submissionError.message : 'The application could not be submitted.'
      if (photoPath) {
        const cleanupMessage = await removeGhanaCardPhoto(photoPath)
        if (cleanupMessage) message += ` The uploaded private image could not be removed: ${cleanupMessage}`
      }
      setError(message)
    } finally {
      submissionInProgress.current = false
      setBusy(false)
    }
  }

  return (
    <Shell title="Driver Recruitment">
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {submitted ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-xl shadow-slate-900/5 sm:p-10">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700"><Check size={30} /></div>
            <h2 className="text-2xl font-bold text-navy">Application received</h2>
            <p className="mx-auto mt-2 max-w-md text-slate-600">Thank you. The Ibis Mobility & Fleet Services team will review your details. You can message Admin on WhatsApp to fast-track verification.</p>
            {submissionWarning && <p className="mx-auto mt-3 max-w-md text-sm text-amber-800" role="status">{submissionWarning}</p>}
            <div className="mx-auto mt-6 max-w-lg rounded-2xl border-2 border-amber-400/70 bg-gradient-to-br from-slate-950 to-slate-800 p-5 text-left text-white shadow-xl shadow-amber-500/10">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Driver Portal Login Credentials</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div><p className="text-xs text-slate-400">Phone Number</p><p className="mt-1 break-all font-semibold">{form.phone_number}</p></div>
                <div><p className="text-xs text-slate-400">4-Digit PIN</p><p className="mt-1 font-mono text-lg font-bold tracking-widest">{portalPin}</p></div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-300">Keep your custom 4-digit PIN private. You will need it to sign in and use secure Driver Portal features.</p>
              <Link className={`${buttonClass} mt-4 w-full`} to="/driver-portal">Open My Driver Portal</Link>
            </div>
            <a
              className={`${secondaryButtonClass} mt-4`}
              href={`https://wa.me/${IBIS_WHATSAPP_NUMBER}?text=${encodeURIComponent(`Hello Ibis Mobility & Fleet Services, I just submitted my driver application (Name: ${form.full_name}, Area: ${form.area_of_residence}, Preferred Vehicle: ${form.preferred_car}). Ready for verification.`)}`}
              target="_blank"
              rel="noreferrer"
            >
              Message Ibis Mobility & Fleet Services on WhatsApp
            </a>
          </section>
        ) : (
          <form className="apply-page space-y-6" onSubmit={submit} autoComplete="off">
            <section className="step-slide-in rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-4 sm:p-5">
              {googleConnected ? (
                <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-emerald-400/25 bg-emerald-500/5 p-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-emerald-300/40 bg-slate-800 text-lg font-bold text-emerald-200">
                    {googleAvatarUrl && !googleAvatarFailed
                      ? <img className="h-full w-full object-cover" src={googleAvatarUrl} alt="" referrerPolicy="no-referrer" onError={() => setGoogleAvatarFailed(true)} />
                      : (googleDisplayName.trim().charAt(0).toUpperCase() || 'G')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-bold text-white">{googleDisplayName}</p>
                    <p className="break-all text-sm text-slate-300">{googleUser?.email || form.email}</p>
                    <p className="mt-1 text-xs text-emerald-200">Name &amp; email pre-filled — complete your Ghana KYC below</p>
                  </div>
                  <span className="whitespace-nowrap rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-xs font-bold text-emerald-200">✓ Google Connected</span>
                  {session?.user && <button type="button" className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20" onClick={async () => {
                    try {
                      await signOutEverywhere()
                      setGoogleConnected(false)
                      setGoogleUser(null)
                      setGoogleAuthUserId('')
                    } catch (signOutError) {
                      setError(signOutError instanceof Error ? signOutError.message : 'Sign out failed.')
                    }
                  }}>Sign Out</button>}
                  <button type="button" className="rounded-lg border border-slate-600 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-300/50 hover:text-white disabled:opacity-50" onClick={switchGoogleAccount} disabled={googleAuthBusy}>
                    {googleAuthBusy ? 'Switching…' : 'Switch Account'}
                  </button>
                </div>
              ) : (
                <button type="button" className="flex min-h-11 w-full items-center justify-center gap-3 rounded-xl border border-slate-600 bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50 disabled:opacity-60" onClick={continueWithGoogle} disabled={googleAuthBusy}>
                  <GoogleIcon />{googleAuthBusy ? 'Connecting…' : 'Continue with Google'}
                </button>
              )}
            </section>
            {error && <Notice error>{error}</Notice>}
            {!programDoor ? (
              <section className="apply-door-grid step-slide-in rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-5 shadow-xl sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">Choose Your Program</p>
                <h1 className="mt-2 text-2xl font-black text-white sm:text-3xl">Select a single ownership track</h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">Your application will stay locked to this program until you choose to change it.</p>
                <div className="mt-6 grid gap-4 md:grid-cols-3">
                  {[
                    ['Compact Cars', 'Compact Petrol Cars', 'Efficient hatchbacks for ride-hailing and local business.'],
                    ['Electric Vehicles (EV)', 'Electric Vehicles (EV)', 'EV ownership with charging readiness and lower fuel exposure.'],
                    ['Motorbikes (Work & Pay)', 'Work & Pay Motorbikes', 'Commercial bike ownership for dispatch, courier and delivery.']
                  ].map(([category, title, detail]) => <button key={category} type="button" onClick={() => { setProgramDoor(category); setFleetCategory(category); setGuidedStep(1); setSelectedVehicleId(''); setSelectedCatalogModel(null); setCatalogExpanded(false); setCatalogSearch('') }} className="group rounded-2xl border border-slate-700 bg-slate-900/70 p-5 text-left active:scale-[0.98] hover:border-amber-400/70 hover:bg-amber-400/5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-400/10 text-amber-300"><CarFront size={24} /></span>
                    <h2 className="mt-4 text-lg font-black text-white">{title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">{detail}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-amber-300">Enter Program <ChevronRight size={16} /></span>
                  </button>)}
                </div>
              </section>
            ) : (
            <>
            <div className="step-slide-in rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-400">Application Readiness</p>
                  <p className="mt-1 text-sm text-slate-300">{readinessPercent}% complete</p>
                </div>
                <button type="button" className="rounded-lg border border-slate-600 px-3 py-2 text-xs font-bold text-slate-200 active:scale-[0.98]" onClick={() => { setProgramDoor(''); setFleetCategory('All Fleet'); setSelectedVehicleId(''); setSelectedCatalogModel(null) }}>← Change Program</button>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300 transition-all duration-500" style={{ width: `${readinessPercent}%` }} /></div>
            </div>
            <nav className="grid grid-cols-3 gap-2" aria-label="Application progress">
            {[['1', 'Asset & Track', 'apply-step-1'], ['2', 'Identity & DVLA KYC', 'apply-step-2'], ['3', 'Two Credible Guarantors', 'apply-step-3']].map(([step, label, target]) => {
                const stepNumber = Number(step)
                const active = guidedStep === stepNumber
                return <button key={step} type="button" onClick={() => { setGuidedStep(stepNumber); document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className={`rounded-xl border px-2 py-3 text-center text-xs font-bold leading-relaxed sm:text-sm ${active ? 'gold-rim border-amber-400 bg-amber-400 text-slate-950' : 'border-slate-700 bg-slate-900/80 text-slate-300'}`}>
                  <span className="block">{step}</span><span className="mt-1 block">{label}</span>
                </button>
              })}
            </nav>
            {guidedStep === 1 && (
            <section id="apply-step-1" className="gold-rim rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-4 shadow-xl shadow-slate-900/15 sm:p-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">Step 1: Select Vehicle &amp; Condition</p>
                <h1 className="mt-2 text-xl font-bold leading-tight text-white sm:text-2xl">Choose Your Preferred Work &amp; Pay Vehicle</h1>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-300">Condition:</span>
                {FLEET_CONDITIONS.map((condition) => <button key={condition} type="button" aria-pressed={vehicleCondition === condition} onClick={() => { setVehicleCondition(condition); setSelectedCatalogModel((current) => current ? { ...current, condition } : current) }} className={`rounded-lg px-4 py-2 text-sm transition ${vehicleCondition === condition ? 'gold-rim bg-amber-400 text-slate-950 font-bold shadow-md' : 'border border-slate-600 bg-slate-800/90 text-slate-100 hover:border-amber-400/60'}`}>{condition}</button>)}
              </div>
              {vehiclesLoading && <p className="mt-4 text-sm text-slate-300" role="status">Loading available vehicles…</p>}
              {vehiclesError && <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100" role="status">{vehiclesError}</p>}
              {!vehiclesLoading && vehicles.filter((vehicle) => fleetCategory === 'All Fleet' || (fleetCategory === 'Compact Cars' && (vehicle.vehicle_category || 'Compact Car') === 'Compact Car') || (fleetCategory === 'Electric Vehicles (EV)' && vehicle.vehicle_category === 'Electric Vehicle (EV)') || (fleetCategory === 'Motorbikes (Work & Pay)' && vehicle.vehicle_category === 'Motorbike')).filter((vehicle) => vehicle.condition ? vehicle.condition === vehicleCondition : vehicleCondition === 'Slightly Used').length > 0 && (
                <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {vehicles.filter((vehicle) => fleetCategory === 'All Fleet' || (fleetCategory === 'Compact Cars' && (vehicle.vehicle_category || 'Compact Car') === 'Compact Car') || (fleetCategory === 'Electric Vehicles (EV)' && vehicle.vehicle_category === 'Electric Vehicle (EV)') || (fleetCategory === 'Motorbikes (Work & Pay)' && vehicle.vehicle_category === 'Motorbike')).filter((vehicle) => vehicle.condition ? vehicle.condition === vehicleCondition : vehicleCondition === 'Slightly Used').map((vehicle) => {
                    const selected = String(vehicle.id) === selectedVehicleId
                    const summary = vehicleSummary(vehicle)
                    return (
                      <button
                        key={vehicle.id}
                        type="button"
                        aria-pressed={selected}
                        aria-label={`Select ${summary}`}
                        className={`gold-rim relative flex h-full w-full flex-col rounded-2xl border p-4 text-left text-white transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/40 ${selected ? 'border-amber-400 ring-2 ring-amber-400/30 bg-amber-500/10' : 'border-slate-700/80 bg-[#0F172A]/90 hover:border-amber-400/60'}`}
                        onClick={() => chooseVehicle(vehicle)}
                      >
                        {selected && <span className="absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-950"><Check size={15} aria-hidden="true" /></span>}
                        {vehicle.photo_url
                          ? <VehicleThumbnail photoUrl={vehicle.photo_url} alt={`${vehicle.car_model} ${vehicle.car_year}`} className="aspect-[4/3] w-full" />
                          : <span className="flex aspect-[4/3] w-full items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/5 text-amber-300"><CarFront size={40} aria-hidden="true" /></span>}
                        <div className="mt-4 flex w-full min-w-0 items-start justify-between gap-3">
                          <h2 className="min-w-0 break-words pr-1 text-base font-bold leading-relaxed sm:text-lg">{summary}</h2>
                          <span className="shrink-0 rounded-full border border-amber-400/30 bg-amber-500/10 px-2 py-1 text-[9px] font-bold text-amber-100">{vehicle.vehicle_category || 'Compact Car'}</span>
                        </div>
                        <VehicleSpecStrip
                          deposit={vehicle.initial_deposit}
                          weeklyRate={vehicle.driver_weekly_rate}
                          monthlyRate={vehicle.driver_monthly_rate}
                          term={vehicle.contract_duration_months}
                          condition={vehicle.condition}
                        />
                        {vehicle.specs_summary && <p className="mt-3 w-full text-sm leading-relaxed text-slate-200">{vehicle.specs_summary}</p>}
                        {vehicle.insurance_tracker_terms && <p className="mt-2 w-full rounded-lg border border-amber-500/20 bg-amber-500/5 p-2 text-sm leading-relaxed text-amber-100"><span className="font-semibold text-amber-300">Insurance &amp; GPS:</span> {vehicle.insurance_tracker_terms}</p>}
                        <VehicleTrustBullets />
                        <span className="gold-rim mt-4 inline-flex min-h-10 items-center justify-center gap-1.5 self-start rounded-lg border border-amber-200/50 bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-4 py-2 text-[11px] font-extrabold text-slate-950">
                          Select Vehicle <ChevronRight size={14} aria-hidden="true" />
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
              <button
                type="button"
                aria-pressed={!selectedVehicleId}
                className={`relative mt-3 flex w-full flex-col gap-3 rounded-2xl border p-3 text-left text-white transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-300/40 sm:p-4 ${!selectedVehicleId ? 'border-amber-400 ring-2 ring-amber-400/30 bg-amber-500/10' : 'border-slate-700 bg-[#0F172A]/90 hover:border-amber-400/60'}`}
                onClick={() => chooseVehicle(null)}
              >
                <FleetVehicleVisual
                  name={anyAvailableLabel}
                  category={fleetCategory === 'Electric Vehicles (EV)' ? 'Electric Vehicle (EV)' : fleetCategory === 'Motorbikes (Work & Pay)' ? 'Motorbike' : 'Compact Car'}
                  className="w-full"
                />
                <span className="flex w-full items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-base font-bold leading-relaxed sm:text-lg">{anyAvailableLabel}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-slate-300">Match me with the fastest available unit</span>
                  </span>
                  {!selectedVehicleId && <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-400 text-slate-950"><Check size={15} aria-hidden="true" /></span>}
                </span>
              </button>
              <div className="mt-5">
                <h2 className="text-base font-bold leading-relaxed text-amber-300">Standard Fleet Models &amp; Specs Catalog</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">Rates &amp; Deposit Confirmed Upon Lot Match</p>
                {(() => {
                  const track = fleetCategory === 'Compact Cars'
                    ? { label: 'Compact Petrol', category: 'Compact Car', defaultCount: 4 }
                    : fleetCategory === 'Electric Vehicles (EV)'
                      ? { label: 'Electric Vehicle (EV)', category: 'Electric Vehicle (EV)', defaultCount: 3 }
                      : { label: 'Work & Pay Motorbike', category: 'Motorbike', defaultCount: 3 }
                  const trackModels = STANDARD_FLEET_CATALOG.filter((model) => model.category === track.category)
                  const filteredModels = catalogExpanded
                    ? trackModels.filter((model) => `${model.name} ${model.specs}`.toLowerCase().includes(catalogSearch.trim().toLowerCase()))
                    : trackModels.slice(0, track.defaultCount)
                  const remainingCount = Math.max(trackModels.length - track.defaultCount, 0)
                  return (
                    <>
                {catalogExpanded && (
                  <div className="mt-4">
                    <label className="grid gap-1 text-xs font-semibold text-slate-300">
                      <span>Search {track.label} models</span>
                      <input
                        className={`${inputClass} w-full`}
                        type="search"
                        value={catalogSearch}
                        onChange={(event) => setCatalogSearch(event.target.value)}
                        placeholder="Search model or specification"
                      />
                    </label>
                  </div>
                )}
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredModels.map((model) => {
                    const selected = selectedCatalogModel?.name === model.name
                    return <button key={model.name} type="button" aria-pressed={selected} onClick={() => chooseCatalogModel(model)} className={`w-full rounded-xl border p-3 text-left transition sm:p-4 ${selected ? 'border-amber-400 bg-amber-400/10' : 'border-slate-700 bg-[#080E1E] hover:border-amber-400/60'}`}>
                      <FleetVehicleVisual name={model.name} category={model.category} className="w-full" />
                      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-base font-bold leading-relaxed text-white sm:text-lg">{model?.name || 'Fleet Model'}</p><p className="mt-1 text-sm leading-relaxed text-slate-300">{model?.category || 'Compact Car'}</p></div><span className="shrink-0 whitespace-nowrap rounded-full border border-slate-600 bg-slate-800 px-3 py-1.5 text-sm font-bold text-slate-100">{vehicleCondition}</span></div>
                      <p className="mt-3 text-sm leading-relaxed text-slate-200">{model?.specs || 'Specifications confirmed upon lot match.'}</p>
                      <p className="mt-3 text-sm font-semibold leading-relaxed text-amber-300">Rates &amp; Deposit Confirmed Upon Lot Match</p>
                    </button>
                  })}
                </div>
                {catalogExpanded && filteredModels.length === 0 && (
                  <p className="mt-4 rounded-xl border border-slate-700 bg-slate-900/70 p-4 text-sm text-slate-300">No models match that search.</p>
                )}
                {remainingCount > 0 && (
                  <button
                    type="button"
                    className="mx-auto mt-4 flex w-full items-center justify-center rounded-xl border-2 border-amber-400/70 bg-amber-400/5 px-4 py-3 text-sm font-bold text-amber-200 transition hover:bg-amber-400/10 sm:w-auto"
                    aria-expanded={catalogExpanded}
                    onClick={() => {
                      setCatalogExpanded((current) => !current)
                      if (catalogExpanded) setCatalogSearch('')
                    }}
                  >
                    {catalogExpanded ? 'Show Fewer Models' : `View All ${track.label} Models (+${remainingCount})`}
                  </button>
                )}
                    </>
                  )
                })()}
              </div>
              {(selectedVehicle || selectedCatalogModel) && <section className="mt-4 rounded-xl border-2 border-amber-400/50 bg-amber-400/10 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Selected Vehicle Specification View</p>
                <h2 className="mt-1 text-lg font-bold text-white">{selectedVehicle ? vehicleSummary(selectedVehicle) : (selectedCatalogModel?.name || 'Fleet Model')}</h2>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div><dt className="text-slate-400">Engine / Battery</dt><dd className="mt-1 font-semibold text-white">{selectedVehicle?.specs_summary || (selectedCatalogModel?.specs || 'Specifications confirmed upon lot match').split(' • ')[0]}</dd></div>
                  <div><dt className="text-slate-400">Fuel / Range</dt><dd className="mt-1 font-semibold text-white">{selectedVehicle?.specs_summary || (selectedCatalogModel?.specs || '').split(' • ').slice(1, 3).join(' • ') || 'Confirmed upon lot match'}</dd></div>
                  <div><dt className="text-slate-400">Transmission</dt><dd className="mt-1 font-semibold text-white">{selectedVehicle?.transmission || selectedCatalogModel?.transmission || (selectedCatalogModel?.category === 'Electric Vehicle (EV)' ? 'Automatic' : 'See model specification')}</dd></div>
                  <div><dt className="text-slate-400">Condition</dt><dd className="mt-1 font-semibold text-white">{selectedCondition}</dd></div>
                </dl>
                <p className="mt-3 text-sm font-bold text-amber-200">{selectedVehicle ? `Real Lot Rates: GHS ${money(selectedVehicle.driver_weekly_rate)} / Week · GHS ${money(selectedVehicle.driver_monthly_rate)} / Month` : 'Rates Quoted Upon Dealer Match'}</p>
              </section>}
              <div className="mt-5 flex justify-end">
                <button type="button" className={buttonClass} onClick={() => { setGuidedStep(2); document.getElementById('apply-step-2')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>Continue to Identity &amp; KYC <ChevronRight size={18} /></button>
              </div>
            </section>
            )}

            {guidedStep === 2 && (
            <section id="apply-step-2" className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5">
              <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-100" />
              <div className="p-5 sm:p-8">
                <div className="mb-6">
                  <p className="text-sm font-bold uppercase tracking-wider text-amber-700">Driver Recruitment</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">Complete your identity and eligibility details below.</p>
                </div>
                <div className="mb-6 rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-slate-900/95 to-slate-800 p-4 text-sm font-semibold leading-relaxed text-amber-100">
                  GHS 0 Application Fee • Never pay anyone online • Onboarding deposits are paid only at the dealership after vehicle inspection.
                </div>
                <div className="mb-5 border-b border-slate-700 pb-3">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">Step 2: Identity, Ghana Card &amp; Live Selfie</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">Use clear, recent photos and confirm both previews before submitting.</p>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Full Name (as on Ghana Card)" icon={UserRound}><input className={inputClass} value={form.full_name} onChange={update('full_name')} required autoComplete="off" /></Field>
                  <Field label="Gender">
                    <div className="grid grid-cols-2 gap-2">
                      {['Male', 'Female'].map((gender) => <button key={gender} type="button" aria-pressed={form.gender === gender} onClick={() => setForm((current) => ({ ...current, gender }))} className={`rounded-lg border px-4 py-3 text-sm font-semibold ${form.gender === gender ? 'border-amber-400 bg-amber-500/15 text-amber-200' : 'border-slate-600 bg-slate-900 text-slate-300'}`}>{gender}</button>)}
                    </div>
                  </Field>
                  <Field label="Email Address" icon={Mail}><input className={inputClass} type="email" value={form.email} onChange={update('email')} placeholder="name@gmail.com" autoComplete="off" required /></Field>
                  <Field label="Ghana Card Number" icon={IdCard}>
                    <input
                      className={`${inputClass} ${cardFormatError ? 'border-red-400 focus:border-red-500 focus:ring-red-100' : ''}`}
                      value={form.ghana_card_number}
                      onChange={update('ghana_card_number')}
                      placeholder="GHA-000000000-0"
                      autoCapitalize="characters"
                      pattern="GHA-[0-9]{9}-[0-9]"
                      minLength={15}
                      maxLength={15}
                      required
                      autoComplete="off"
                      aria-required="true"
                      aria-invalid={cardFormatError}
                      aria-describedby={cardFormatError ? 'ghana-card-format-error' : undefined}
                    />
                    {cardFormatError && <p id="ghana-card-format-error" className="mt-2 text-sm font-semibold text-red-700" role="alert">Invalid Ghana Card format. Must be GHA-XXXXXXXXX-X</p>}
                  </Field>
                  <GhanaPhoneField label="Phone / WhatsApp Number" value={form.phone_number} onChange={(phone) => setForm((current) => ({ ...current, phone_number: phone }))} required />
                  <Field label="Create 4-Digit Portal PIN" icon={LockKeyhole}>
                    <div className="relative">
                      <input className={`${inputClass} pr-12`} type={showPortalPin ? 'text' : 'password'} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={form.portal_pin} onChange={(event) => setForm((current) => ({ ...current, portal_pin: event.target.value.replace(/\D/g, '').slice(0, 4) }))} placeholder="Choose a private PIN" autoComplete="off" required />
                      <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:text-amber-600" onClick={() => setShowPortalPin((visible) => !visible)} aria-label={showPortalPin ? 'Hide PIN' : 'Show PIN'} aria-pressed={showPortalPin}>{showPortalPin ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                    </div>
                    <p className="mt-2 text-xs font-normal leading-relaxed text-slate-500">Choose a PIN you do not use elsewhere. Do not use the last digits of your Ghana Card.</p>
                  </Field>
                  <Field label="Greater Accra Residential Zone" icon={MapPin}><select className={inputClass} value={form.area_of_residence} onChange={update('area_of_residence')} required><option value="">Select Greater Accra zone</option>{Object.entries(GREATER_ACCRA_ZONES).map(([group, zones]) => <optgroup key={group} label={group}>{zones.map((zone) => <option key={zone}>{zone}</option>)}</optgroup>)}</select></Field>
                  <Field label="Bolt / Uber / Yango Rating" icon={Star}><input className={inputClass} type="number" min="0" max="5" step="0.01" value={form.app_rating} onChange={update('app_rating')} placeholder="e.g. 4.85" required autoComplete="off" /></Field>
                  <Field label="Upload Clear Photo of Ghana Card (Front)" icon={IdCard}>
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 transition hover:border-amber-400">
                      <input id="ghana-card-photo" className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white`} type="file" accept="image/*" capture="environment" required onChange={chooseGhanaCardPhoto} autoComplete="off" />
                      <p className="mt-3 text-sm leading-relaxed text-slate-500">A clear, readable photo is required. The image is resized and stored privately.</p>
                      {photoPreview && <div className="mt-3 flex flex-wrap items-center gap-3"><img className="h-28 w-44 rounded-xl border-2 border-amber-400 object-cover shadow-lg" src={photoPreview} alt="Ghana Card front preview" /><span className="text-sm font-bold text-slate-200">Ghana Card preview — confirm it is readable</span><button type="button" className={secondaryButtonClass} onClick={() => document.getElementById('ghana-card-photo')?.click()}>Change Photo</button></div>}
                    </div>
                    {photoError && <p className="mt-2 text-sm font-semibold text-red-700" role="alert">{photoError}</p>}
                  </Field>
                  <Field label="Driver Selfie / Profile Photo" icon={Camera}>
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 transition hover:border-amber-400">
                      <input className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white`} type="file" accept="image/*" capture="user" required onChange={chooseProfilePhoto} />
                      <p className="mt-3 text-sm leading-relaxed text-slate-500">Required live selfie, resized for KYC and stored in your driver avatar.</p>
                      {profilePhotoPreview && <div className="mt-3 flex items-center gap-3"><img className="h-28 w-28 rounded-full border-4 border-amber-400 object-cover shadow-lg" src={profilePhotoPreview} alt="Driver selfie profile preview" /><span className="text-sm font-bold text-slate-700">Selfie preview — face clearly visible</span></div>}
                    </div>
                  </Field>
                  <Field label={motorbikeSelected ? 'DVLA Motorbike License' : 'DVLA License Class'} icon={BadgeCheck}>
                    <select className={inputClass} value={form.license_class} onChange={update('license_class')} required>
                      <option value="">Select class</option>
                      {(motorbikeSelected ? ['Class A'] : licenseClasses).map((item) => <option key={item}>{item}</option>)}
                    </select>
                    <p className="mt-1 text-xs font-semibold text-amber-300">{motorbikeSelected ? 'Motorbike track requires Class A' : 'Car / EV track requires Class B–F'}</p>
                  </Field>
                  <Field label="Years of Accra Commercial Driving Experience" icon={Clock3}><input className={inputClass} type="number" min="0" step="1" value={form.years_experience} onChange={update('years_experience')} required /></Field>
                  <Field label="Commitment Deposit Readiness" icon={ShieldCheck}><select className={inputClass} value={form.deposit_ready} onChange={update('deposit_ready')} required><option value="">Select readiness</option>{['Ready Now', 'Ready Within 2 Weeks', 'Not Ready'].map((item) => <option key={item}>{item}</option>)}</select></Field>
                </div>
                <div className="mt-6 flex flex-wrap justify-between gap-3">
                  <button type="button" className={secondaryButtonClass} onClick={() => setGuidedStep(1)}>Back to Vehicle</button>
                  <button type="button" className={buttonClass} onClick={() => setGuidedStep(3)}>Continue to Eligibility &amp; Guarantors <ChevronRight size={18} /></button>
                </div>
              </div>
            </section>
            )}

            {guidedStep === 3 && (
            <section id="apply-step-3" className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5">
              <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-100" />
              <div className="p-5 sm:p-8">
                <div className="mb-5 border-b border-slate-700 pb-3">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-400">Step 3: Eligibility &amp; 2 Guarantors</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">Complete eligibility details and provide two credible guarantors.</p>
                </div>
                {motorbikeSelected && <section className="mt-5 rounded-2xl border border-amber-400/40 bg-amber-50 p-4 text-slateink">
                  <h3 className="font-bold text-navy">Work &amp; Pay Motorbike Program Rules</h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {['Valid Class A Rider’s License', 'Mandatory DOT Helmet & Reflective Vest', 'GPS Tracker + Remote Cut-Off compliance', 'Bolt Bike / Yango / Courier experience + 2 credible guarantors'].map((rule) => <li key={rule} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-amber-700" />{rule}</li>)}
                  </ul>
                  <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300 bg-white p-3 text-sm font-semibold">
                    <input className="mt-1 h-4 w-4 accent-amber-700" type="checkbox" checked={motorbikeRulesAcknowledged} onChange={(event) => setMotorbikeRulesAcknowledged(event.target.checked)} required />
                    I acknowledge and agree to every Work &amp; Pay Motorbike Program Rule above.
                  </label>
                </section>}
                {evSelected && <section className="mt-5 rounded-2xl border border-cyan-400/40 bg-cyan-50 p-4 text-slateink">
                  <h3 className="font-bold text-navy">EV Charging Access</h3>
                  <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm font-semibold">
                    <input className="mt-1 h-4 w-4 accent-cyan-700" type="checkbox" checked={evChargingReady} onChange={(event) => setEvChargingReady(event.target.checked)} required />
                    I have overnight compound socket access or reliable access to an Accra fast-charging station.
                  </label>
                </section>}
                <fieldset className="mt-5">
                  <legend className="text-sm font-semibold text-slateink">Preferred Remittance Schedule</legend>
                  <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">{paymentChoices.map((item) => {
                    const PaymentIcon = item === 'Daily' ? Sun : item === 'Weekly' ? CalendarDays : Calendar
                    const selected = form.payment_preference === item
                    return <label key={item} className={`group flex cursor-pointer flex-col items-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-all focus-within:ring-4 focus-within:ring-amber-500/25 ${selected ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-lg shadow-amber-500/10' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'}`}>
                      <input className="sr-only" type="radio" name="payment_preference" value={item} checked={selected} onChange={update('payment_preference')} required />
                      <PaymentIcon size={20} className={selected ? 'text-amber-700' : 'text-slate-400'} />
                      {item}
                    </label>
                  })}</div>
                </fieldset>
                <label className={`mt-5 flex cursor-pointer items-center gap-4 rounded-2xl border-2 p-4 text-sm leading-relaxed transition focus-within:ring-4 focus-within:ring-amber-300/40 ${nameConfirmed ? 'border-amber-400 bg-amber-400/10 text-slate-100' : 'border-amber-400/60 bg-slate-900/60 text-slate-200 hover:border-amber-400'}`}>
                  <input className="sr-only" type="checkbox" checked={nameConfirmed} onChange={(event) => setNameConfirmed(event.target.checked)} required />
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 ${nameConfirmed ? 'border-amber-400 bg-amber-400 text-slate-950' : 'border-slate-400 bg-slate-800 text-transparent'}`}>
                    <Check size={18} aria-hidden="true" />
                  </span>
                  <span className="font-semibold">I confirm that the Full Name entered above matches my physical Ghana Card exactly. Applications with mismatched details will be declined.</span>
                </label>
                <div className="mt-5 space-y-3">
                  <GateQuestion
                    label={motorbikeSelected
                      ? 'Do you hold a valid DVLA Class A motorbike rider’s license and delivery, Bolt Bike, Yango, or courier experience?'
                      : 'Do you hold a valid DVLA Class B (or higher) commercial license and an active Bolt, Uber, or Yango driver account?'}
                    value={licenseGate} onChange={(value) => setLicenseGate(value)}
                  />
                  <GateQuestion
                    label="Can you provide 2 credible, employed or property-owning guarantors with valid Ghana Cards for verification?"
                    value={guarantorGate} onChange={changeGuarantorGate}
                  />
                  {guarantorGate === 'Yes' && <section className="rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-4 sm:col-span-2 sm:p-5">
                    <div className="mb-4">
                      <h3 className="text-lg font-bold text-white">Two Credible Guarantors</h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">Provide both guarantors' details for verification. Their contact details are only available to Ibis Mobility & Fleet Services Operations.</p>
                    </div>
                    <div className="grid gap-4 lg:grid-cols-2">
                      {[1, 2].map((number) => (
                        <div key={number} className="rounded-xl border border-slate-700 bg-[#080E1E] p-3 sm:p-4">
                          <h4 className="mb-3 text-sm font-bold text-amber-300">Guarantor {number}</h4>
                          <div className="grid gap-3">
                            <Field label="Full Name">
                              <input className={inputClass} value={form[`guarantor_${number}_name`]} onChange={update(`guarantor_${number}_name`)} required autoComplete="off" />
                            </Field>
                            <GhanaPhoneField label="Phone Number" value={form[`guarantor_${number}_phone`]} onChange={(phone) => setForm((current) => ({ ...current, [`guarantor_${number}_phone`]: phone }))} required />
                            <Field label="Ghana Card Number">
                              <input className={inputClass} value={form[`guarantor_${number}_ghana_card`]} onChange={update(`guarantor_${number}_ghana_card`)} placeholder="GHA-000000000-0" pattern="GHA-[0-9]{9}-[0-9]" required autoComplete="off" />
                            </Field>
                            <Field label="Residential Area / GhanaPostGPS">
                              <input className={inputClass} value={form[`guarantor_${number}_residential_area`]} onChange={update(`guarantor_${number}_residential_area`)} required autoComplete="off" />
                            </Field>
                            <Field label="Relationship">
                              <input className={inputClass} value={form[`guarantor_${number}_relationship`]} onChange={update(`guarantor_${number}_relationship`)} required placeholder="e.g. Relative, colleague" />
                            </Field>
                            <Field label="Occupation">
                              <input className={inputClass} value={form[`guarantor_${number}_occupation`]} onChange={update(`guarantor_${number}_occupation`)} required placeholder="e.g. Teacher, trader" />
                            </Field>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>}
                </div>
                {rejected && <div className="mt-4"><Notice>Ibis Mobility & Fleet Services currently recruits experienced commercial drivers with a valid Class B+ license, an active driver account, and two credible guarantors.</Notice></div>}
                {duplicateApplication?.exists && <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4" role="alert">
                  <p className="font-semibold text-amber-950">An application with this Phone Number or Ghana Card is already on file.</p>
                  {duplicateApplication.full_name && <p className="mt-1 text-sm text-amber-900">Applicant: {duplicateApplication.full_name}{duplicateApplication.vetting_status ? ` · Status: ${duplicateApplication.vetting_status}` : ''}</p>}
                  {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
                  <Link className={`${buttonClass} mt-3`} to="/driver-portal">Open Driver Portal and Check Status</Link>
                </div>}
                {error && !duplicateApplication?.exists && <div className="mt-4"><Notice error>{error}</Notice></div>}
                <div className="mt-5 flex flex-wrap justify-between gap-3">
                  <button type="button" className={secondaryButtonClass} onClick={() => setGuidedStep(2)}>Back to Identity</button>
                  <button className={buttonClass} type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit Application'}<ChevronRight size={18} /></button>
                </div>
              </div>
            </section>
            )}
            </>
            )}
          </form>
        )}
        <footer className="mt-8">
          <a
            className="mx-auto flex w-full max-w-xl flex-col items-center justify-center gap-3 rounded-2xl border border-green-400/40 bg-gradient-to-r from-[#0B2F24] via-[#102A25] to-[#0F172A] p-5 text-center text-white shadow-xl shadow-green-950/20 transition hover:border-green-300/70 hover:brightness-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-green-400/30 sm:p-6"
            href={APPLY_SUPPORT_WHATSAPP_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="WhatsApp Support at 059 286 7978"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-green-300/40 bg-green-500/20 text-green-200"><MessageCircle size={24} aria-hidden="true" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold uppercase tracking-[0.14em] text-green-300">Ibis Mobility & Fleet Services Weija Operations Desk</span>
              <span className="mt-1 block text-base font-bold leading-relaxed text-white">Weija Operations Desk • 059 286 7978</span>
              <span className="mt-1 block text-sm leading-relaxed text-slate-300">Mon–Sat • 8:00 AM – 6:00 PM</span>
            </span>
            <ExternalLink size={18} className="shrink-0 text-green-300" aria-hidden="true" />
          </a>
        </footer>
      </main>
    </Shell>
  )
}

export default ApplyPage
