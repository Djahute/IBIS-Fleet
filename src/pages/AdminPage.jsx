import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Copy, Eye, IdCard, LockKeyhole, Mail, MapPin, ShieldCheck, Trash2, X, MessageCircle } from 'lucide-react'
import { supabase, supabaseSetupMessage } from '../lib/supabase.js'
import { ANY_AVAILABLE_VEHICLE, DRIVER_AVATAR_BUCKET, DRIVER_PORTAL_PATH, GHANA_CARD_BUCKET, adminNotesButtonClass, adminTabLabels, buttonClass, deleteButtonClass, driverStatuses, idReviewButtonClass, inputClass, money, secondaryButtonClass, tabs } from '../lib/catalog.js'
import { BulkActionBar } from '../components/BulkActionBar.jsx'
import { DriverPortalPreviewModal } from '../components/DriverPortalComponents.jsx'
import { Field, Notice } from '../components/CommonUI.jsx'
import { FleetVehicleVisual } from '../components/FleetVehicleVisual.jsx'
import { Inventory } from '../components/Inventory.jsx'
import { Shell } from '../components/Navbar.jsx'
import { downloadCsv, driverAvatarObjectPath, formatDayMonth, parseDriverAdminNotes, readDriverRemittanceHistory, remittanceProofFromStorageObject, remittanceProofMetadata, removeDriverAvatar, removeGhanaCardPhoto, serializeDriverAdminNotes, showFloatingToast, vehicleSummary, writeDriverRemittanceHistory } from '../lib/helpers.js'
import { isValidGhanaPhoneNumber, normalizeGhanaPhoneNumber } from '../lib/phoneUtils.js'

export function AdminPage() {
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const isOperationsAdmin = session?.user?.app_metadata?.role === 'operations_admin'
    && session?.user?.email?.toLowerCase() === 'steinmetzdust@gmail.com'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(supabaseSetupMessage)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState(tabs[0])
  const [drivers, setDrivers] = useState([])
  const [vehicles, setVehicles] = useState([])
  const [pipelineQuickFilter, setPipelineQuickFilter] = useState({ status: 'All', revision: 0 })
  const [sosAlerts, setSosAlerts] = useState([])
  const [sosFeedError, setSosFeedError] = useState('')
  const [resolvingSosId, setResolvingSosId] = useState('')
  const [remittanceProofs, setRemittanceProofs] = useState([])
  const [remittanceProofLoading, setRemittanceProofLoading] = useState(false)
  const [remittanceProofError, setRemittanceProofError] = useState('')
  const [remittanceActionId, setRemittanceActionId] = useState('')
  const [remittanceReceiptLoadingId, setRemittanceReceiptLoadingId] = useState('')
  const [remittanceRefreshKey, setRemittanceRefreshKey] = useState(0)
  const weeklyRatesByVehicle = new Map(vehicles.map((vehicle) => [String(vehicle.id), Number(vehicle.driver_all_in_weekly) || 0]))
  const metrics = {
    totalDrivers: drivers.length,
    activeDrivers: drivers.filter((driver) => ['Verified', 'Placed'].includes(driver.vetting_status)).length,
    pendingKyc: drivers.filter((driver) => driver.vetting_status === 'Pending').length,
    fleetInventory: vehicles.length,
    weeklyRemittance: drivers.reduce((total, driver) => (
      driver.vetting_status === 'Placed' && driver.selected_vehicle_id
        ? total + (weeklyRatesByVehicle.get(String(driver.selected_vehicle_id)) || 0)
        : total
    ), 0)
  }

  function quickFilterPipeline(status) {
    setTab(tabs[0])
    setPipelineQuickFilter((current) => ({ status, revision: current.revision + 1 }))
  }

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    try {
      const savedSession = JSON.parse(window.localStorage.getItem('ibis_admin_session') || 'null')
      if (savedSession?.user) setSession(savedSession)
    } catch (storageError) {
      setError(`The saved Operations session could not be loaded: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
    }
    supabase.auth.getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return
        if (sessionError) setError(sessionError.message)
        setSession(data.session)
        if (data.session) {
          try {
            window.localStorage.setItem('ibis_admin_session', JSON.stringify(data.session))
          } catch (storageError) {
            setError(`The Operations session could not be saved on this device: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
          }
        }
      })
      .catch((sessionError) => {
        if (active) setError(sessionError instanceof Error ? sessionError.message : 'Operations authentication could not be checked.')
      })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession)
      if (currentSession) {
        try {
          window.localStorage.setItem('ibis_admin_session', JSON.stringify(currentSession))
        } catch (storageError) {
          setError(`The Operations session could not be saved on this device: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
        }
      }
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    const handleGlobalSignOut = () => {
      try {
        window.localStorage.removeItem('ibis_admin_session')
      } catch (storageError) {
        setError(`The Operations session could not be cleared: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      }
      setSession(null)
      setEmail('')
      setPassword('')
      setError('')
      setTab(tabs[0])
      setDrivers([])
      setVehicles([])
      setPipelineQuickFilter({ status: 'All', revision: 0 })
      setSosAlerts([])
      setSosFeedError('')
      setResolvingSosId('')
    }
    window.addEventListener('ibis-global-signout', handleGlobalSignOut)
    return () => window.removeEventListener('ibis-global-signout', handleGlobalSignOut)
  }, [])

  useEffect(() => {
    if (!session || !isOperationsAdmin || !supabase) return
    let active = true
    async function load() {
      setError('')
      try {
        const [driverResult, vehicleResult] = await Promise.all([
          supabase.from('drivers').select('id, full_name, phone_number, email, gender, ghana_card_number, ghana_card_photo, profile_photo_url, area_of_residence, license_class, app_rating, years_experience, payment_preference, deposit_ready, preferred_vehicle, preferred_car, vetting_status, admin_notes, has_two_guarantors, selected_vehicle_id, guarantor_1_name, guarantor_1_phone, guarantor_1_relationship, guarantor_1_occupation, guarantor_1_ghana_card, guarantor_1_residential_area, guarantor_2_name, guarantor_2_phone, guarantor_2_relationship, guarantor_2_occupation, guarantor_2_ghana_card, guarantor_2_residential_area, cid_officer_name, cid_badge_number, cid_station, cid_officer_phone, cid_reference_number, cid_verification_status, cid_fee_amount, cid_fee_paid, cid_notes, vehicle_category, vehicle_condition, ev_charging_ready, created_at').order('created_at', { ascending: false }),
          supabase.from('vehicles').select('*').order('created_at', { ascending: false })
        ])
        if (!active) return
        const firstError = driverResult.error || vehicleResult.error
        if (firstError) { setError(firstError.message); return }
        setDrivers(Array.isArray(driverResult.data) ? driverResult.data.map((driver) => ({
          ...driver,
          vehicle_category: driver?.vehicle_category || 'Compact Car',
          vehicle_condition: driver?.vehicle_condition || 'Slightly Used',
          ev_charging_ready: Boolean(driver?.ev_charging_ready)
        })) : [])
        setVehicles(Array.isArray(vehicleResult.data) ? vehicleResult.data.map((vehicle) => ({
          ...vehicle,
          vehicle_category: vehicle?.vehicle_category || 'Compact Car',
          condition: vehicle?.condition || 'Slightly Used',
          specs_summary: vehicle?.specs_summary || '',
          owner_type: vehicle?.owner_type || 'Commercial Dealership / Lot',
          approval_status: vehicle?.approval_status || 'approved',
          car_model: vehicle?.car_model || 'Fleet Vehicle',
          transmission: vehicle?.transmission || 'Automatic'
        })) : [])
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Operations data could not be loaded.')
      }
    }
    load()
    return () => { active = false }
  }, [session, isOperationsAdmin])

  useEffect(() => {
    if (!session || !isOperationsAdmin || !supabase) return undefined
    let active = true
    async function loadActiveSosAlerts() {
      try {
        const { data, error: alertsError } = await supabase
          .from('sos_alerts')
          .select('id, driver_name, driver_phone, vehicle_summary, latitude, longitude, accuracy_meters, google_maps_url, created_at')
          .eq('status', 'active')
          .order('created_at', { ascending: false })
        if (!active) return
        if (alertsError) {
          setSosFeedError(alertsError.message)
          return
        }
        setSosAlerts(data || [])
        setSosFeedError('')
      } catch (alertsError) {
        if (active) setSosFeedError(alertsError instanceof Error ? alertsError.message : 'The SOS alert request failed.')
      }
    }
    loadActiveSosAlerts()
    const timer = window.setInterval(loadActiveSosAlerts, 15000)
    const channel = supabase
      .channel('admin-active-driver-sos')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sos_alerts' }, loadActiveSosAlerts)
      .subscribe()
    return () => {
      active = false
      window.clearInterval(timer)
      supabase.removeChannel(channel)
    }
  }, [session, isOperationsAdmin])

  useEffect(() => {
    if (!session || !isOperationsAdmin || !supabase) {
      setRemittanceProofs([])
      return undefined
    }
    let active = true
    let loadingProofs = false
    async function loadRemittanceProofs(showLoading = false) {
      if (loadingProofs) return
      loadingProofs = true
      if (showLoading) setRemittanceProofLoading(true)
      setRemittanceProofError('')
      try {
        const { data, error: listError } = await supabase.storage
          .from(GHANA_CARD_BUCKET)
          .list('', { limit: 1000, sortBy: { column: 'created_at', order: 'desc' } })
        if (listError) throw listError
        const latestProofs = new Map()
        ;(data || []).forEach((file) => {
          const proof = remittanceProofFromStorageObject(file)
          if (!proof) return
          const previous = latestProofs.get(proof.paymentId)
          if (!previous || proof.version > previous.version) latestProofs.set(proof.paymentId, proof)
        })
        const latestProofList = [...latestProofs.values()]
          .sort((first, second) => (Date.parse(second.submittedAt) || 0) - (Date.parse(first.submittedAt) || 0)
            || second.version - first.version)
          .slice(0, 100)
        if (active) setRemittanceProofs(latestProofList)
        if (latestProofList.length) {
          try {
            const { data: signedReceipts, error: signedReceiptsError } = await supabase.storage
              .from(GHANA_CARD_BUCKET)
              .createSignedUrls(latestProofList.map((proof) => proof.receiptPath), 300)
            if (signedReceiptsError) throw signedReceiptsError
            if (active) setRemittanceProofs(latestProofList.map((proof, index) => ({
              ...proof,
              receiptUrl: signedReceipts?.[index]?.signedUrl || ''
            })))
          } catch (previewError) {
            if (active) setRemittanceProofError(previewError instanceof Error ? `Receipt previews could not be loaded: ${previewError.message}` : 'Receipt previews could not be loaded.')
          }
        }
      } catch (loadError) {
        if (active) setRemittanceProofError(loadError instanceof Error ? `Remittance proofs could not be loaded: ${loadError.message}` : 'Remittance proofs could not be loaded.')
      } finally {
        if (active && showLoading) setRemittanceProofLoading(false)
        loadingProofs = false
      }
    }
    loadRemittanceProofs(true)
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') loadRemittanceProofs()
    }
    const refreshTimer = window.setInterval(refreshWhenVisible, 15000)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      active = false
      window.clearInterval(refreshTimer)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [session, isOperationsAdmin, remittanceRefreshKey])

  async function openRemittanceReceipt(proof) {
    if (!supabase) return
    setRemittanceReceiptLoadingId(proof.paymentId)
    setRemittanceProofError('')
    try {
      const { data, error: signedUrlError } = await supabase.storage
        .from(GHANA_CARD_BUCKET)
        .createSignedUrl(proof.receiptPath, 300)
      if (signedUrlError) throw signedUrlError
      setRemittanceProofs((current) => current.map((item) => (
        item.paymentId === proof.paymentId ? { ...item, receiptUrl: data.signedUrl } : item
      )))
    } catch (receiptError) {
      setRemittanceProofError(receiptError instanceof Error ? `The receipt could not be opened: ${receiptError.message}` : 'The receipt could not be opened.')
    } finally {
      setRemittanceReceiptLoadingId('')
    }
  }

  async function updateRemittanceProofStatus(proof, status) {
    if (!supabase || remittanceActionId) return
    setRemittanceActionId(proof.paymentId)
    setRemittanceProofError('')
    try {
      const bucket = supabase.storage.from(GHANA_CARD_BUCKET)
      const { data: receiptFile, error: downloadError } = await bucket.download(proof.receiptPath)
      if (downloadError) throw downloadError
      const updatedAt = new Date().toISOString()
      const updatedProof = {
        ...proof,
        status,
        version: proof.version + 1,
        statusUpdatedAt: updatedAt,
        receiptPath: `${crypto.randomUUID()}.jpg`,
        receiptUrl: ''
      }
      const { error: uploadError } = await bucket.upload(updatedProof.receiptPath, receiptFile, {
        contentType: 'image/jpeg',
        cacheControl: '3600',
        upsert: false,
        metadata: remittanceProofMetadata(updatedProof, status, updatedProof.version, updatedAt)
      })
      if (uploadError) throw uploadError

      setRemittanceProofs((current) => current.map((item) => (
        item.paymentId === proof.paymentId ? updatedProof : item
      )))
      const warnings = []
      const { error: removeError } = await bucket.remove([proof.receiptPath])
      if (removeError) warnings.push(`The status was saved, but the previous receipt copy could not be removed: ${removeError.message}`)
      try {
        const savedHistory = readDriverRemittanceHistory(proof.driverId)
        const updatedHistory = savedHistory.some((item) => item.paymentId === proof.paymentId)
          ? savedHistory.map((item) => item.paymentId === proof.paymentId ? updatedProof : item)
          : [updatedProof, ...savedHistory]
        writeDriverRemittanceHistory(proof.driverId, updatedHistory)
      } catch (storageError) {
        warnings.push(`The server status was saved, but local driver history could not be updated: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      }
      setRemittanceProofError(warnings.join(' '))
      showFloatingToast(`Payment marked ${status}`)
    } catch (statusError) {
      setRemittanceProofError(statusError instanceof Error ? `Payment status could not be saved: ${statusError.message}` : 'Payment status could not be saved.')
    } finally {
      setRemittanceActionId('')
    }
  }

  async function resolveSosAlert(alertId) {
    if (!supabase) return
    setResolvingSosId(alertId)
    setSosFeedError('')
    try {
      const { data: resolvedRows, error: resolveError } = await supabase
        .from('sos_alerts')
        .update({ status: 'resolved', resolved_at: new Date().toISOString() })
        .eq('id', alertId)
        .eq('status', 'active')
        .select('id')
      if (resolveError) throw resolveError
      if (!resolvedRows?.length) throw new Error('The active SOS alert was not found or could not be resolved.')
      setSosAlerts((current) => current.filter((alert) => alert.id !== alertId))
    } catch (resolveError) {
      setSosFeedError(resolveError instanceof Error ? resolveError.message : 'The SOS alert could not be resolved.')
    } finally {
      setResolvingSosId('')
    }
  }

  async function signIn(event) {
    event.preventDefault()
    setError('')
    if (!supabase) { setError(supabaseSetupMessage); return }
    setBusy(true)
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password })
      if (authError) {
        setError(authError.message)
        return
      }
      if (!data.session) {
        setError('Operations sign-in did not return a session.')
        return
      }
      setSession(data.session)
      try {
        window.localStorage.setItem('ibis_admin_session', JSON.stringify(data.session))
      } catch (storageError) {
        setError(`You are signed in, but the Operations session could not be saved on this device: ${storageError instanceof Error ? storageError.message : 'browser storage is unavailable.'}`)
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Operations sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  if (!session) return (
    <Shell title="Greater Accra & Diaspora Operations">
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-md overflow-hidden rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 shadow-2xl shadow-black/30">
          <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-100" />
          <div className="p-6 sm:p-8">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/10 text-amber-300"><LockKeyhole /></div>
            <h2 className="text-2xl font-bold text-white">Greater Accra &amp; Diaspora Operations</h2>
            <p className="mt-2 text-sm text-slate-300">Sign in with your operations account.</p>
            <form className="mt-6 space-y-4" onSubmit={signIn}>
              <Field label="Email" icon={Mail}><input className={inputClass} type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></Field>
              <Field label="Password" icon={LockKeyhole}><input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></Field>
              {error && <Notice error>{error}</Notice>}
              <button className={`${buttonClass} w-full`} disabled={busy}>{busy ? 'Signing in…' : 'Sign In'}</button>
            </form>
          </div>
        </section>
      </main>
    </Shell>
  )
  if (session && !isOperationsAdmin) return (
    <Shell title="Operations access required">
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <section className="mx-auto max-w-xl rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-xl sm:p-5">
          <h1 className="text-xl font-bold text-white">Operations access required</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">This account is signed in but does not have the Operations Admin role. Sign out and use an authorized account.</p>
          {error && <Notice error>{error}</Notice>}
        </section>
      </main>
    </Shell>
  )

  return (
    <Shell title="Operations">
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {sosFeedError && <p role="alert" className="mb-4 rounded-xl border border-rose-400/30 bg-[#0d111a]/90 p-3 text-sm text-rose-200">Emergency alert feed could not be refreshed: {sosFeedError}</p>}
        {sosAlerts.length > 0 && <section aria-label="Active Emergency SOS alerts" className="mb-5 rounded-2xl border border-amber-400/20 border-l-4 border-l-rose-500 bg-[#0d111a]/90 p-4 text-slate-100 shadow-xl shadow-black/30 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-3 w-3 animate-pulse rounded-full bg-rose-300 shadow-[0_0_14px_rgba(253,164,175,0.9)]" aria-hidden="true" />
            <h2 className="text-sm font-black uppercase tracking-[0.12em] text-rose-100">Active Driver SOS · {sosAlerts.length}</h2>
            <span className="ml-auto text-xs text-rose-200">Live feed · refreshes every 15 seconds</span>
          </div>
          <div className="mt-3 space-y-3">
            {sosAlerts.map((alert) => <article key={alert.id} className="rounded-xl border border-amber-400/20 bg-[#090d16]/90 p-4 text-slate-100 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words font-bold text-white">{alert.driver_name} <span className="font-medium text-rose-100">· {alert.driver_phone}</span></p>
                  <p className="mt-1 text-sm text-rose-100">{alert.vehicle_summary || 'Vehicle not assigned'} · {alert.accuracy_meters != null ? `GPS accuracy ±${Math.round(Number(alert.accuracy_meters))}m` : 'GPS accuracy unavailable'}</p>
                  <p className="mt-1 text-xs text-rose-200">{new Date(alert.created_at).toLocaleString('en-GH', { timeZone: 'Africa/Accra' })} · {Number(alert.latitude).toFixed(5)}, {Number(alert.longitude).toFixed(5)}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <a className="inline-flex items-center justify-center rounded-lg border border-amber-300/50 bg-amber-300/10 px-3 py-2 text-sm font-semibold text-amber-100 hover:bg-amber-300/20" href={alert.google_maps_url} target="_blank" rel="noreferrer"><MapPin size={15} className="mr-1.5" />Open Map</a>
                  <button type="button" className="inline-flex items-center justify-center rounded-lg border border-rose-200/50 px-3 py-2 text-sm font-semibold text-rose-100 hover:bg-rose-800/70 disabled:opacity-60" onClick={() => resolveSosAlert(alert.id)} disabled={resolvingSosId === alert.id}>{resolvingSosId === alert.id ? 'Resolving…' : 'Mark Resolved'}</button>
                </div>
              </div>
              {alert.latitude != null && alert.longitude != null && (
                <div className="mt-3 overflow-hidden rounded-xl border border-rose-300/25 bg-black/20">
                  <iframe
                    title={`SOS location map for ${alert.driver_name}`}
                    className="h-64 w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    src={`https://maps.google.com/maps?q=${alert.latitude},${alert.longitude}&z=15&output=embed`}
                  />
                </div>
              )}
            </article>)}
          </div>
        </section>}
        <section aria-labelledby="remittance-admin-title" className="mb-6 rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-xl shadow-black/20 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 id="remittance-admin-title" className="text-sm font-black uppercase tracking-[0.12em] text-amber-100">Weekly Remittance Verification Queue</h2>
              <p className="mt-1 text-xs text-slate-400">{remittanceProofs.length} recent proof{remittanceProofs.length === 1 ? '' : 's'} · {remittanceProofs.filter((proof) => proof.status === 'Pending Verification').length} pending verification</p>
            </div>
            <button type="button" className="shrink-0 rounded-lg border border-amber-300/40 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/20 disabled:opacity-60" onClick={() => setRemittanceRefreshKey((current) => current + 1)} disabled={remittanceProofLoading}>
              {remittanceProofLoading ? 'Refreshing…' : 'Refresh Proofs'}
            </button>
          </div>
          {remittanceProofError && <p role="alert" className="mt-3 break-words rounded-lg border border-rose-400/30 bg-rose-950/40 p-3 text-sm text-rose-200">{remittanceProofError}</p>}
          {remittanceProofLoading && remittanceProofs.length === 0
            ? <p role="status" className="mt-3 text-sm text-slate-400">Loading submitted remittance proofs…</p>
            : remittanceProofs.length === 0
              ? <p className="mt-3 text-sm text-slate-400">No weekly remittance proofs have been submitted.</p>
              : <div className="mt-4 grid min-w-0 gap-3 lg:grid-cols-2">
                {remittanceProofs.map((proof) => {
                  const submittedDate = new Date(proof.submittedAt)
                  const statusClass = proof.status === 'Verified Paid'
                    ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                    : proof.status === 'Flagged'
                      ? 'border-rose-400/40 bg-rose-500/10 text-rose-200'
                      : 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                  return <article key={proof.paymentId} className="min-w-0 rounded-xl border border-slate-700 bg-[#080E1E] p-3 sm:p-4">
                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="break-words font-bold text-white">{proof.driverName}</h3>
                        <p className="mt-1 break-words text-xs text-slate-400">{proof.driverPhone || 'Driver phone unavailable'} · {proof.paymentNetwork}</p>
                      </div>
                      <span className={`max-w-full shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold ${statusClass}`}>{proof.status}</span>
                    </div>
                    {proof.receiptUrl
                      ? <a className="mt-3 inline-flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-900/70 p-2 text-xs font-semibold text-slate-100 hover:border-amber-400/40" href={proof.receiptUrl} target="_blank" rel="noreferrer">
                        <img className="h-16 w-20 rounded-md bg-black/30 object-cover" src={proof.receiptUrl} alt={`${proof.driverName} remittance receipt thumbnail`} loading="lazy" />
                        View Full Receipt
                      </a>
                      : <button type="button" className="mt-3 inline-flex min-h-9 items-center rounded-lg border border-slate-500 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700/60 disabled:opacity-60" onClick={() => openRemittanceReceipt(proof)} disabled={remittanceReceiptLoadingId === proof.paymentId}>
                        {remittanceReceiptLoadingId === proof.paymentId ? 'Opening…' : 'View Full Receipt'}
                      </button>}
                    <dl className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2">
                      <div className="min-w-0 rounded-lg bg-slate-900/70 p-2">
                        <dt className="text-[11px] text-slate-400">Amount Paid</dt>
                        <dd className="mt-1 break-words text-sm font-bold text-amber-100">GHS {money(proof.amountPaid)}</dd>
                      </div>
                      <div className="min-w-0 rounded-lg bg-slate-900/70 p-2">
                        <dt className="text-[11px] text-slate-400">Transaction ID / Reference</dt>
                        <dd className="mt-1 break-all text-sm font-semibold text-slate-100">{proof.transactionReference}</dd>
                      </div>
                    </dl>
                    <p className="mt-2 text-xs text-slate-500">Submitted {Number.isNaN(submittedDate.getTime()) ? 'date unavailable' : submittedDate.toLocaleString('en-GH')}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {proof.status !== 'Verified Paid' && <button type="button" className="inline-flex min-h-9 items-center rounded-lg border border-amber-300/40 bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-60" onClick={() => updateRemittanceProofStatus(proof, 'Verified Paid')} disabled={Boolean(remittanceActionId)}>
                        {remittanceActionId === proof.paymentId ? 'Saving…' : 'Verify & Credit Payment'}
                      </button>}
                      {proof.status !== 'Flagged' && <button type="button" className="inline-flex min-h-9 items-center rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/20 disabled:opacity-60" onClick={() => updateRemittanceProofStatus(proof, 'Flagged')} disabled={Boolean(remittanceActionId)}>
                        Flag Payment
                      </button>}
                    </div>
                  </article>
                })}
              </div>}
        </section>
        <div className="admin-kpi-grid grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: 'ACTIVE / TOTAL DRIVERS', value: `${metrics.activeDrivers} / ${metrics.totalDrivers}`, onClick: () => quickFilterPipeline('Placed') },
            { label: 'FLEET INVENTORY', value: metrics.fleetInventory, onClick: () => setTab(tabs[1]) },
            { label: 'PENDING KYC', value: metrics.pendingKyc, onClick: () => quickFilterPipeline('Pending') },
            { label: 'WEEKLY REMITTANCE', value: `GHS ${money(metrics.weeklyRemittance)}`, onClick: () => quickFilterPipeline('Placed') }
          ].map(({ label, value, onClick }) => <button key={label} type="button" onClick={onClick} className="min-w-0 rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-left text-slate-100 shadow-lg shadow-black/30 backdrop-blur-sm transition hover:border-amber-400/50 hover:bg-[#111827] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-400/30 sm:p-5">
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:text-xs">{label}</span>
            <span className="mt-2 block text-xl font-bold tabular-nums text-amber-200 sm:text-2xl">{value}</span>
            <span className="mt-3 block h-1 w-12 rounded-full bg-gradient-to-r from-slate-700 to-amber-400" />
          </button>)}
        </div>
        <div className="mt-6 overflow-hidden rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 text-slate-100 shadow-xl shadow-black/30 backdrop-blur-sm">
          <div className="h-1 bg-gradient-to-r from-slate-900 via-amber-600 to-amber-200" />
          <div role="tablist" aria-label="Operations sections" className="grid w-full grid-cols-2 gap-1.5 border-b border-amber-400/20 bg-[#080e1e]/90 p-1 sm:grid-cols-4">
            {tabs.map((item, index) => <button key={item} type="button" role="tab" aria-label={item} aria-selected={tab === item} onClick={() => setTab(item)} className={`min-w-0 w-full truncate rounded-lg px-2 py-2.5 text-xs font-semibold transition-all sm:text-sm ${tab === item ? 'bg-gradient-to-r from-amber-500 to-amber-400 font-bold text-slate-950 shadow-md shadow-amber-500/20' : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'}`}>{adminTabLabels[index]}</button>)}
          </div>
          <div className="p-4 sm:p-5">
            {error && <div className="mb-5"><Notice error>{error}</Notice></div>}
            {tab === tabs[0] && <DriverPipeline
              drivers={drivers}
              vehicles={vehicles}
              filterRequest={pipelineQuickFilter}
              onUpdate={(ids, patch) => {
                const updatedIds = new Set(ids)
                setDrivers((current) => current.map((driver) => updatedIds.has(driver.id) ? { ...driver, ...patch } : driver))
              }}
              onRefresh={() => setSession({ ...session })}
              onDelete={(ids) => {
                const deletedIds = new Set(ids)
                setDrivers((current) => current.filter((driver) => !deletedIds.has(driver.id)))
              }}
            />}
            {tab === tabs[1] && <Inventory
              vehicles={vehicles}
              showSubmissions={false}
              onUpdate={(id, patch) => setVehicles((current) => current.map((vehicle) => vehicle.id === id ? { ...vehicle, ...patch } : vehicle))}
              onRefresh={() => setSession({ ...session })}
              onDelete={(ids) => {
                const deletedIds = new Set(ids)
                setVehicles((current) => current.filter((vehicle) => !deletedIds.has(vehicle.id)))
              }}
            />}
            {tab === tabs[2] && <Inventory
              vehicles={vehicles}
              showSubmissions
              submissionsOnly
              onUpdate={(id, patch) => setVehicles((current) => current.map((vehicle) => vehicle.id === id ? { ...vehicle, ...patch } : vehicle))}
              onRefresh={() => setSession({ ...session })}
              onDelete={(ids) => {
                const deletedIds = new Set(ids)
                setVehicles((current) => current.filter((vehicle) => !deletedIds.has(vehicle.id)))
              }}
            />}
            {tab === tabs[3] && <ShowcaseLauncher navigate={navigate} />}
          </div>
        </div>
      </main>
    </Shell>
  )
}

export function DriverPipeline({ drivers, vehicles, filterRequest, onUpdate, onRefresh, onDelete }) {
  const [filter, setFilter] = useState('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [notes, setNotes] = useState({})
  const [working, setWorking] = useState('')
  const [error, setError] = useState('')
  const [previewDriver, setPreviewDriver] = useState(null)
  const bulkDeleteInProgress = useRef(false)
  const bulkUpdateInProgress = useRef(false)
  const availableVehicles = vehicles.filter((vehicle) => vehicle.status === 'Available')
  const search = searchTerm.trim().toLocaleLowerCase()
  const filteredDrivers = (filter === 'All' ? drivers : drivers.filter((driver) => driver.vetting_status === filter))
    .filter((driver) => !search || [driver.full_name, driver.phone_number, driver.area_of_residence, driver.ghana_card_number]
      .some((value) => String(value || '').toLocaleLowerCase().includes(search)))
  const listed = [...filteredDrivers].sort((first, second) => {
    if (sortBy === 'rating') {
      const firstRating = Number(first.app_rating)
      const secondRating = Number(second.app_rating)
      return (Number.isFinite(secondRating) ? secondRating : -Infinity) - (Number.isFinite(firstRating) ? firstRating : -Infinity)
    }
    return (Date.parse(second.created_at || '') || 0) - (Date.parse(first.created_at || '') || 0)
  })
  const selectedVisibleDrivers = listed.filter((driver) => selectedIds.has(driver.id))
  const selectedCount = selectedVisibleDrivers.length
  const allVisibleSelected = listed.length > 0 && selectedCount === listed.length
  const placeableCount = selectedVisibleDrivers.filter((driver) => driver.vetting_status === 'Verified').length

  useEffect(() => {
    setFilter(filterRequest.status)
    setSelectedIds(new Set())
  }, [filterRequest])

  function toggleSelectAll() {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (allVisibleSelected) listed.forEach((driver) => next.delete(driver.id))
      else listed.forEach((driver) => next.add(driver.id))
      return next
    })
  }

  function changeFilter(status) {
    setFilter(status)
    setSelectedIds(new Set())
  }

  function changeSearch(value) {
    setSearchTerm(value)
    setSelectedIds(new Set())
  }

  function changeSort(value) {
    setSortBy(value)
    setSelectedIds(new Set())
  }

  function toggleSelected(driverId, selected) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (selected) next.add(driverId)
      else next.delete(driverId)
      return next
    })
  }

  async function updateDriver(id, patch) {
    if (working) return false
    if (!supabase) { setError(supabaseSetupMessage); return false }
    const previousDriver = drivers.find((driver) => driver.id === id)
    setWorking(id)
    setError('')
    onUpdate([id], patch)
    try {
      const { data: updatedRows, error: updateError } = await supabase
        .from('drivers')
        .update(patch)
        .eq('id', id)
        .select('id')
      if (updateError) throw updateError
      if (!updatedRows?.length) throw new Error('The driver application was not found or could not be updated.')
      setSelectedIds((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
      onRefresh()
      if (patch.vetting_status) showFloatingToast(`${previousDriver?.full_name || 'Driver'} marked ${patch.vetting_status}`)
      else if (patch.selected_vehicle_id !== undefined) showFloatingToast('Lot assignment saved')
      else if (patch.admin_notes !== undefined) showFloatingToast('Admin notes saved')
      else if (patch.cid_verification_status !== undefined || patch.cid_fee_paid !== undefined) showFloatingToast('CID verification checklist saved')
      return true
    } catch (updateError) {
      if (previousDriver) onUpdate([id], previousDriver)
      setError(updateError instanceof Error ? updateError.message : 'The driver application could not be updated.')
      return false
    } finally {
      setWorking('')
    }
  }

  async function updateSelectedDrivers(status) {
    if (working || bulkUpdateInProgress.current) return
    const eligibleDrivers = status === 'Placed'
      ? selectedVisibleDrivers.filter((driver) => driver.vetting_status === 'Verified')
      : selectedVisibleDrivers.filter((driver) => driver.vetting_status !== 'Placed')
    if (!eligibleDrivers.length) {
      showFloatingToast(status === 'Placed' ? 'Verify selected drivers before placement' : 'No eligible drivers selected')
      return
    }
    if (!supabase) { setError(supabaseSetupMessage); return }
    const ids = eligibleDrivers.map((driver) => driver.id)
    const previousDrivers = eligibleDrivers
    bulkUpdateInProgress.current = true
    setWorking('bulk')
    setError('')
    onUpdate(ids, { vetting_status: status })
    try {
      const { data: updatedRows, error: updateError } = await supabase
        .from('drivers')
        .update({ vetting_status: status })
        .in('id', ids)
        .select('id')
      if (updateError) throw updateError
      const updatedIds = new Set((updatedRows || []).map((driver) => driver.id))
      const failedDrivers = previousDrivers.filter((driver) => !updatedIds.has(driver.id))
      failedDrivers.forEach((driver) => onUpdate([driver.id], driver))
      setSelectedIds((current) => new Set([...current].filter((id) => !updatedIds.has(id))))
      onRefresh()
      if (updatedIds.size) showFloatingToast(`${updatedIds.size} driver${updatedIds.size === 1 ? '' : 's'} marked ${status}`)
      if (failedDrivers.length) setError(`Updated ${updatedIds.size} selected drivers; ${failedDrivers.length} could not be updated.`)
    } catch (updateError) {
      previousDrivers.forEach((driver) => onUpdate([driver.id], driver))
      setError(updateError instanceof Error ? updateError.message : `The selected drivers could not be marked ${status}.`)
    } finally {
      bulkUpdateInProgress.current = false
      setWorking('')
    }
  }

  function assignVehicle(driver, vehicleId) {
    const assignedVehicle = availableVehicles.find((vehicle) => String(vehicle.id) === vehicleId)
    return updateDriver(driver.id, {
      selected_vehicle_id: vehicleId || null,
      preferred_vehicle: assignedVehicle
        ? vehicleSummary(assignedVehicle)
        : driver.preferred_vehicle || driver.preferred_car || ANY_AVAILABLE_VEHICLE,
      vehicle_category: assignedVehicle?.vehicle_category || driver.vehicle_category || 'Compact Car',
      vehicle_condition: assignedVehicle?.condition || driver.vehicle_condition || 'Slightly Used'
    })
  }

  async function setGuarantorVerified(driver, number, verified) {
    const savedAdminNotes = parseDriverAdminNotes(driver.admin_notes)
    const nextVerifications = { ...savedAdminNotes.verifications }
    if (verified) nextVerifications[number] = { verified: true, verifiedAt: new Date().toISOString() }
    else delete nextVerifications[number]
    const noteText = notes[driver.id] ?? savedAdminNotes.notes
    const updated = await updateDriver(driver.id, {
      admin_notes: serializeDriverAdminNotes(noteText, nextVerifications)
    })
    if (updated) setNotes((current) => ({ ...current, [driver.id]: noteText }))
  }

  function exportDrivers() {
    try {
      const rows = [
        ['Application ID', 'Full Name', 'Phone Number', 'Gender', 'Ghana Card Number', 'Area', 'License Class', 'Rating', 'Years Experience', 'Remittance Schedule', 'Deposit Readiness', 'Preferred Vehicle', 'Vehicle Category', 'Vehicle Condition', 'EV Charging Ready', 'Assigned Vehicle ID', 'Status', 'Admin Notes', 'Guarantor 1 Name', 'Guarantor 1 Phone', 'Guarantor 1 Ghana Card', 'Guarantor 1 Residential Area', 'Guarantor 1 Relationship', 'Guarantor 1 Occupation', 'Guarantor 2 Name', 'Guarantor 2 Phone', 'Guarantor 2 Ghana Card', 'Guarantor 2 Residential Area', 'Guarantor 2 Relationship', 'Guarantor 2 Occupation', 'CID Officer Name', 'CID Badge Number', 'CID Station', 'CID Officer Phone', 'CID Reference Number', 'CID Verification Status', 'CID Verification Fee (GHS)', 'CID Fee Paid', 'CID Remarks', 'Created At'],
        ...listed.map((driver) => [
          driver.id,
          driver.full_name,
          driver.phone_number,
          driver.gender,
          driver.ghana_card_number,
          driver.area_of_residence,
          driver.license_class,
          driver.app_rating,
          driver.years_experience,
          driver.payment_preference,
          driver.deposit_ready,
          driver.preferred_vehicle || driver.preferred_car,
          driver.vehicle_category,
          driver.vehicle_condition,
          driver.ev_charging_ready,
          driver.selected_vehicle_id,
          driver.vetting_status,
          parseDriverAdminNotes(driver.admin_notes).notes,
          driver.guarantor_1_name,
          driver.guarantor_1_phone,
          driver.guarantor_1_ghana_card,
          driver.guarantor_1_residential_area,
          driver.guarantor_1_relationship,
          driver.guarantor_1_occupation,
          driver.guarantor_2_name,
          driver.guarantor_2_phone,
          driver.guarantor_2_ghana_card,
          driver.guarantor_2_residential_area,
          driver.guarantor_2_relationship,
          driver.guarantor_2_occupation,
          driver.cid_officer_name,
          driver.cid_badge_number,
          driver.cid_station,
          driver.cid_officer_phone,
          driver.cid_reference_number,
          driver.cid_verification_status,
          driver.cid_fee_amount,
          driver.cid_fee_paid,
          driver.cid_notes,
          driver.created_at
        ])
      ]
      downloadCsv(`ibis-mobility-drivers-${new Date().toISOString().slice(0, 10)}.csv`, rows)
    } catch (exportError) {
      setError(exportError instanceof Error ? `Driver CSV export failed: ${exportError.message}` : 'Driver CSV export failed.')
    }
  }

  async function declineIdMismatch(driver) {
    const savedAdminNotes = parseDriverAdminNotes(driver.admin_notes)
    const currentNotes = (notes[driver.id] ?? savedAdminNotes.notes).trim()
    const nextNotes = [currentNotes, 'Declined (ID Mismatch)'].filter(Boolean).join('\n')
    const updated = await updateDriver(driver.id, {
      vetting_status: 'Rejected',
      admin_notes: serializeDriverAdminNotes(nextNotes, savedAdminNotes.verifications)
    })
    if (updated) setNotes((current) => ({ ...current, [driver.id]: nextNotes }))
    return updated
  }

  async function deleteDriver(driver) {
    if (!window.confirm("Permanently delete this driver application? This cannot be undone.")) return
    if (!supabase) { setError(supabaseSetupMessage); return }
    setWorking(driver.id)
    setError('')
    let applicationDeleted = false
    try {
      const { data: deletedRows, error: deleteError } = await supabase
        .from('drivers')
        .delete()
        .eq('id', driver.id)
        .select('id')
      if (deleteError) {
        setError(deleteError.message)
        return
      }
      if (!deletedRows?.length) {
        setError('The driver application was not found or could not be deleted.')
        return
      }

      applicationDeleted = true
      onDelete([driver.id])
      showFloatingToast(`${driver.full_name} application deleted`)
      setSelectedIds((current) => {
        const next = new Set(current)
        next.delete(driver.id)
        return next
      })
      onRefresh()
      const cleanupErrors = []
      const cardPhotoError = await removeGhanaCardPhoto(driver.ghana_card_photo)
      if (cardPhotoError) cleanupErrors.push(`Ghana Card photo: ${cardPhotoError}`)
      const avatarError = await removeDriverAvatar(driver.profile_photo_url)
      if (avatarError) cleanupErrors.push(`profile photo: ${avatarError}`)
      if (cleanupErrors.length) setError(`The application was deleted, but its ${cleanupErrors.join(' and ')} could not be removed.`)
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : 'An unexpected error occurred.'
      setError(applicationDeleted
        ? `Application deleted, but the driver list could not be updated: ${message}`
        : `The application could not be deleted: ${message}`)
    } finally {
      setWorking('')
    }
  }

  async function deleteSelected() {
    const selectedDrivers = selectedVisibleDrivers
    if (!selectedDrivers.length || bulkDeleteInProgress.current) return
    const count = selectedDrivers.length
    if (!window.confirm(`Permanently delete ${count} selected records? This cannot be undone.`)) return
    if (!supabase) { setError(supabaseSetupMessage); return }

    bulkDeleteInProgress.current = true
    setWorking('bulk')
    setError('')
    try {
      const selectedDriverIds = selectedDrivers.map((driver) => driver.id)
      const { data: deletedRows, error: deleteError } = await supabase
        .from('drivers')
        .delete()
        .in('id', selectedDriverIds)
        .select('id')
      if (deleteError) {
        setError(deleteError.message)
        return
      }

      const deletedIds = (deletedRows || []).map((driver) => driver.id)
      if (!deletedIds.length) {
        setError('The selected applications were not found or could not be deleted.')
        return
      }

      const deletedIdSet = new Set(deletedIds)
      const deletedDrivers = selectedDrivers.filter((driver) => deletedIdSet.has(driver.id))
      onDelete(deletedIds)
      showFloatingToast(`${deletedIds.length} driver application${deletedIds.length === 1 ? '' : 's'} deleted`)
      setSelectedIds((current) => new Set([...current].filter((id) => !deletedIdSet.has(id))))
      onRefresh()
      const errors = []
      const photoPaths = deletedDrivers.map((driver) => driver.ghana_card_photo).filter(Boolean)
      if (photoPaths.length) {
        try {
          const { error: photoError } = await supabase.storage.from(GHANA_CARD_BUCKET).remove(photoPaths)
          if (photoError) errors.push(`The applications were deleted, but their Ghana Card photos could not be removed: ${photoError.message}`)
        } catch (photoError) {
          errors.push(`The applications were deleted, but their Ghana Card photos could not be removed: ${photoError instanceof Error ? photoError.message : 'an unexpected error occurred.'}`)
        }
      }
      const avatarPaths = deletedDrivers.map((driver) => driver.profile_photo_url).filter(Boolean).map(driverAvatarObjectPath)
      const invalidAvatarCount = avatarPaths.filter((path) => !path).length
      const validAvatarPaths = avatarPaths.filter(Boolean)
      if (invalidAvatarCount) errors.push(`${invalidAvatarCount} profile photo URL(s) were not recognized as driver-avatars uploads and could not be removed.`)
      if (validAvatarPaths.length) {
        try {
          const { error: avatarError } = await supabase.storage.from(DRIVER_AVATAR_BUCKET).remove(validAvatarPaths)
          if (avatarError) errors.push(`The applications were deleted, but their profile photos could not be removed: ${avatarError.message}`)
        } catch (avatarError) {
          errors.push(`The applications were deleted, but their profile photos could not be removed: ${avatarError instanceof Error ? avatarError.message : 'an unexpected error occurred.'}`)
        }
      }
      if (deletedIds.length !== count) {
        errors.push(`Deleted ${deletedIds.length} of ${count} selected applications; the remaining applications could not be deleted.`)
      }
      if (errors.length) setError(errors.join(' '))
    } catch (deleteError) {
      const message = deleteError instanceof Error ? deleteError.message : 'An unexpected error occurred.'
      setError(`The selected applications could not be deleted: ${message}`)
    } finally {
      bulkDeleteInProgress.current = false
      setWorking('')
    }
  }

  return <div>
    <div className="mb-5">
      <p className="mb-2 text-sm font-semibold text-slate-300">Filter by application status</p>
      <div role="group" aria-label="Filter by application status" className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-slate-800 bg-[#080E1E] p-1.5">{driverStatuses.map((status) => <button key={status} onClick={() => changeFilter(status)} aria-pressed={filter === status} className={`rounded-lg px-4 py-2 text-sm font-semibold transition-all ${filter === status ? 'bg-gradient-to-r from-amber-500 to-amber-400 font-bold text-slate-950 shadow-md shadow-amber-500/20' : 'text-slate-300 hover:bg-slate-700/70 hover:text-white'}`}>{status}</button>)}</div>
    </div>
    <div className="mb-5 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto]">
      <Field label="Search Driver Pipeline">
        <input className={inputClass} type="search" value={searchTerm} onChange={(event) => changeSearch(event.target.value)} placeholder="Search by name, phone, area, or Ghana Card..." />
      </Field>
      <Field label="Sort drivers">
        <select className={inputClass} value={sortBy} onChange={(event) => changeSort(event.target.value)}>
          <option value="newest">Newest First</option>
          <option value="rating">Highest Rating</option>
        </select>
      </Field>
      <button type="button" className={`${secondaryButtonClass} w-full sm:w-auto`} onClick={exportDrivers}>Export CSV</button>
    </div>
    {error && <div className="mb-4"><Notice error>{error}</Notice></div>}
    <BulkActionBar
      itemCount={listed.length}
      itemLabel="driver applications"
      selectedCount={selectedCount}
      allSelected={allVisibleSelected}
      onToggleAll={toggleSelectAll}
      onClear={() => setSelectedIds(new Set())}
      onVerify={() => updateSelectedDrivers('Verified')}
      onPlace={() => updateSelectedDrivers('Placed')}
      canPlace={placeableCount > 0}
      onDelete={deleteSelected}
      busy={Boolean(working)}
    />
    {listed.length === 0 ? <p className="rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-6 text-center text-sm text-slate-300">No drivers found for this filter and search.</p> : <div className="space-y-4">{listed.map((driver) => {
      const assignedVehicle = vehicles.find((vehicle) => String(vehicle.id) === String(driver.selected_vehicle_id))
      const vehicleCategory = assignedVehicle?.vehicle_category || driver.vehicle_category || 'Compact Car'
      const imageName = assignedVehicle?.car_model || driver.preferred_vehicle || driver.preferred_car || 'Any Available Compact Car'
      const selectedVehicleName = assignedVehicle ? vehicleSummary(assignedVehicle) : driver.preferred_vehicle || driver.preferred_car || ANY_AVAILABLE_VEHICLE
      const phone = normalizeGhanaPhoneNumber(driver.phone_number)
      const messageUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(`Hello ${driver.full_name}, we are contacting you regarding your driver application. Please reply to arrange your verification. Regards, Ibis Mobility & Fleet Services.`)}` : ''
      const savingDriver = working === driver.id
      return <article key={driver.id} className="rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-2xl shadow-black/20 sm:p-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="min-w-0 space-y-4 lg:col-span-7">
            <header className="rounded-xl border border-amber-400/20 bg-[#080E1E] p-3 sm:p-4">
              <div className="flex items-start gap-3">
                <label className="mt-1 flex shrink-0 cursor-pointer items-center" aria-label={`Select ${driver.full_name}`}>
                  <input className="accent-amber-500 h-4 w-4 cursor-pointer rounded" type="checkbox" checked={selectedIds.has(driver.id)} onChange={(event) => toggleSelected(driver.id, event.target.checked)} disabled={Boolean(working)} />
                </label>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="break-words text-lg font-bold text-white">{driver.full_name}</h3>
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${driver.vetting_status === 'Placed' ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200' : driver.vetting_status === 'Rejected' ? 'border-rose-400/40 bg-rose-500/10 text-rose-200' : driver.vetting_status === 'Verified' ? 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200' : 'border-amber-400/40 bg-amber-500/10 text-amber-200'}`}>{driver.vetting_status || 'Pending'}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
                    <span>Ghana Card: {driver.ghana_card_number || '—'}</span>
                    <span>Gender: {driver.gender || '—'}</span>
                    <span>{driver.phone_number || 'Phone not provided'}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    {messageUrl
                      ? <a className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:underline" href={messageUrl} target="_blank" rel="noreferrer"><MessageCircle size={14} aria-hidden="true" />Message on WhatsApp</a>
                      : <span className="text-xs text-slate-500">WhatsApp unavailable · no phone number</span>}
                    <AdminDriverPortalActions driver={driver} />
                  </div>
                </div>
              </div>
            </header>

            <section aria-label="KYC metrics">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-amber-200">KYC &amp; Applicant Details</h4>
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[['Area', driver.area_of_residence || '—'], ['License Class', driver.license_class || '—'], ['Rating', driver.app_rating ?? '—'], ['Years Experience', driver.years_experience ?? '—'], ['Remittance', driver.payment_preference || '—'], ['Deposit Readiness', driver.deposit_ready || '—']].map(([label, value]) => <div key={label} className="min-w-0 rounded-lg border border-amber-400/15 bg-amber-500/5 p-2.5">
                  <dt className="text-[11px] text-slate-400">{label}</dt>
                  <dd className="mt-1 break-words text-sm font-semibold text-slate-100">{value}</dd>
                </div>)}
              </dl>
            </section>

            <section className="rounded-xl border border-amber-500/25 bg-[#080E1E] p-3 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-amber-100">Guarantor Verification</h4>
                <p className="text-[11px] text-slate-400">Private contact details · Operations only</p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {[1, 2].map((number) => {
                  const name = driver[`guarantor_${number}_name`]
                  const guarantorPhone = driver[`guarantor_${number}_phone`]
                  const normalizedPhone = normalizeGhanaPhoneNumber(guarantorPhone)
                  const verification = parseDriverAdminNotes(driver.admin_notes).verifications[number]
                  const relationship = driver[`guarantor_${number}_relationship`]
                  const occupation = driver[`guarantor_${number}_occupation`]
                  const ghanaCard = driver[`guarantor_${number}_ghana_card`]
                  const residentialArea = driver[`guarantor_${number}_residential_area`]
                  const whatsappMessage = `Hello ${name || 'there'}, this is Ibis Mobility & Fleet Services, Weija-Gbawe. Please confirm that you are a guarantor for ${driver.full_name}'s driver application. Reply to let us know if you agree or if you need clarification. Thank you.`
                  return <div key={number} className="min-w-0 rounded-lg border border-slate-700 bg-[#0d111a] p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-amber-300">Guarantor {number}</p>
                    <p className="mt-2 break-words font-semibold text-white">{name || 'Not provided'}</p>
                    <p className="mt-1 text-xs text-slate-400">{relationship || 'Relationship not provided'}{occupation ? ` · ${occupation}` : ''}</p>
                    <p className="mt-2 break-words text-xs text-slate-300">Ghana Card: {ghanaCard || 'Not provided'}</p>
                    <p className="mt-1 break-words text-xs text-slate-300">Residential Area / GhanaPostGPS: {residentialArea || 'Not provided'}</p>
                    {guarantorPhone && isValidGhanaPhoneNumber(guarantorPhone)
                      ? <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                        <a className="font-semibold text-amber-300 hover:underline" href={`tel:+${normalizedPhone}`}>{guarantorPhone}</a>
                        <a className="inline-flex min-h-8 items-center rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20" href={`https://wa.me/${normalizedPhone}?text=${encodeURIComponent(whatsappMessage)}`} target="_blank" rel="noreferrer">Verify via WhatsApp</a>
                      </div>
                      : <p className="mt-2 text-sm text-slate-500">{guarantorPhone ? 'A valid Ghana phone number is required for WhatsApp verification.' : 'Phone not provided'}</p>}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-700 pt-3">
                      <label className="flex min-w-0 cursor-pointer items-center gap-2 text-xs font-semibold text-slate-200">
                        <input
                          className="h-4 w-4 shrink-0 accent-amber-400"
                          type="checkbox"
                          checked={Boolean(verification?.verified)}
                          onChange={(event) => setGuarantorVerified(driver, number, event.target.checked)}
                          disabled={Boolean(working)}
                          aria-label={`Guarantor ${number} Verified`}
                        />
                        <span>Guarantor {number} Verified</span>
                      </label>
                      {verification?.verified && <span className="shrink-0 rounded-full border border-amber-300/40 bg-amber-400/10 px-2 py-1 text-[11px] font-semibold text-amber-100">
                        Guarantor {number} Verified • {formatDayMonth(verification.verifiedAt)}
                      </span>}
                    </div>
                  </div>
                })}
              </div>
            </section>

            <CidVerificationPanel driver={driver} busy={Boolean(working)} onSave={updateDriver} />
          </section>

          <aside className="min-w-0 space-y-4 lg:col-span-5">
            <section className="rounded-xl border border-amber-400/20 bg-[#080E1E] p-3 sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-amber-200">Chosen Asset &amp; Assignment</h4>
                <span className="rounded-full border border-slate-600 bg-slate-900 px-2 py-1 text-[10px] font-semibold text-slate-300">{vehicleCategory}</span>
              </div>
              <FleetVehicleVisual name={imageName} category={vehicleCategory} className="w-full" />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-words text-sm font-bold text-white">{selectedVehicleName}</p>
                <span className="shrink-0 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-100">{assignedVehicle?.condition || driver.vehicle_condition || 'Slightly Used'}</span>
              </div>
              {assignedVehicle && <p className="mt-2 text-xs tabular-nums text-slate-300">Weekly remittance: GHS {money(assignedVehicle.driver_all_in_weekly)}</p>}
              {vehicleCategory === 'Electric Vehicle (EV)' && <p className="mt-1 text-xs text-cyan-200">EV charging: {driver.ev_charging_ready ? 'Ready' : 'Not confirmed'}</p>}
            </section>

            <GhanaCardReview
              driver={driver}
              onDecline={() => declineIdMismatch(driver)}
              onVerify={() => updateDriver(driver.id, { vetting_status: 'Verified' })}
              onPreview={() => setPreviewDriver(driver)}
            />

            <Field label="Assigned Lot Vehicle">
              <select className={inputClass} value={driver.selected_vehicle_id || ''} disabled={Boolean(working)} onChange={(event) => assignVehicle(driver, event.target.value)}>
                <option value="">Unassigned / Preferred Only</option>
                {availableVehicles.map((vehicle) => <option key={vehicle.id} value={String(vehicle.id)}>{vehicleSummary(vehicle)}</option>)}
                {vehicles.filter((vehicle) => vehicle.status !== 'Available' && String(vehicle.id) === String(driver.selected_vehicle_id)).map((vehicle) => <option key={vehicle.id} value={String(vehicle.id)}>{vehicleSummary(vehicle)} — {vehicle.status || 'Unavailable'}</option>)}
              </select>
              {savingDriver && <span role="status" className="mt-1 block text-xs text-amber-200">Saving vehicle assignment…</span>}
            </Field>

            <Field label="Admin Notes">
              <textarea
                className={`${inputClass} min-h-20 resize-y`}
                value={notes[driver.id] ?? parseDriverAdminNotes(driver.admin_notes).notes}
                onChange={(event) => setNotes((current) => ({ ...current, [driver.id]: event.target.value }))}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={adminNotesButtonClass} disabled={Boolean(working)} onClick={() => updateDriver(driver.id, {
                admin_notes: serializeDriverAdminNotes(
                  notes[driver.id] ?? parseDriverAdminNotes(driver.admin_notes).notes,
                  parseDriverAdminNotes(driver.admin_notes).verifications
                )
              })}>
                {savingDriver ? 'Saving…' : 'Save Notes'}
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-sm font-semibold text-emerald-200 transition-colors hover:border-emerald-300/60 hover:bg-emerald-500/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/25 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={Boolean(working) || ['Verified', 'Placed'].includes(driver.vetting_status)}
                onClick={() => updateDriver(driver.id, { vetting_status: 'Verified' })}
              >
                <ShieldCheck size={15} aria-hidden="true" />{savingDriver ? 'Saving…' : 'Verify KYC'}
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-lg border border-amber-300/50 bg-amber-400/15 px-3 py-2 text-sm font-bold text-amber-100 transition hover:bg-amber-400/25 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={Boolean(working) || driver.vetting_status !== 'Verified'}
                onClick={() => updateDriver(driver.id, { vetting_status: 'Placed' })}
              >
                {savingDriver ? 'Saving…' : 'Placed'}
              </button>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-lg border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-sm font-semibold text-rose-200 transition-colors hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                disabled={Boolean(working)}
                onClick={() => updateDriver(driver.id, { vetting_status: 'Rejected' })}
              >
                {savingDriver ? 'Saving…' : 'Rejected'}
              </button>
              <button type="button" className={`${deleteButtonClass} col-span-2`} disabled={Boolean(working)} onClick={() => deleteDriver(driver)}>
                <Trash2 size={15} aria-hidden="true" />{savingDriver ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </aside>
        </div>
      </article>
    })}</div>}
    {previewDriver && <DriverPortalPreviewModal driver={previewDriver} vehicles={vehicles} onClose={() => setPreviewDriver(null)} />}
  </div>
}

export function CidVerificationPanel({ driver, busy, onSave }) {
  const [form, setForm] = useState(() => ({
    cid_officer_name: driver.cid_officer_name || '',
    cid_badge_number: driver.cid_badge_number || '',
    cid_station: driver.cid_station || '',
    cid_officer_phone: driver.cid_officer_phone || '',
    cid_reference_number: driver.cid_reference_number || '',
    cid_verification_status: driver.cid_verification_status || 'Pending',
    cid_fee_paid: Boolean(driver.cid_fee_paid),
    has_two_guarantors: Boolean(driver.has_two_guarantors),
    cid_notes: driver.cid_notes || ''
  }))
  const [saved, setSaved] = useState(false)

  function updateField(event) {
    const { name, value, type, checked } = event.target
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }))
    setSaved(false)
  }

  async function saveChecklistField(field, value) {
    const previousValue = form[field]
    setForm((current) => ({ ...current, [field]: value }))
    setSaved(false)
    const patch = { [field]: value }
    if (field === 'cid_fee_paid') patch.cid_fee_amount = 300
    const savedSuccessfully = await onSave(driver.id, patch)
    if (!savedSuccessfully) setForm((current) => ({ ...current, [field]: previousValue }))
    setSaved(savedSuccessfully)
  }

  async function saveVerification(event) {
    event.preventDefault()
    const savedSuccessfully = await onSave(driver.id, {
      cid_officer_name: form.cid_officer_name.trim() || null,
      cid_badge_number: form.cid_badge_number.trim() || null,
      cid_station: form.cid_station.trim() || null,
      cid_officer_phone: form.cid_officer_phone.trim() || null,
      cid_reference_number: form.cid_reference_number.trim() || null,
      cid_verification_status: form.cid_verification_status,
      cid_fee_amount: 300,
      cid_fee_paid: form.cid_fee_paid,
      has_two_guarantors: form.has_two_guarantors,
      cid_notes: form.cid_notes.trim() || null
    })
    setSaved(savedSuccessfully)
  }

  const officerPhone = normalizeGhanaPhoneNumber(form.cid_officer_phone)

  return <details className="mt-4 rounded-xl border border-amber-500/40 bg-slate-900/90 p-4">
    <summary className="cursor-pointer font-bold text-amber-300">CID Background &amp; Guarantor Verification (GHS 300 Fee)</summary>
    <form className="mt-4 space-y-4" onSubmit={saveVerification}>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-700 bg-[#080E1E] p-3 text-xs font-semibold text-slate-200">
          <input className="mt-0.5 h-4 w-4 accent-amber-500" type="checkbox" checked={form.has_two_guarantors} disabled={busy} onChange={(event) => saveChecklistField('has_two_guarantors', event.target.checked)} />
          Guarantors recorded
        </label>
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-700 bg-[#080E1E] p-3 text-xs font-semibold text-slate-200">
          <input className="mt-0.5 h-4 w-4 accent-amber-500" type="checkbox" checked={form.cid_verification_status === 'Cleared'} disabled={busy} onChange={(event) => saveChecklistField('cid_verification_status', event.target.checked ? 'Cleared' : 'Pending')} />
          CID background cleared
        </label>
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-700 bg-[#080E1E] p-3 text-xs font-semibold text-slate-200">
          <input className="mt-0.5 h-4 w-4 accent-amber-500" type="checkbox" checked={form.cid_fee_paid} disabled={busy} onChange={(event) => saveChecklistField('cid_fee_paid', event.target.checked)} />
          GHS 300 fee paid
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Verifying CID Officer Full Name" labelClassName="text-slate-200">
          <input className={inputClass} name="cid_officer_name" value={form.cid_officer_name} onChange={updateField} autoComplete="off" />
        </Field>
        <Field label="Service / Badge Number" labelClassName="text-slate-200">
          <input className={inputClass} name="cid_badge_number" value={form.cid_badge_number} onChange={updateField} autoComplete="off" />
        </Field>
        <Field label="CID Office / Station" labelClassName="text-slate-200">
          <input className={inputClass} name="cid_station" value={form.cid_station} onChange={updateField} placeholder="e.g., Weija Divisional CID / CID HQ" autoComplete="off" />
        </Field>
        <Field label="CID Officer Phone Number" labelClassName="text-slate-200">
          <input className={inputClass} name="cid_officer_phone" type="tel" value={form.cid_officer_phone} onChange={updateField} autoComplete="off" />
          {form.cid_officer_phone && <span className="mt-2 flex gap-3 text-sm">
            <a className="font-semibold text-amber-300 hover:underline" href={`tel:+${officerPhone}`}>Call</a>
            <a className="font-semibold text-emerald-300 hover:underline" href={`https://wa.me/${officerPhone}`} target="_blank" rel="noreferrer">WhatsApp</a>
          </span>}
        </Field>
        <Field label="Clearance / Report Reference No." labelClassName="text-slate-200">
          <input className={inputClass} name="cid_reference_number" value={form.cid_reference_number} onChange={updateField} autoComplete="off" />
        </Field>
        <Field label="Verification Status" labelClassName="text-slate-200">
          <select className={inputClass} name="cid_verification_status" value={form.cid_verification_status} onChange={updateField}>
            {['Pending', 'Cleared', 'Flagged'].map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-700 bg-[#080E1E] p-3">
        <div>
          <p className="text-sm font-semibold text-slate-100">Verification Fee: GHS 300</p>
          <p className="mt-1 text-xs text-slate-400">GHS 300 — {form.cid_fee_paid ? 'Paid' : 'Unpaid'}</p>
        </div>
        {saved && <span role="status" className="text-xs font-semibold text-emerald-300">Checklist saved</span>}
      </div>
      <Field label="Verification Remarks" labelClassName="text-slate-200">
        <textarea className={`${inputClass} min-h-24 resize-y`} name="cid_notes" value={form.cid_notes} onChange={updateField} />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <button className={buttonClass} type="submit" disabled={busy}>Save CID Verification</button>
        {saved && <span role="status" className="text-sm font-semibold text-emerald-300">CID verification saved.</span>}
      </div>
    </form>
  </details>
}

export function GhanaCardReview({ driver, onDecline, onVerify, onPreview }) {
  const [open, setOpen] = useState(false)
  const [signedUrl, setSignedUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const [matchConfirmed, setMatchConfirmed] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return undefined
    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [open])

  async function viewPhoto() {
    if (!driver.ghana_card_photo) { setError('No Ghana Card photo is available for this driver.'); return }
    setBusy(true)
    setError('')
    setImageLoaded(false)
    setMatchConfirmed(false)
    try {
      const { data, error: signedUrlError } = await supabase.storage
        .from(GHANA_CARD_BUCKET)
        .createSignedUrl(driver.ghana_card_photo, 300)
      if (signedUrlError) { setError(signedUrlError.message); return }
      setSignedUrl(data.signedUrl)
      setOpen(true)
    } catch (signedUrlError) {
      setError(signedUrlError instanceof Error ? signedUrlError.message : 'The Ghana Card photo could not be loaded.')
    } finally {
      setBusy(false)
    }
  }

  async function decline() {
    const updated = await onDecline()
    if (updated) setOpen(false)
    else setError('The rejection could not be saved. Check the pipeline error for details.')
  }

  async function verify() {
    const updated = await onVerify()
    if (updated) setOpen(false)
    else setError('Verification could not be saved. Check the pipeline error for details.')
  }

  return <>
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <div className="flex flex-wrap gap-2 sm:justify-end">
        <button className={idReviewButtonClass} onClick={viewPhoto} disabled={busy}>
          <IdCard size={16} />{busy ? 'Loading ID…' : 'View Ghana Card ID'}
        </button>
        <button type="button" className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/30 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 shadow-sm transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/25" onClick={onPreview}>
          <Eye size={16} />Preview Portal
        </button>
      </div>
      {!driver.ghana_card_photo && <span className="text-xs text-amber-200">No ID photo uploaded</span>}
      {error && <span role="alert" className="max-w-xs text-xs text-red-700">{error}</span>}
    </div>
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy/75 p-4" role="dialog" aria-modal="true" aria-labelledby={`ghana-card-title-${driver.id}`}>
      <section className="my-auto w-full max-w-xl overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0B1120] text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-700 p-5">
          <div><h2 id={`ghana-card-title-${driver.id}`} className="text-lg font-bold text-navy">Ghana Card ID Verification</h2><p className="mt-1 text-sm text-slate-600">{driver.full_name} · {driver.ghana_card_number}</p></div>
          <button type="button" className={secondaryButtonClass} onClick={() => setOpen(false)} aria-label="Close Ghana Card photo"><X size={18} /></button>
        </div>
        <div className="p-5">
          <img className="mx-auto max-h-[60vh] w-full rounded-xl border border-slate-200 bg-slate-50 object-contain" src={signedUrl} alt={`Front of Ghana Card for ${driver.full_name}`} onLoad={() => setImageLoaded(true)} onError={() => { setImageLoaded(false); setError('The signed Ghana Card image could not be displayed. Request a new photo preview.') }} />
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slateink">
            <input className="mt-1 h-4 w-4 shrink-0 accent-amber-700" type="checkbox" checked={matchConfirmed} disabled={!imageLoaded} onChange={(event) => setMatchConfirmed(event.target.checked)} />
            <span>I inspected the photo; the name and Ghana Card number match the application.</span>
          </label>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button className={secondaryButtonClass} onClick={() => setOpen(false)}>Close</button>
            <button className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 shadow-sm transition hover:bg-red-100" onClick={decline} disabled={busy}>Decline (ID Mismatch)</button>
            <button className={buttonClass} onClick={verify} disabled={busy || !imageLoaded || !matchConfirmed}>Confirm ID &amp; Verify</button>
          </div>
          {error && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{error}</p>}
        </div>
      </section>
    </div>}
  </>
}

function AdminDriverPortalActions({ driver }) {
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const phone = String(driver.phone_number || '').trim()
  const identifier = phone
    ? phone
    : String(driver.email || '').trim().toLowerCase()
  const portalUrl = new URL(DRIVER_PORTAL_PATH, window.location.origin)
  if (identifier) portalUrl.searchParams.set('identifier', identifier)
  const whatsappUrl = phone
    ? `https://wa.me/${normalizeGhanaPhoneNumber(phone)}?text=${encodeURIComponent(`Hello ${driver.full_name}, your Ibis Mobility & Fleet Services Driver Portal is ready. Sign in with your phone number and private 4-digit PIN. Open your portal: ${portalUrl.href}. Regards, Ibis Mobility & Fleet Services.`)}`
    : ''

  async function copyPortalLink() {
    setError('')
    try {
      if (!identifier) throw new Error('This driver has no phone number or email to prefill.')
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable in this browser.')
      await navigator.clipboard.writeText(portalUrl.href)
      setCopied(true)
      showFloatingToast('Copied!')
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : 'The Driver Portal link could not be copied.')
    }
  }

  return <div>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/25" onClick={copyPortalLink}>
        <Copy size={14} aria-hidden="true" />{copied ? 'Copied!' : 'Copy Driver Portal Link'}
      </button>
      {whatsappUrl
        ? <a className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/20 px-3 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-600 hover:text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/25" href={whatsappUrl} target="_blank" rel="noreferrer">Send Portal Link via WhatsApp</a>
        : <button type="button" className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-400" disabled>Send Portal Link via WhatsApp</button>}
    </div>
    {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
}

export function ShowcaseLauncher({ navigate }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function launch(event) {
    event.preventDefault()
    setError('')
    if (!/^\d{4}$/.test(pin)) { setError('Enter a 4-digit PIN.'); return }
    if (!supabase) { setError(supabaseSetupMessage); return }
    setBusy(true)
    try {
      const { error: saveError } = await supabase.rpc('set_dealer_showcase_pin', { p_pin: pin })
      if (saveError) { setError(saveError.message); return }
      setPin('')
      navigate('/dealer-view')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'The Dealer Showcase PIN could not be saved.')
    } finally {
      setBusy(false)
    }
  }
  return <section className="max-w-xl rounded-2xl border border-amber-400/20 bg-[#0d111a]/90 p-4 text-slate-100 shadow-lg shadow-black/30 sm:p-5"><div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-500/10 text-amber-300"><ShieldCheck /></div><h2 className="mt-4 text-xl font-bold text-white">Dealer Showcase Mode Launcher</h2><p className="mt-2 text-sm leading-relaxed text-slate-300">Set or replace the shared Dealer Showcase PIN. Dealers enter it to view verified driver profiles; the PIN is stored as a hash in Supabase.</p><form className="mt-5" onSubmit={launch}><div className="max-w-xs"><Field label="4-Digit PIN" icon={LockKeyhole}><input className={inputClass} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} type="password" value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required /></Field></div>{error && <div className="mt-4"><Notice error>{error}</Notice></div>}<button className={`${buttonClass} mt-5 w-full sm:w-auto`} type="submit" disabled={busy}><LockKeyhole size={18} />{busy ? 'Saving PIN…' : 'Save PIN & Launch Dealer Showcase'}</button></form></section>
}

export default AdminPage
