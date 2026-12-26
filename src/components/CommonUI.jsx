import { useState } from 'react'
import { CarFront, Check, X } from 'lucide-react'
import { money } from '../lib/constants.js'

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#4285F4" d="M21.35 12.21c0-.71-.06-1.24-.19-1.78H12v3.41h5.37a4.6 4.6 0 0 1-1.98 3.02v2.44h3.2c1.88-1.73 2.76-4.28 2.76-7.09z" />
      <path fill="#34A853" d="M12 21.75c2.67 0 4.9-.88 6.53-2.45l-3.2-2.44c-.88.59-2.02.96-3.33.96-2.57 0-4.75-1.73-5.53-4.09H3.18v2.52A9.74 9.74 0 0 0 12 21.75z" />
      <path fill="#FBBC05" d="M6.47 13.73A5.86 5.86 0 0 1 6.16 12c0-.6.1-1.18.31-1.73V7.75H3.18A9.73 9.73 0 0 0 2.25 12c0 1.55.37 3.02 1.02 4.25l3.2-2.52z" />
      <path fill="#EA4335" d="M12 6.18c1.45 0 2.76.5 3.79 1.48l2.85-2.85A9.7 9.7 0 0 0 12 2.25 9.74 9.74 0 0 0 3.18 7.75l3.29 2.52C7.25 7.91 9.43 6.18 12 6.18z" />
    </svg>
  )
}

export function Notice({ children, error = false }) {
  return <div role={error ? 'alert' : 'status'} className={`rounded-xl border p-4 text-sm ${error ? 'border-red-200 bg-red-50 text-red-800' : 'border-amber-200 bg-amber-50 text-amber-950'}`}>{children}</div>
}

export function VehicleThumbnail({ photoUrl, alt, className = '' }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className={`flex items-center justify-center overflow-hidden rounded-xl border border-amber-500/25 bg-slate-900 ${className}`}>
      {photoUrl && !failed
        ? <img className="h-full w-full object-cover" src={photoUrl} alt={alt} onError={() => setFailed(true)} />
        : <CarFront className="text-amber-400" size={40} aria-hidden="true" />}
    </div>
  )
}

export function VehicleSpecStrip({ deposit, weeklyRate, monthlyRate, term, condition, weeklyLabel = 'Weekly Rate' }) {
  const hasValue = (value) => value !== null && value !== undefined && value !== ''
  const metrics = [
    { label: 'Deposit', value: hasValue(deposit) ? `GHS ${money(deposit)}` : '—' },
    {
      label: weeklyLabel,
      value: hasValue(weeklyRate) ? `GHS ${money(weeklyRate)}` : '—',
      detail: hasValue(monthlyRate) ? `GHS ${money(monthlyRate)}/mo` : ''
    },
    { label: 'Term', value: hasValue(term) ? `${term} Months` : '—' },
    { label: 'Condition', value: hasValue(condition) ? condition : '—' }
  ]

  return (
    <dl aria-label="Vehicle specifications" className="mt-4 grid w-full grid-cols-4 gap-1">
      {metrics.map(({ label, value, detail }) => (
        <div key={label} className="min-w-0 overflow-hidden rounded-lg border border-amber-400/20 bg-black/20 px-1 py-2 text-center">
          <dt className="truncate text-[8px] font-bold uppercase tracking-wide text-amber-200">{label}</dt>
          <dd className="mt-1 truncate text-[9px] font-black tabular-nums text-white" title={value}>{value}</dd>
          {detail && <dd className="truncate text-[8px] font-semibold tabular-nums text-amber-200" title={detail}>{detail}</dd>}
        </div>
      ))}
    </dl>
  )
}

export function VehicleTrustBullets() {
  return (
    <ul className="mt-4 grid w-full gap-1.5 text-[9px] font-semibold leading-tight text-amber-100 sm:text-[11px]">
      {['GPS Perimeter Shield', 'Scheduled Maintenance', 'Rent-to-Own Ownership'].map((feature) => (
        <li key={feature} className="flex items-center gap-1.5 whitespace-nowrap">
          <Check size={12} className="shrink-0 text-amber-300" aria-hidden="true" />
          <span>{feature}</span>
        </li>
      ))}
    </ul>
  )
}

export function Field({ label, children, icon: Icon, labelClassName = 'text-slateink' }) {
  return <label className={`block text-sm font-semibold ${labelClassName}`}><span className="flex items-center gap-2">{Icon && <Icon aria-hidden="true" size={16} className="text-amberfleet" />}{label}</span><div className="mt-1.5">{children}</div></label>
}

export function GateQuestion({ label, value, onChange }) {
  return <fieldset className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"><legend className="px-1 text-sm font-semibold leading-relaxed text-slateink">{label}</legend><div className="mt-3 grid grid-cols-2 gap-3">{['Yes', 'No'].map((answer) => {
    const selected = value === answer
    const Icon = answer === 'Yes' ? Check : X
    return <label key={answer} className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-all focus-within:ring-4 focus-within:ring-amber-500/25 ${selected ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-lg shadow-amber-500/10' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'}`}>
      <input className="sr-only" type="radio" name={label} value={answer} checked={selected} onChange={() => onChange(answer)} />
      <Icon size={17} className={selected ? 'text-amber-700' : 'text-slate-400'} aria-hidden="true" />{answer}
    </label>
  })}</div></fieldset>
}
