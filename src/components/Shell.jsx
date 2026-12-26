import { useContext, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Download } from 'lucide-react'
import { AppShellContext } from './AppShellContext.jsx'
import { IBIS_WHATSAPP_NUMBER } from '../lib/constants.js'
import { showFloatingToast } from '../lib/helpers.js'

export function Shell({ title, children, back }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { session, portalDriver, installPromptAvailable, installApp, signOutEverywhere } = useContext(AppShellContext)
  const logoTaps = useRef({ count: 0, lastAt: 0 })
  const [showInstallHelp, setShowInstallHelp] = useState(false)

  useEffect(() => {
    document.title = `${title} | Ibis Mobility & Fleet Services`
  }, [title])

  function handleSecretLogoTap() {
    const now = Date.now()
    const taps = logoTaps.current
    if (!taps.lastAt || now - taps.lastAt > 4000) {
      logoTaps.current = { count: 1, lastAt: now }
      return
    }
    taps.count += 1
    taps.lastAt = now
    if (taps.count >= 9) {
      logoTaps.current = { count: 0, lastAt: 0 }
      navigate('/admin')
    }
  }

  async function handleSignOut() {
    try {
      await signOutEverywhere()
    } catch (signOutError) {
      showFloatingToast(signOutError instanceof Error ? `Sign out failed: ${signOutError.message}` : 'Sign out failed. Please try again.')
    }
  }

  function navLinkClass(path) {
    const active = location.pathname === path
    return `inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-lg px-0.5 py-1.5 text-[10px] font-semibold transition sm:px-2 sm:text-xs ${active ? 'bg-amber-400/10 text-amber-200' : 'text-slate-200 hover:bg-white/5 hover:text-amber-100'}`
  }

  return (
    <div className="app-shell">
      <header className="app-header relative overflow-hidden text-white shadow-lg">
        <div className="h-1 bg-gradient-to-r from-amber-700 via-goldfleet to-amber-200" />
        <div className="relative z-10 mx-auto flex max-w-6xl flex-col gap-2 px-3 py-2.5 sm:px-6 sm:py-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <div className="flex min-w-0 shrink-0 items-center">
            {back}
            <button type="button" onClick={handleSecretLogoTap} className="flex min-w-0 shrink-0 items-center gap-2 focus-visible:drop-shadow-[0_0_8px_rgba(245,158,11,0.65)]" aria-label="Ibis Mobility & Fleet Services">
              <img className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_16px_32px_rgba(245,158,11,0.22)]" src="/ibis-emblem-5d.png" alt="" />
              <span className="flex min-w-0 flex-col text-left leading-tight">
                <span className="whitespace-nowrap text-sm font-bold tracking-wide text-white sm:text-base">IBIS MOBILITY &amp; FLEET SERVICES</span>
                <span className="whitespace-nowrap text-[10px] uppercase tracking-[0.22em] text-amber-400/80">WORK-AND-PAY | ACCRA</span>
              </span>
            </button>
          </div>
          {title !== 'Executive Ownership' && title !== 'Driver Portal' && (
            <div className="hidden min-w-0 items-center gap-3 rounded-full border border-white/15 bg-white/5 px-4 py-2 lg:flex">
              <span className="h-2 w-2 rounded-full bg-goldfleet shadow-[0_0_10px_#F59E0B]" />
              <h1 className="text-sm font-semibold tracking-wide text-slate-100">{title}</h1>
            </div>
          )}
          <nav className="flex min-w-0 items-center justify-between gap-1 lg:justify-end lg:gap-1.5" aria-label="Main navigation">
            <Link className={navLinkClass('/')} to="/">Home</Link>
            <Link className={navLinkClass('/apply')} to="/apply">Apply to Drive</Link>
            <Link className={navLinkClass('/list-vehicle')} to="/list-vehicle">List Asset</Link>
            <Link className={navLinkClass('/driver-portal')} to="/driver-portal">Driver Portal</Link>
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (installPromptAvailable) {
                    setShowInstallHelp(false)
                    installApp()
                  } else {
                    setShowInstallHelp((open) => !open)
                  }
                }}
                aria-expanded={showInstallHelp}
                aria-controls={showInstallHelp ? 'install-help' : undefined}
                aria-label="Install App"
                className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-amber-500 px-3 py-1.5 text-[10px] font-semibold text-slate-950 transition hover:brightness-110 sm:gap-1.5 sm:px-4 sm:text-xs"
              >
                <Download className="hidden sm:block" size={13} aria-hidden="true" />
                Install App
              </button>
              {showInstallHelp && <span id="install-help" role="status" aria-live="polite" className="absolute right-0 top-full z-[80] mt-2 w-64 rounded-xl border border-amber-400/30 bg-[#080E1E]/95 px-3 py-2.5 text-left text-xs font-medium text-amber-100 shadow-xl backdrop-blur-xl">Tap Browser Menu -&gt; Install App / Add to Home Screen</span>}
            </div>
            {(session?.user || portalDriver || session?.user?.app_metadata?.role === 'operations_admin') && (
              <button type="button" onClick={handleSignOut} className={title === 'Driver Portal'
                ? 'inline-flex min-h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-amber-400/40 bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20'
                : 'ml-0.5 inline-flex min-h-8 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-amber-400/40 bg-amber-500/10 px-2 py-1.5 text-[10px] font-semibold text-amber-300 transition hover:bg-amber-500/20 sm:ml-1 sm:px-3 sm:text-xs'}>
                Sign Out
              </button>
            )}
          </nav>
        </div>
      </header>
      {children}
      <footer className="concierge-bar fixed inset-x-0 bottom-0 z-[70] border-t border-amber-400/20 bg-[#090d16]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          {title === 'Executive Ownership'
            ? <p className="w-full min-w-0 truncate whitespace-nowrap text-center text-[9px] font-semibold text-slate-200 sm:text-[10px]">Operations Desk: +233 59 286 7978 · Corridors: Weija-Mallam-Kasoa N1 | Abbosey Okai | Spintex | Tema · Platform: ibis-fleet.vercel.app</p>
            : <>
              <p className="min-w-0 truncate text-[10px] font-semibold text-slate-200 sm:text-xs">Weija Operations Desk • +233 59 286 7978</p>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <a className="inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-2 py-1.5 text-[9px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20 sm:px-3 sm:text-xs" href={`https://wa.me/${IBIS_WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer">WhatsApp Concierge</a>
                <a className="inline-flex min-h-8 items-center justify-center whitespace-nowrap rounded-lg border border-amber-400/40 bg-amber-500/10 px-2 py-1.5 text-[9px] font-semibold text-amber-200 transition hover:bg-amber-500/20 sm:px-3 sm:text-xs" href="tel:+233592867978">Call Desk</a>
              </div>
            </>}
        </div>
      </footer>
    </div>
  )
}
