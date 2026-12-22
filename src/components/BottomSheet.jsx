import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Icon, ErrorLines } from './ui'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Hoja inferior accesible: role="dialog", foco atrapado, Escape cierra,
 * y el foco vuelve al elemento que la abrió.
 */
export function BottomSheet({ open, onClose, title, tone = 'primary', icon, locked = false, children }) {
  const ref = useRef(null)
  const titleId = useId()
  const closeRef = useRef(onClose)
  const lockedRef = useRef(locked)
  useEffect(() => { closeRef.current = onClose; lockedRef.current = locked })

  useEffect(() => {
    if (!open) return undefined
    const opener = document.activeElement
    const node = ref.current
    const items = () => [...node.querySelectorAll(FOCUSABLE)]
    ;(items().find((el) => el.matches('input, textarea, select')) ?? items()[0] ?? node).focus()

    const onKey = (e) => {
      if (e.key === 'Escape' && !lockedRef.current) { e.stopPropagation(); closeRef.current() }
      if (e.key !== 'Tab') return
      const f = items()
      if (!f.length) { e.preventDefault(); return }
      const first = f[0]; const last = f[f.length - 1]
      if (e.shiftKey && (document.activeElement === first || !node.contains(document.activeElement))) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      if (opener && document.contains(opener)) opener.focus()
    }
  }, [open])

  if (!open) return null
  return createPortal(
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget && !locked) onClose() }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="sheet">
        <span className="sheet-grip" aria-hidden="true" />
        <span className={`sheet-icon ${tone === 'danger' ? 'danger' : ''}`}>
          <Icon name={icon ?? (tone === 'danger' ? 'warn' : 'check')} size={28} />
        </span>
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}

/**
 * Confirmación con verbo claro y botón para volver.
 * `onConfirm` es async: mientras corre se deshabilita todo y se muestra el progreso;
 * si falla, el error se explica dentro de la hoja y queda abierta. Cerrar tras el éxito
 * es responsabilidad de quien llama.
 */
export function ConfirmDialog({ open, ...props }) {
  // Se monta solo mientras está abierto: cada apertura empieza sin error ni progreso.
  return open ? <ConfirmInner {...props} /> : null
}

function ConfirmInner({ onClose, title, body, confirmLabel, backLabel = 'Volver', tone = 'primary', icon, onConfirm, confirmDisabled = false, children }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const run = async () => {
    setBusy(true); setError(null)
    try { await onConfirm() } catch (e) { setError(e) } finally { setBusy(false) }
  }

  return (
    <BottomSheet open onClose={onClose} title={title} tone={tone} icon={icon} locked={busy}>
      {body && <p className="muted" style={{ fontSize: 15 }}>{body}</p>}
      {children}
      <ErrorLines error={error} />
      <Button variant={tone === 'danger' ? 'danger' : 'primary'} busy={busy} disabled={confirmDisabled} onClick={run}>{confirmLabel}</Button>
      {backLabel && <Button variant="secondary" disabled={busy} onClick={onClose}>{backLabel}</Button>}
    </BottomSheet>
  )
}

export function DurationStepper({ value, onChange, min = 10, max = 240 }) {
  return (
    <div className="stepper" role="group" aria-label="Duración">
      <Button variant="secondary" aria-label="Restar 10 minutos" disabled={value - 10 < min} onClick={() => onChange(value - 10)}>−</Button>
      <output aria-live="polite">{value} min</output>
      <Button variant="secondary" aria-label="Sumar 10 minutos" disabled={value + 10 > max} onClick={() => onChange(value + 10)}>+</Button>
    </div>
  )
}
