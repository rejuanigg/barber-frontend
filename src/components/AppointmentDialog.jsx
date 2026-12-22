import { useState } from 'react'
import { ConfirmDialog, DurationStepper } from './BottomSheet'
import { fmtDayRelative, fmtTime } from '../lib/time'
import { DEFAULT_DURATION } from '../lib/status'
import { toast } from '../store/ui'

/** Textos de cada diálogo; salen del turno elegido. */
function copyFor(key, appt, role) {
  const client = appt.client?.name
  const when = `${client} · ${fmtTime(appt.starts_at)}`
  switch (key) {
    case 'confirm': return { title: 'Confirmar turno', body: `${when}. ¿Cuánto va a tardar?`, ok: 'Confirmar turno', back: 'Volver', stepper: true }
    case 'reject': return { title: '¿Rechazar este turno?', body: `${when}. Quedará como Cancelado.`, ok: 'Sí, rechazar', back: 'Volver', tone: 'danger' }
    case 'no_show': return { title: '¿Marcar como “No se presentó”?', body: `${when}. El turno se cierra y no se puede deshacer.`, ok: 'Sí, no se presentó', back: 'Volver', tone: 'danger' }
    case 'finish': return { title: '¿Finalizar el corte?', body: `${when}. El horario queda libre.`, ok: 'Finalizar', back: 'Seguir cortando' }
    case 'duration': return { title: 'Ajustar duración', body: 'Si el turno pisa al siguiente, los que siguen se corren.', ok: 'Guardar duración', back: 'Volver', stepper: true }
    case 'cancel':
      if (role === 'client') return { title: '¿Cancelar tu turno?', body: `${fmtDayRelative(appt.starts_at)}, ${fmtTime(appt.starts_at)} con ${appt.barber?.name}. Vas a perder tu lugar en la fila y no se puede deshacer.`, ok: 'Sí, cancelar turno', back: 'Conservar turno', tone: 'danger' }
      return { title: '¿Cancelar el turno del cliente?', body: `${when}. Esta acción no se puede deshacer.`, ok: 'Sí, cancelar turno', back: 'Volver', tone: 'danger' }
    default: return null
  }
}

const DONE = {
  confirm: 'Turno confirmado', reject: 'Turno rechazado', no_show: 'Marcado como “No se presentó”',
  finish: 'Turno completado', cancel: 'Turno cancelado', duration: 'Duración actualizada',
}

/**
 * Diálogo de una acción sobre un turno. `target` = { appt, key } o null.
 * `actions` viene de useStaffActions (barbero/owner); `onClientCancel` para el cliente.
 */
export default function AppointmentDialog({ target, ...props }) {
  if (!target) return null
  return <Inner key={`${target.appt.id}:${target.key}`} target={target} {...props} />
}

function Inner({ target, role, actions, onClientCancel, onClose }) {
  const { appt, key } = target
  const [duration, setDuration] = useState(key === 'duration' ? appt.duration_minutes : DEFAULT_DURATION)
  const copy = copyFor(key, appt, role)

  const confirm = async () => {
    if (role === 'client') await onClientCancel(appt)
    else if (key === 'duration') { if (duration !== appt.duration_minutes) await actions.setTo(appt, duration) }
    else await actions.run(appt, key, duration)
    if (role !== 'client') toast(DONE[key] ?? 'Listo')
    onClose()
  }

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={copy.title}
      body={copy.body}
      confirmLabel={copy.ok}
      backLabel={copy.back}
      tone={copy.tone}
      onConfirm={confirm}
    >
      {copy.stepper && <DurationStepper value={duration} onChange={setDuration} />}
    </ConfirmDialog>
  )
}
