export const STATUS_LABEL = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  in_progress: 'En curso',
  completed: 'Completado',
  cancelled: 'Cancelado',
  no_show: 'No se presentó',
}

export const ACTIVE_STATUSES = ['pending', 'confirmed', 'in_progress']
export const MIN_DURATION = 10
export const MAX_DURATION = 240
export const DEFAULT_DURATION = 30

export const HOME_BY_ROLE = { client: '/cliente', employed: '/barbero', manager: '/gerente', owner: '/owner' }

/** Owner y gerente gestionan turnos ajenos con el mismo criterio. */
export const isManagerRole = (role) => role === 'owner' || role === 'manager'

/**
 * Acciones que corresponden a un turno según su estado y quién mira.
 * Solo devuelve lo que la API permite, para que ningún flujo normal dé 422.
 * - cliente: solo cancela (pendiente o confirmado).
 * - barbero: confirma/rechaza, inicia, no se presentó, cancela, finaliza y ajusta ±10 en curso.
 * - owner y gerente: confirman, cancelan y ajustan duración; no inician ni finalizan
 *   (la API se lo permitiría al gerente, pero se repite el criterio del owner: decisión de producto).
 */
export function actionsFor(appt, role, { barberBusy = false } = {}) {
  const s = appt.status
  const buttons = []
  let adjust = false

  if (role === 'client') {
    if (s === 'pending' || s === 'confirmed') buttons.push({ key: 'cancel', label: 'Cancelar turno', variant: 'dangerSecondary', full: true })
  } else if (role === 'employed') {
    if (s === 'pending') {
      buttons.push({ key: 'reject', label: 'Rechazar', variant: 'dangerSecondary' }, { key: 'confirm', label: 'Confirmar', variant: 'primary' })
    } else if (s === 'confirmed') {
      buttons.push(
        { key: 'start', label: 'Iniciar', variant: 'primary', full: true, disabled: barberBusy, hint: barberBusy ? 'Finalizá el turno en curso para iniciar este.' : undefined },
        { key: 'no_show', label: 'No se presentó', variant: 'secondary' },
        { key: 'cancel', label: 'Cancelar', variant: 'dangerSecondary' },
      )
    } else if (s === 'in_progress') {
      adjust = true
      buttons.push({ key: 'finish', label: 'Finalizar', variant: 'primary', full: true })
    }
  } else if (isManagerRole(role)) {
    if (s === 'pending') {
      buttons.push({ key: 'cancel', label: 'Cancelar', variant: 'dangerSecondary' }, { key: 'confirm', label: 'Confirmar', variant: 'primary' })
    } else if (s === 'confirmed') {
      buttons.push({ key: 'cancel', label: 'Cancelar', variant: 'dangerSecondary' }, { key: 'duration', label: 'Ajustar duración', variant: 'secondary' })
    } else if (s === 'in_progress') {
      buttons.push({ key: 'duration', label: 'Ajustar duración', variant: 'secondary', full: true })
    }
  }

  return {
    buttons,
    adjust,
    canShrink: appt.duration_minutes - 10 >= MIN_DURATION,
    canExtend: appt.duration_minutes + 10 <= MAX_DURATION,
  }
}

/** Cuerpo de PATCH /status para cada acción. duration_minutes solo viaja con confirmed. */
export function statusBody(key, duration) {
  switch (key) {
    case 'confirm': return { status: 'confirmed', duration_minutes: duration }
    case 'start': return { status: 'in_progress' }
    case 'finish': return { status: 'completed' }
    case 'reject':
    case 'cancel': return { status: 'cancelled' }
    case 'no_show': return { status: 'no_show' }
    default: throw new Error(`Acción desconocida: ${key}`)
  }
}
