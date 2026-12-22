import { Button, Card, StatusBadge } from './ui'
import { actionsFor, isManagerRole } from '../lib/status'
import { fmtDayCompact, fmtTime, fmtMinutes } from '../lib/time'

/** Tarjeta de turno con las acciones que corresponden al rol y al estado. */
export default function AppointmentCard({ appt, role, barberBusy = false, busy = false, onAction, onExtend, onShrink, showDay = false, showShop = false }) {
  const a = actionsFor(appt, role, { barberBusy })
  const time = fmtTime(appt.starts_at)
  const person = role === 'client' ? appt.barber?.name : appt.client?.name
  const hint = a.buttons.find((b) => b.hint)?.hint

  return (
    <Card as="article" tight aria-label={`Turno de las ${time}`}>
      <div className="row-between">
        <h2 className={`time-pill tone-${appt.status}`}>{isManagerRole(role) ? `${time} · ${appt.barber?.name ?? ''}` : time}</h2>
        <StatusBadge status={appt.status} />
      </div>
      <div>
        <strong>{person}</strong>
        <p className="muted">
          {showDay && `${fmtDayCompact(appt.starts_at)} · `}{fmtMinutes(appt.duration_minutes)}
          {showShop && appt.shop?.name && ` · ${appt.shop.name}`}
        </p>
        {appt.notes && <p className="muted notes">“{appt.notes}”</p>}
      </div>

      {a.adjust && (
        <div className="stepper-sm" role="group" aria-label="Ajustar duración estimada">
          <Button variant="secondary" disabled={busy || !a.canShrink} onClick={() => onShrink?.(appt)}>−10 min</Button>
          <strong aria-live="polite">{appt.duration_minutes} min</strong>
          <Button variant="secondary" disabled={busy || !a.canExtend} onClick={() => onExtend?.(appt)}>+10 min</Button>
        </div>
      )}

      {a.buttons.length > 0 && (
        <div className="actions">
          {a.buttons.map((b) => (
            <Button key={b.key} variant={b.variant} className={b.full ? 'btn-full' : ''} disabled={busy || b.disabled} onClick={() => onAction?.(appt, b.key)}>
              {b.label}
            </Button>
          ))}
        </div>
      )}
      {hint && <p className="muted" style={{ fontSize: 13 }}>{hint}</p>}
    </Card>
  )
}
