import { useEffect, useRef, useState } from 'react'
import SignatureCanvas from 'react-signature-canvas'
import { Download, UserRound, X } from 'lucide-react'
import { Field, Notice } from './CommonUI.jsx'
import { buttonClass, inputClass, money, secondaryButtonClass } from '../lib/constants.js'

export function DealerPortrait({ driver }) {
  const [failed, setFailed] = useState(false)
  const photoUrl = driver.profile_photo_url || driver.avatar_url || ''
  return <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400/70 bg-slate-900 text-amber-200 shadow-[0_0_16px_rgba(251,191,36,0.12)]">
    {photoUrl && !failed
      ? <img className="h-full w-full object-cover" src={photoUrl} alt={`${driver.display_name} portrait`} onError={() => setFailed(true)} />
      : <UserRound size={25} aria-hidden="true" />}
  </div>
}

export function Info({ label, value }) {
  return <div><dt className="text-xs font-medium text-slate-400">{label}</dt><dd className="mt-1 font-semibold text-slate-100">{value || '—'}</dd></div>
}

export function AgreementModal({ driver, onClose }) {
  const signature = useRef(null)
  const card = useRef(null)
  const [details, setDetails] = useState({
    lot: '',
    vehicle: driver.assigned_vehicle || '',
    payout: '',
    duration: String(driver.contract_duration_months || '24')
  })
  const [receiptMetadata, setReceiptMetadata] = useState({ reference: '', issuedAt: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (key) => (event) => setDetails((current) => ({ ...current, [key]: event.target.value }))

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [busy, onClose])

  async function downloadAgreement() {
    setError('')
    if (!details.lot || !details.vehicle || !details.payout || !details.duration) { setError('Complete all vehicle and agreement details before downloading.'); return }
    if (!signature.current || signature.current.isEmpty()) { setError('Please sign the agreement before downloading.'); return }
    if (!card.current) { setError('The agreement could not be prepared. Please try again.'); return }
    setBusy(true)
    try {
      const timestamp = new Date().toISOString()
      const reference = `IMFS-PL-${timestamp.replace(/\D/g, '').slice(0, 14)}-${String(driver.id).replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase()}`
      setReceiptMetadata({
        reference,
        issuedAt: `${timestamp.slice(0, 10)} ${timestamp.slice(11, 19)} GMT`
      })
      await new Promise((resolve) => window.requestAnimationFrame(resolve))
      const { default: html2canvas } = await import('html2canvas')
      const canvas = await html2canvas(card.current, { backgroundColor: '#ffffff', scale: 2, useCORS: true })
      const link = document.createElement('a')
      link.download = `${reference}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    } catch (captureError) {
      setError(captureError instanceof Error ? captureError.message : 'The signed copy could not be downloaded.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="fixed inset-0 z-40 overflow-y-auto bg-navy/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="agreement-title">
    <div className="mx-auto my-2 max-w-2xl rounded-2xl border border-slate-700/80 bg-[#0B1120] text-slate-100 shadow-2xl sm:my-8">
      <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-2xl border-b border-slate-700 bg-[#0B1120] px-5 py-4"><div><h2 id="agreement-title" className="font-bold text-navy">Placement Agreement</h2><p className="text-sm text-slate-500">{driver.display_name}</p></div><button className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close agreement" onClick={onClose}><X /></button></div>
      <div className="space-y-5 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Dealer/Lot Name"><input className={inputClass} value={details.lot} onChange={update('lot')} /></Field>
          <Field label="Assigned Vehicle & Plate/Chassis"><input className={inputClass} value={details.vehicle} onChange={update('vehicle')} /></Field>
          <Field label="Agreed Dealer Net Weekly Payout (GHS)"><input className={inputClass} type="number" min="0" step="0.01" value={details.payout} onChange={update('payout')} /></Field>
          <Field label="Contract Duration (Months)"><input className={inputClass} type="number" min="1" value={details.duration} onChange={update('duration')} /></Field>
        </div>
        <div ref={card} id="placement-receipt" className="space-y-5 rounded-xl border border-amber-300 bg-white p-5 text-slate-900 shadow-lg">
          <header className="border-b-2 border-amber-400 pb-4">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">Ibis Mobility & Fleet Services · Placement Receipt</p>
            <h3 className="mt-1 text-xl font-bold text-navy">Driver Placement &amp; Handover</h3>
            <p className="mt-2 break-all text-xs font-semibold text-slate-600">Reference: {receiptMetadata.reference || 'Generated on download'}</p>
            <p className="mt-1 text-xs text-slate-600">Issued: {receiptMetadata.issuedAt || 'Generated on download'}</p>
          </header>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
            <Info label="Driver Name" value={driver.display_name} />
            <Info label="Masked Ghana Card" value={driver.masked_ghana_card} />
            <Info label="Assigned Vehicle" value={details.vehicle} />
            <Info label="All-In Rate (Weekly)" value={driver.weekly_rate == null ? 'Not set' : `GHS ${money(driver.weekly_rate)} / Week`} />
            <Info label="All-In Rate (Monthly)" value={driver.monthly_rate == null ? 'Not set' : `GHS ${money(driver.monthly_rate)} / Month`} />
            <Info label="Initial Deposit" value={driver.initial_deposit == null ? 'Not set' : `GHS ${money(driver.initial_deposit)}`} />
            <Info label="Dealer / Lot" value={details.lot} />
            <Info label="Dealer Net Weekly Payout" value={details.payout ? `GHS ${money(details.payout)} / Week` : '—'} />
            <Info label="Contract Duration" value={`${details.duration} Months`} />
          </dl>
          <div className="rounded-xl bg-slate-50 p-4"><h4 className="font-bold text-slateink">Agreement Summary</h4><ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700"><li>Non-Circumvention and {details.duration}-month Anti-Bypass protection apply to this placement.</li><li>Ibis Mobility & Fleet Services guarantees the agreed Dealer Net Payout of GHS {details.payout || '—'} weekly.</li><li>Bi-weekly physical vehicle inspection and GPS monitoring are part of fleet management.</li><li>The driver onboarding deposit covers Comprehensive Insurance and GPS and is paid only at the dealership after vehicle inspection.</li></ul></div>
          <div><h4 className="font-semibold text-slateink">Dealer Signature</h4><div className="signature-canvas mt-2 h-36 overflow-hidden rounded-lg border border-slate-300 bg-white"><SignatureCanvas ref={signature} penColor="#0F172A" canvasProps={{ 'aria-label': 'Dealer signature pad' }} /></div><p className="mt-1 text-xs text-slate-500">Signed electronically at the time of download.</p></div>
        </div>
        <div className="flex justify-end"><button type="button" className={secondaryButtonClass} onClick={() => signature.current?.clear()}>Clear Signature</button></div>
        {error && <Notice error>{error}</Notice>}
        <div className="flex flex-wrap justify-end gap-2"><button className={secondaryButtonClass} onClick={onClose}>Cancel</button><button className={buttonClass} onClick={downloadAgreement} disabled={busy}><Download size={17} />{busy ? 'Preparing…' : 'Confirm & Download Signed Copy'}</button></div>
      </div>
    </div>
  </div>
}
