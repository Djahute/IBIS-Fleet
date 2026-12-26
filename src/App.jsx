import React, { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { supabase, supabaseSetupMessage } from './lib/supabase.js'
import { AppShellContext } from './components/Navbar.jsx'
import { BootSplash } from './components/BootSplash.jsx'
import { DRIVER_PORTAL_PATH, money } from './lib/catalog.js'
import { Shell } from './components/Navbar.jsx'
import { showFloatingToast } from './lib/helpers.js'

const ApplyPage = React.lazy(() => import('./pages/ApplyPage.jsx'))
const ListVehiclePage = React.lazy(() => import('./pages/ListVehiclePage.jsx'))
const DriverPortalPage = React.lazy(() => import('./pages/DriverPortalPage.jsx'))
const DealerPage = React.lazy(() => import('./pages/DealerViewPage.jsx'))
const AdminPage = React.lazy(() => import('./pages/AdminPage.jsx'))

function WelcomeLanding() {
  const [liveRates, setLiveRates] = useState({})
  const [rateError, setRateError] = useState('')
  const milestones = [
    ['Application & KYC', 'Identity, license and guarantor verification.'],
    ['Lot Handover', 'Inspect and take delivery of your matched vehicle.'],
    ['Mid-Term Review', 'Track remittances and operating compliance.'],
    ['Ownership Transfer', 'Complete the term and own the asset.']
  ]

  useEffect(() => {
    if (!supabase) {
      setRateError(supabaseSetupMessage)
      return undefined
    }
    let active = true
    supabase.rpc('get_public_fleet_rates')
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setRateError(`Live fleet rates are unavailable: ${error.message}`)
          return
        }
        const nextRates = {}
        for (const vehicle of data || []) {
          const category = vehicle.vehicle_category
          const rate = Number(vehicle.minimum_weekly_rate)
          if (!Number.isFinite(rate) || rate <= 0) continue
          nextRates[category] = nextRates[category] == null ? rate : Math.min(nextRates[category], rate)
        }
        setLiveRates(nextRates)
        setRateError('')
      })
      .catch((error) => {
        if (active) setRateError(`Live fleet rates are unavailable: ${error instanceof Error ? error.message : 'request failed.'}`)
      })
    return () => { active = false }
  }, [])

  const fleetTracks = [
    { key: 'Compact Car', label: 'Compact Car', category: 'Compact Car', programTrack: 'Compact Cars', image: '/vehicles/compact-hatch.png', baseline: 750, specs: '1.2L · Fuel Efficient · GPS Tracking' },
    { key: 'Electric Vehicle (EV)', label: 'EV / Hybrid', category: 'Electric Vehicle (EV)', programTrack: 'Electric Vehicles (EV)', image: '/vehicles/ev-seagull.png', baseline: 900, specs: 'Zero Emissions · 250km Range · Low Maintenance' },
    { key: 'Motorbike', label: 'Motorbike', category: 'Motorbike', programTrack: 'Motorbikes (Work & Pay)', image: '/vehicles/bike-haojue125.png', baseline: 350, specs: '125cc · Heavy-Duty Cargo · Comprehensive Cover' }
  ]

  return (
    <Shell title="Executive Ownership">
      <main className="welcome-landing mx-auto max-w-6xl space-y-3 px-4 py-3 sm:space-y-3 sm:px-6 sm:py-4">
        <div role="region" aria-labelledby="home-hero-heading" className="relative isolate overflow-hidden px-3 pt-2 pb-3 text-center">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.16)_0%,transparent_65%)]" />
          <div className="relative z-10">
            <img className="mx-auto h-32 w-32 object-contain drop-shadow-[0_14px_28px_rgba(245,158,11,0.24)] sm:h-36 sm:w-36" src="/ibis-emblem-5d.png" alt="Ibis Mobility & Fleet Services shield crest" />
            <h1 id="home-hero-heading" className="mx-auto mt-1 max-w-3xl text-2xl font-black leading-tight sm:text-4xl">
              <span className="block bg-gradient-to-r from-amber-200 via-amber-400 to-amber-200 bg-clip-text text-transparent">Drive to Own or Monetize</span>
              <span className="block text-white">Your Fleet in Greater Accra</span>
            </h1>
            <p className="mx-auto mt-1 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">Institutional-grade Work-and-Pay (Rent-to-Own) and Asset Placement across Compact Cars, EVs, and Motorbikes.</p>
            <div className="mx-auto mt-2 flex flex-wrap items-center justify-center gap-2">
              <Link className="gold-rim inline-flex min-h-9 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:brightness-110" to="/apply">Apply to Drive <ChevronRight size={13} /></Link>
              <Link className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 backdrop-blur hover:border-amber-400/40 hover:bg-amber-400/10" to="/list-vehicle">List Asset</Link>
              <Link className="inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 backdrop-blur hover:border-amber-400/40 hover:bg-amber-400/10" to="/driver-portal">Driver Portal</Link>
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-amber-400/20 bg-[#090d16]/70 p-3">
          <div className="mb-3 flex items-center justify-center gap-2">
            <h2 className="text-xs font-black uppercase tracking-[0.18em] text-amber-300 sm:text-sm">Live Fleet Tracks</h2>
            {rateError && <span className="text-[9px] text-slate-500">Showing starting rates</span>}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-3">
            {fleetTracks.map(({ key, label, category, programTrack, image, baseline, specs }) => {
              const rate = liveRates[category]
              return <Link
                key={key}
                to="/apply"
                state={{ fleetTrack: programTrack }}
                aria-label={`Apply for ${label}`}
                className="flex min-w-0 flex-col rounded-xl border border-amber-400/20 bg-[#0d111a]/90 p-3 text-left transition hover:border-amber-400/50"
              >
                <span className="block truncate whitespace-nowrap text-[10px] font-bold leading-tight text-slate-100 sm:text-[11px]">{label} <span className="text-amber-300">· From GHS {money(rate || baseline)}/wk · Rent-to-Own</span></span>
                <span className="mt-2 flex h-40 w-full items-center justify-center rounded-xl bg-gradient-to-b from-[#0b0f19]/60 to-[#060911] sm:h-44">
                  <img className="h-full w-[88%] max-w-[280px] object-contain [mask-image:radial-gradient(ellipse_at_center,black_68%,transparent_95%)] [-webkit-mask-image:radial-gradient(ellipse_at_center,black_68%,transparent_95%)]" src={image} alt="" loading="lazy" />
                </span>
                <span className="mt-1 block truncate text-center text-[9px] leading-tight text-slate-400 sm:text-[10px]">{specs}</span>
                <span className="mt-2 inline-flex min-h-8 w-full items-center justify-center rounded-lg bg-gradient-to-r from-amber-500 via-amber-300 to-yellow-500 px-2 text-[10px] font-black text-slate-950 shadow-sm shadow-amber-500/20 sm:text-xs">View Available Units</span>
              </Link>
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-amber-400/20 bg-[#090d16]/70 p-3">
          <h2 className="text-center text-xs font-black uppercase tracking-[0.18em] text-amber-300 sm:text-sm">The Path to Vehicle Ownership</h2>
          <ol className="relative mt-3 grid grid-cols-4 gap-1 sm:gap-2">
            <span aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-3 h-px bg-gradient-to-r from-amber-500/30 via-amber-300/70 to-amber-500/30 sm:top-4" />
            {milestones.map(([title, detail], index) => <li key={title} className="relative min-w-0 text-center">
              <span className="relative z-10 mx-auto flex h-6 w-6 items-center justify-center rounded-full border border-amber-300/70 bg-[#0d111a] text-[10px] font-black tabular-nums text-amber-200 sm:h-8 sm:w-8 sm:text-xs">{index + 1}</span>
              <p className="mt-2 text-[8px] font-semibold leading-tight text-slate-200 sm:text-xs">{title}</p>
              <p className="mt-1 hidden text-[9px] leading-tight text-slate-400 sm:block">{detail}</p>
            </li>)}
          </ol>
        </section>
      </main>
    </Shell>
  )
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const [installPrompt, setInstallPrompt] = useState(null)
  const [isInstalled, setIsInstalled] = useState(() => (
    window.matchMedia('(display-mode: standalone)').matches
    || navigator.standalone === true
  ))
  const [isIosSafari, setIsIosSafari] = useState(false)
  const [toast, setToast] = useState('')
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(!supabase)
  const [portalDriver, setPortalDriver] = useState(null)
  const [crestLoaded, setCrestLoaded] = useState(false)
  const [bootAnimationDone, setBootAnimationDone] = useState(false)
  const [bootSplashFadingOut, setBootSplashFadingOut] = useState(false)
  const [bootSplashHidden, setBootSplashHidden] = useState(false)

  useEffect(() => {
    if (!crestLoaded || bootAnimationDone) return undefined
    const timer = window.setTimeout(() => setBootAnimationDone(true), 1600)
    return () => window.clearTimeout(timer)
  }, [bootAnimationDone, crestLoaded])

  useEffect(() => {
    if (bootAnimationDone) return undefined
    const timer = window.setTimeout(() => {
      setCrestLoaded(true)
      setBootAnimationDone(true)
    }, 3500)
    return () => window.clearTimeout(timer)
  }, [bootAnimationDone])

  useEffect(() => {
    if (!crestLoaded || !authReady || !bootAnimationDone) return undefined
    setBootSplashFadingOut(true)
    const timer = window.setTimeout(() => setBootSplashHidden(true), 250)
    return () => window.clearTimeout(timer)
  }, [authReady, bootAnimationDone, crestLoaded])

  useEffect(() => {
    if (!supabase) return undefined
    let active = true
    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setToast(`Authentication state could not be checked: ${error.message}`)
          setAuthReady(true)
          return
        }
        setSession(data.session)
        setAuthReady(true)
      })
      .catch((error) => {
        if (active) {
          setToast(error instanceof Error ? `Authentication state could not be checked: ${error.message}` : 'Authentication state could not be checked.')
          setAuthReady(true)
        }
      })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession)
      setAuthReady(true)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (location.pathname !== '/' || !authReady) return
    const isActiveDriver = Boolean(portalDriver)
      || Boolean(session?.user && session.user.app_metadata?.role !== 'operations_admin')
    if (!isActiveDriver) return
    window.history.replaceState({}, '', DRIVER_PORTAL_PATH)
    navigate(DRIVER_PORTAL_PATH, { replace: true })
  }, [authReady, location.pathname, navigate, portalDriver, session])

  useEffect(() => {
    const userAgent = navigator.userAgent
    const isIosDevice = /iPad|iPhone|iPod/i.test(userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const isSafari = /Safari/i.test(userAgent) && !/(CriOS|FxiOS|EdgiOS|OPiOS)/i.test(userAgent)
    setIsIosSafari(isIosDevice && isSafari)
    setIsInstalled(
      window.matchMedia('(display-mode: standalone)').matches
      || navigator.standalone === true
    )

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault()
      setInstallPrompt(event)
    }
    const handleAppInstalled = () => {
      setInstallPrompt(null)
      setIsInstalled(true)
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)
    const handleToast = (event) => {
      setToast(String(event.detail || ''))
      window.clearTimeout(window.__ibisToastTimer)
      window.__ibisToastTimer = window.setTimeout(() => setToast(''), 2600)
    }
    window.addEventListener('ibis-toast', handleToast)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
      window.removeEventListener('appinstalled', handleAppInstalled)
      window.removeEventListener('ibis-toast', handleToast)
    }
  }, [])

  async function installApp() {
    if (isIosSafari || !installPrompt) {
      showFloatingToast('Tap Browser Menu -> Install App / Add to Home Screen')
      return
    }
    try {
      await installPrompt.prompt()
      const { outcome } = await installPrompt.userChoice
      if (outcome === 'accepted') setIsInstalled(true)
      setInstallPrompt(null)
    } catch (installError) {
      console.error('The app install prompt could not be opened.', installError)
      window.dispatchEvent(new CustomEvent('ibis-toast', { detail: 'The app install prompt could not be opened.' }))
      setInstallPrompt(null)
    }
  }

  async function signOutEverywhere() {
    if (supabase) {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    } else if (session?.user) throw new Error(supabaseSetupMessage)
    setSession(null)
    setPortalDriver(null)
    window.dispatchEvent(new Event('ibis-global-signout'))
    navigate('/')
  }

  return <AppShellContext.Provider value={{
    session,
    portalDriver,
    isInstalled,
    setPortalDriver,
    installAvailable: !isInstalled && (Boolean(installPrompt) || isIosSafari),
    installPromptAvailable: !isInstalled && Boolean(installPrompt),
    installApp,
    signOutEverywhere
  }}>
    <React.Suspense fallback={<main aria-busy="true" className="flex min-h-screen items-center justify-center bg-[#060911] px-4 text-center text-slate-100"><div className="flex flex-col items-center gap-4"><img className="h-20 w-20 object-contain drop-shadow-[0_0_32px_rgba(245,158,11,0.35)]" src="/ibis-emblem-5d.png" alt="" /><span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200">Loading Ibis Mobility &amp; Fleet Services</span><span aria-hidden="true" className="h-1 w-40 overflow-hidden rounded-full bg-slate-800"><span className="block h-full w-1/2 animate-pulse rounded-full bg-amber-400" /></span></div></main>}><Routes>
      <Route path="/" element={<WelcomeLanding />} />
      <Route path="/apply" element={<ApplyPage />} />
      <Route path="/list-vehicle" element={<ListVehiclePage />} />
      <Route path="/driver-portal" element={<DriverPortalPage />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="/dealer-view" element={<DealerPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></React.Suspense>
    {toast && <div role="status" aria-live="polite" aria-atomic="true" className="fixed bottom-24 left-1/2 z-[90] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-amber-400/40 bg-[#080E1E]/95 px-4 py-3 text-center text-sm font-bold text-amber-100 shadow-2xl backdrop-blur-xl sm:bottom-4">{toast}</div>}
    {!bootSplashHidden && <BootSplash
      crestLoaded={crestLoaded}
      onCrestLoad={() => setCrestLoaded(true)}
      isFadingOut={bootSplashFadingOut}
    />}
  </AppShellContext.Provider>
}

export default App
