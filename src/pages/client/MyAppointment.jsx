import { useState } from 'react'
import { useAppointments, useClientCancel } from '../../hooks/useAppointments'
import { useCountdown } from '../../hooks/useCountdown'
import AppointmentDialog from '../../components/AppointmentDialog'
import { Button, Card, EmptyState, QueryGate, StatusBadge } from '../../components/ui'
import { fmtDayRelative, fmtMinutes, fmtTime } from '../../lib/time'

const PARAMS = { scope: 'active' }

function Hero({ appt, fetchedAt, onCancel }) {
  const left = useCountdown(appt.minutes_until_start, fetchedAt)
  const inProgress = appt.status === 'in_progress'
  const canCancel = appt.status === 'pending' || appt.status === 'confirmed'
  const ahead = appt.people_ahead

  return (
    <>
      <section className="hero" aria-live="polite" aria-label="Tu turno">
        <div className="row-between">
          <StatusBadge status={appt.status} />
          <span>{fmtDayRelative(appt.starts_at)}</span>
        </div>
        <div className="stripes" aria-hidden="true" />
        {inProgress
          ? <p className="hero-big" style={{ fontSize: 44 }}>Es tu turno</p>
          : left != null && <div><small>Faltan</small><p className="hero-big">{left} min</p></div>}
        {!inProgress && ahead != null && (
          <p className="hero-ahead">
            {ahead === 0 ? 'No hay nadie antes que tú' : ahead === 1 ? 'Hay 1 persona antes que tú' : `Hay ${ahead} personas antes que tú`}
          </p>
        )}
        {appt.status === 'pending' && <p style={{ fontSize: 14 }}>Esperando que el barbero confirme tu turno.</p>}
        {appt.shop?.name && (
          <p><small>Sucursal</small><br /><strong>{appt.shop.name}</strong>{appt.shop.address && <small> · {appt.shop.address}</small>}</p>
        )}
        <div className="hero-grid">
          <p><small>Hora</small><br /><strong>{fmtTime(appt.starts_at)}</strong></p>
          <p><small>Duración</small><br /><strong>{fmtMinutes(appt.duration_minutes)}</strong></p>
          <p><small>Barbero</small><br /><strong>{appt.barber?.name}</strong></p>
        </div>
      </section>
      {appt.notes && <Card><h3>Tu nota</h3><p className="muted">{appt.notes}</p></Card>}
      {canCancel && <Button variant="dangerSecondary" onClick={() => onCancel(appt)}>Cancelar turno</Button>}
    </>
  )
}

export default function MyAppointment() {
  const query = useAppointments(PARAMS)
  const cancel = useClientCancel()
  const [target, setTarget] = useState(null)
  const list = query.data ? [...query.data.data].sort((a, b) => a.starts_at.localeCompare(b.starts_at)) : []

  return (
    <div className="stack">
      <QueryGate query={query} errorText="No pudimos cargar tu turno.">
        {list.length === 0 ? (
          <EmptyState title="No tenés turnos activos" action={<Button to="/cliente/reservar">Reservar turno</Button>} />
        ) : (
          list.map((a) => <Hero key={a.id} appt={a} fetchedAt={query.dataUpdatedAt} onCancel={(appt) => setTarget({ appt, key: 'cancel' })} />)
        )}
      </QueryGate>
      <AppointmentDialog target={target} role="client" onClientCancel={(a) => cancel.mutateAsync(a)} onClose={() => setTarget(null)} />
    </div>
  )
}
