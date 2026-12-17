// Bill of materials: the table (used in the setup panel) and the printable parts-list dialog.
import { useEffect, useRef } from 'react'
import { bomToCsv, BOM_DISCLAIMER, BOM_SECTIONS, type BomLine, type BomSection } from './engine/bom'

export function BomTable({ bom }: { bom: BomLine[] }) {
  return (
    <div className="table-scroll">
      <table className="bom">
        <thead>
          <tr>
            <th>Item</th>
            <th>Qty</th>
            <th>Ref</th>
            <th>Supplied by</th>
            <th>Purpose / detail</th>
          </tr>
        </thead>
        {BOM_SECTIONS.map((section) => {
          const rows = bom.filter((l) => l.section === section)
          if (!rows.length) return null
          return (
            <tbody key={section}>
              <tr className="bom-section">
                <th colSpan={5}>{SECTION_LABEL[section]}</th>
              </tr>
              {rows.map((l) => (
                <tr key={l.item + (l.refs ?? '') + l.category}>
                  <td>
                    <small className="bom-cat">{l.category}</small>
                    {l.item}
                    {l.partNumber && <small className="bom-pn">P/N {l.partNumber}</small>}
                    {l.basis !== 'catalog' && <span className={`badge ${l.basis === 'estimate' ? 'estimated' : 'note'}`}>{l.basis}</span>}
                  </td>
                  <td>{l.qty || '—'}</td>
                  <td className="bom-ref">
                    {l.refs
                      ? l.refs.split(', ').map((ref, i) => (
                          <span key={ref}>
                            {i > 0 && ', '}
                            <span className="nowrap">{ref}</span>
                          </span>
                        ))
                      : '—'}
                  </td>
                  <td>{l.suppliedBy}</td>
                  <td>{l.purpose}</td>
                </tr>
              ))}
            </tbody>
          )
        })}
      </table>
    </div>
  )
}

const SECTION_LABEL: Record<BomSection, string> = {
  'AV equipment': 'AV equipment (furnished by the AV contractor)',
  Cabling: 'Cables to buy (refs match the cable schedule, AV-301)',
  'Included with equipment': 'Included with the equipment (no purchase; check on delivery)',
  'By others': 'Infrastructure by others (electrical, IT, construction, furniture; AV-302)',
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
