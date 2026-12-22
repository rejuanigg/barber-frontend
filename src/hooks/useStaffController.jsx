import { useState } from 'react'
import { useStaffActions, toastFailure } from './useAppointments'
import AppointmentDialog from '../components/AppointmentDialog'

/** Une las acciones de barbero/owner con sus diálogos. Devuelve props para AppointmentCard y el diálogo. */
export function useStaffController(queueParams, role) {
  const actions = useStaffActions(queueParams)
  const [target, setTarget] = useState(null)

  const direct = (fn) => fn().catch(toastFailure)

  return {
    busy: actions.busy,
    cardProps: {
      role,
      busy: actions.busy,
      onAction: (appt, key) => (key === 'start' ? direct(() => actions.run(appt, 'start')) : setTarget({ appt, key })),
      onExtend: (appt) => direct(() => actions.extend(appt)),
      onShrink: (appt) => direct(() => actions.shrink(appt)),
    },
    dialog: <AppointmentDialog target={target} role={role} actions={actions} onClose={() => setTarget(null)} />,
  }
}
