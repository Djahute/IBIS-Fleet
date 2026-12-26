import { useState } from 'react'
import { CarFront, Check, CircleCheck, Clock3, Copy, Star, UserRound, X } from 'lucide-react'
import { ANY_AVAILABLE_VEHICLE, DRIVER_PORTAL_PATH, money, secondaryButtonClass } from '../lib/constants.js'
import { normalizeGhanaPhoneNumber } from '../lib/phoneUtils.js'
import { showFloatingToast, vehicleSummary } from '../lib/helpers.js'

export function PortalProgressStep({ number, title, state, detail, expanded = false, onClick, details = [] }) {
  const colors = {
    complete: 'border-emerald-400/50 bg-emerald-400/10 text-emerald-200',
    active: 'border-amber-400/60 bg-amber-400/10 text-amber-100',
    rejected: 'border-rose-400/50 bg-rose-400/10 text-rose-200',
    waiting: 'border-slate-700 bg-slate-900/60 text-slate-400'
  }
  const marker = state === 'complete' ? <Check size={16} /> : state === 'rejected' ? <X size={16} /> : number
  const contents = <>
    <span className="flex items-center gap-2"><span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-black/20 text-xs font-bold">{marker}</span><span className="text-sm font-bold">{title}</span></span>
    <span className="mt-2 block text-xs leading-relaxed opacity-90">{detail}</span>
  </>
  return <div className={`rounded-xl border p-4 ${colors[state]}`}>
    {onClick
      ? <button type="button" className="w-full rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300" onClick={onClick} aria-expanded={expanded} aria-controls={`progress-details-${number}`}>
        {contents}
        <span className="mt-3 block text-[11px] font-bold uppercase tracking-wide text-amber-200">{expanded ? 'Hide checklist' : 'View checklist'}</span>
      </button>
      : contents}
    {onClick && <ul id={`progress-details-${number}`} hidden={!expanded} className="mt-3 space-y-2 border-t border-white/10 pt-3 text-xs leading-relaxed text-white">
      {details.map((item) => <li key={item} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" aria-hidden="true" />{item}</li>)}
    </ul>}
  </div>
}

export function DriverPortalActions({ driver }) {
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const phone = driver.phone_number || ''
  const driverPortalUrl = new URL(DRIVER_PORTAL_PATH, window.location.origin).href
  const whatsappUrl = phone
    ? `https://wa.me/${normalizeGhanaPhoneNumber(phone)}?text=${encodeURIComponent(`Hello ${driver.full_name}, your Ibis Mobility & Fleet Services Driver Portal is ready. Sign in with phone number ${phone} and the private 4-digit PIN you set when applying. Open your portal: ${driverPortalUrl}. Regards, Ibis Mobility & Fleet Services.`)}`
    : ''
  async function copyPortalLink() {
    setError('')
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable in this browser.')
      await navigator.clipboard.writeText(driverPortalUrl)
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

export function DriverPortalPreviewModal({ driver, vehicles, onClose }) {
  const [avatarFailed, setAvatarFailed] = useState(false)
  const linkedVehicle = Array.isArray(vehicles)
    ? vehicles.find((vehicle) => String(vehicle?.id || '') === String(driver?.selected_vehicle_id || ''))
    : null
  const preferredVehicle = driver.preferred_vehicle || driver.preferred_car || (linkedVehicle ? vehicleSummary(linkedVehicle) : ANY_AVAILABLE_VEHICLE)
  const status = driver.vetting_status || 'Pending'
  const verified = ['Verified', 'Placed'].includes(status)
  const rejected = status === 'Rejected'
  const maskedCard = driver.ghana_card_number
    ? `GHA-•••••••••-${String(driver.ghana_card_number).slice(-1)}`
    : 'Ghana Card on file'
  const weeklyRate = linkedVehicle?.driver_all_in_weekly
  const monthlyRate = linkedVehicle?.driver_all_in_monthly
  const contractDuration = linkedVehicle?.contract_duration_months
  const initialDeposit = linkedVehicle?.initial_deposit

  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-navy/75 p-3 sm:p-5" role="dialog" aria-modal="true" aria-labelledby={`portal-preview-title-${driver.id}`}>
    <section className="my-auto max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#0B1120] text-slate-100 shadow-2xl">
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-700 bg-[#080E1E]/95 p-4 backdrop-blur sm:p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Admin Preview</p>
          <h2 id={`portal-preview-title-${driver.id}`} className="mt-1 text-lg font-bold text-white">Driver Portal · {driver.full_name}</h2>
        </div>
        <button type="button" className={secondaryButtonClass} onClick={onClose} aria-label="Close Driver Portal preview"><X size={18} /></button>
      </div>
      <div className="space-y-4 p-4 sm:p-6">
        <section className="overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-br from-slate-950 via-[#0F172A] to-slate-800 p-5 text-white shadow-xl shadow-slate-950/20 sm:p-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex shrink-0 justify-center sm:justify-start">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-[3px] border-amber-400 bg-slate-800 text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.2)]">
                {driver.profile_photo_url && !avatarFailed
                  ? <img className="h-full w-full object-cover" src={driver.profile_photo_url} alt={`${driver.full_name} profile`} onError={() => setAvatarFailed(true)} />
                  : <UserRound size={44} aria-hidden="true" />}
              </div>
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">Driver Profile</p>
              <h3 className="mt-1 break-words text-2xl font-bold">{driver.full_name}</h3>
              <p className="mt-1 text-sm text-slate-300">{driver.area_of_residence || 'Area not provided'} · {driver.phone_number || 'Phone not provided'}</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <span className="rounded-full border border-slate-600 bg-slate-900/70 px-3 py-1 text-xs font-semibold text-slate-200">Ghana Card: {maskedCard}</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200"><Star size={13} aria-hidden="true" />Bolt / Uber rating: {driver.app_rating ?? '—'}</span>
              </div>
              <div className="mt-4">
                {verified
                  ? <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/60 bg-emerald-400/15 px-4 py-2 text-xs font-black tracking-[0.08em] text-emerald-300 shadow-[0_0_18px_rgba(52,211,153,0.18)]"><CircleCheck size={17} />Ibis Mobility & Fleet Services VERIFIED DRIVER</span>
                  : <span className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold ${rejected ? 'border-rose-300/50 bg-rose-400/10 text-rose-200' : 'border-amber-300/50 bg-amber-400/10 text-amber-200'}`}><Clock3 size={16} />{rejected ? 'Application not approved' : 'Under Review'}</span>}
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-700/80 bg-[#0F172A]/95 p-5 text-white shadow-lg sm:p-6">
          <h3 className="text-lg font-bold">Your Progress</h3>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <PortalProgressStep number="01" title="Application Received" state="complete" detail="Your application is in our system." />
            <PortalProgressStep number="02" title="Ghana Card & Video Vetting" state={verified ? 'complete' : rejected ? 'rejected' : 'active'} detail={verified ? 'Identity and eligibility checks completed.' : rejected ? 'Review completed.' : 'Our team is reviewing your documents.'} />
            <PortalProgressStep number="03" title="Lot Assignment & Handover" state={status === 'Placed' ? 'complete' : status === 'Verified' ? 'active' : 'waiting'} detail={status === 'Placed' ? 'Your vehicle handover is recorded.' : status === 'Verified' ? 'You are verified and awaiting assignment.' : 'Available after successful vetting.'} />
          </div>
          {rejected && <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm leading-relaxed text-rose-100">Your application was not approved at this time. Contact the Ibis Mobility & Fleet Services desk if you need help or would like clarification.</div>}
        </section>

        <section className="rounded-2xl border border-amber-400/25 bg-white p-5 shadow-lg shadow-slate-900/5 sm:p-6">
          <div className="flex items-center gap-2 text-navy"><CarFront className="text-amber-700" aria-hidden="true" /><h3 className="text-lg font-bold">Selected Vehicle &amp; Terms</h3></div>
          <p className="mt-3 font-semibold text-slate-800">{preferredVehicle}</p>
          <div className="mt-2 flex flex-wrap gap-2"><span className="rounded-full border border-cyan-300 bg-cyan-50 px-2.5 py-1 text-xs font-bold text-cyan-900">{driver.vehicle_category || linkedVehicle?.vehicle_category || 'Compact Car'}</span><span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{driver.vehicle_condition || linkedVehicle?.condition || 'Slightly Used'}</span></div>
          {linkedVehicle ? (
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-4">
              <div><p className="text-xs text-slate-500">All-In Weekly</p><p className="mt-1 font-bold text-navy">GHS {money(weeklyRate)}</p></div>
              <div><p className="text-xs text-slate-500">All-In Monthly</p><p className="mt-1 font-bold text-navy">GHS {money(monthlyRate)}</p></div>
              <div><p className="text-xs text-slate-500">Contract</p><p className="mt-1 font-bold text-navy">{contractDuration || '—'} Months</p></div>
              {initialDeposit != null && <div><p className="text-xs text-slate-500">Initial Deposit</p><p className="mt-1 font-bold text-navy">GHS {money(initialDeposit)}</p></div>}
            </div>
          ) : <p className="mt-2 text-sm text-slate-500">If a vehicle was linked to the application, its current public rates will appear here.</p>}
        </section>
        <DriverPortalActions driver={driver} />
      </div>
    </section>
  </div>
}
