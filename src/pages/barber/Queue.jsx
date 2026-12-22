import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { setAvailability } from '../../lib/api'
import { useAppointments } from '../../hooks/useAppointments'
import { useStaffController } from '../../hooks/useStaffController'
import { useSession } from '../../store/session'
import { toast } from '../../store/ui'
import { todayStr } from '../../lib/time'
import AppointmentCard from '../../components/AppointmentCard'
import { ConfirmDialog } from '../../components/BottomSheet'
import { Card, EmptyState, Field, QueryGate, Switch } from '../../components/ui'

function AvailabilityToggle() {
  const user = useSession((s) => s.user)
  const setUser = useSession((s) => s.setUser)
  const [pausing, setPausing] = useState(false)
  const m = useMutation({ mutationFn: setAvailability })

  const apply = async (value) => {
    await m.mutateAsync(value)
    setUser({ ...user, is_available: value })
    setPausing(false)
    toast(value ? 'Volviste a recibir turnos' : 'Turnos pausados')
  }

  return (
    <Card tight>
      <div className="switch-row">
        <strong>Recibir turnos</strong>
        <Switch label="Recibir turnos" checked={!!user.is_available} onText="Activado" offText="Pausado" disabled={m.isPending}
          onChange={(v) => (v ? apply(true).catch(() => toast('No se pudo cambiar', 'Intentá de nuevo.')) : setPausing(true))} />
      </div>
      <ConfirmDialog open={pausing} onClose={() => setPausing(false)} title="¿Pausar los turnos?" tone="danger"
        body="No vas a recibir solicitudes nuevas. Los turnos ya tomados se mantienen."
        confirmLabel="Pausar" backLabel="Seguir recibiendo" onConfirm={() => apply(false)} />
    </Card>
  )
}

export default function Queue() {
  const [date, setDate] = useState(todayStr())
  const params = { scope: 'active', date }
  const query = useAppointments(params)
  const staff = useStaffController(params, 'employed')

  const list = query.data ? [...query.data.data].sort((a, b) => a.starts_at.localeCompare(b.starts_at)) : []
  const inProgress = new Set(list.filter((a) => a.status === 'in_progress').map((a) => a.barber.id))

  return (
    <div className="stack">
      <AvailabilityToggle />
      <Field label="Día">
        <input className="input" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </Field>
      <QueryGate query={query} errorText="No pudimos cargar la cola.">
        {list.length === 0 ? <EmptyState icon="queue" title="No hay turnos para este día" /> : list.map((a) => (
          <AppointmentCard key={a.id} appt={a} {...staff.cardProps} barberBusy={a.status === 'confirmed' && inProgress.has(a.barber.id)} />
        ))}
      </QueryGate>
      {staff.dialog}
    </div>
  )
}
