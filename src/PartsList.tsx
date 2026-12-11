// Bill of materials: the table (used in the setup panel) and the printable parts-list dialog.
import { useEffect, useRef } from 'react'
import { bomToCsv, BOM_DISCLAIMER, type BomLine } from './engine/bom'

export function BomTable({ bom }: { bom: BomLine[] }) {
  return (
    <table className="bom">
      <thead>
        <tr>
          <th>Category</th>
          <th>Item</th>
          <th>Qty</th>
          <th>Purpose</th>
        </tr>
      </thead>
      <tbody>
        {bom.map((l) => (
          <tr key={l.item}>
            <td>{l.category}</td>
            <td>
              {l.item}
              {l.basis !== 'catalog' && <span className={`badge ${l.basis === 'estimate' ? 'estimated' : 'note'}`}>{l.basis}</span>}
            </td>
            <td>{l.qty || '—'}</td>
            <td>{l.purpose}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Save the BOM as a CSV file. */
export function downloadBomCsv(bom: BomLine[], title: string, fileName: string) {
  const blob = new Blob([bomToCsv(bom, title)], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = fileName
  a.click()
  URL.revokeObjectURL(a.href)
}

interface DialogProps {
  open: boolean
  onClose: () => void
  bom: BomLine[]
  title: string
  subtitle: string
  fileName: string
}

/** Parts list in a modal on the same page; Print prints just this list. */
export function PartsListDialog({ open, onClose, bom, title, subtitle, fileName }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog ref={ref} className="parts-dialog" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="parts-sheet">
        <header className="parts-head">
          <div>
            <span className="brand-name">AVRoomie · Parts list</span>
            <h2>{title}</h2>
            <p>{subtitle}</p>
          </div>
          <div className="parts-actions">
            <button className="csv" onClick={() => window.print()}>
              Print
            </button>
            <button className="csv" onClick={() => downloadBomCsv(bom, `AVRoomie: ${title}, ${subtitle}`, fileName)}>
              CSV
            </button>
            <button className="parts-close" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
        </header>
        <BomTable bom={bom} />
        <p className="note">
          {BOM_DISCLAIMER} Printed {new Date().toLocaleDateString()}.
        </p>
      </div>
    </dialog>
  )
}
