import { Check, ShieldCheck, Trash2 } from 'lucide-react'
import { deleteButtonClass } from '../lib/constants.js'

export function BulkActionBar({ itemCount, itemLabel, selectedCount, allSelected, onToggleAll, onClear, onVerify, onPlace, canPlace = true, onDelete, busy }) {
  if (!itemCount) return null
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-[#080E1E] px-3.5 py-2.5">
      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-200">
        <input
          className="accent-amber-500 h-4 w-4 rounded cursor-pointer"
          type="checkbox"
          aria-label={`Select all visible ${itemLabel}`}
          checked={allSelected}
          onChange={onToggleAll}
          disabled={busy}
        />
        Select All ({itemCount})
      </label>
      {selectedCount > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="text-sm font-semibold text-slate-300 hover:text-white hover:underline disabled:opacity-50" onClick={onClear} disabled={busy}>Clear</button>
          {onVerify && <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50" onClick={onVerify} disabled={busy}><ShieldCheck size={15} aria-hidden="true" />Verify Selected</button>}
          {onPlace && <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50" onClick={onPlace} disabled={busy || !canPlace}><Check size={15} aria-hidden="true" />Mark Placed</button>}
          <button type="button" className={deleteButtonClass} onClick={onDelete} disabled={busy}>
            <Trash2 size={15} aria-hidden="true" />Delete Selected ({selectedCount})
          </button>
        </div>
      )}
    </div>
  )
}
