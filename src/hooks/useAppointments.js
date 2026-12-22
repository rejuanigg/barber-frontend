import { useMutation, useQuery, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
import { getAppointments, getAppointmentList, setStatus, setDuration, cancelAppointment } from '../lib/api'
import { statusBody } from '../lib/status'
import { toast } from '../store/ui'
import { parseError } from '../lib/errors'
import { usePollInterval } from './useRealtime'

export function useAppointments(params, options = {}) {
  const refetchInterval = usePollInterval()
  return useQuery({
    queryKey: ['appointments', params],
    queryFn: () => getAppointmentList(params),
    refetchInterval,
    ...options,
  })
}

export function useAppointmentHistory(params) {
  return useInfiniteQuery({
    queryKey: ['appointments', 'history', params],
    queryFn: ({ pageParam }) => getAppointments({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta && last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined,
  })
}

/** Cuenta turnos (distintos del modificado) cuya hora cambió entre dos copias de la cola. */
export function countShifted(before = [], after = [], exceptId) {
  const prev = new Map(before.map((a) => [a.id, a.starts_at]))
  return after.filter((a) => a.id !== exceptId && prev.has(a.id) && prev.get(a.id) !== a.starts_at).length
}

/**
 * Acciones de barbero/owner sobre un turno. Todas devuelven una promesa que rechaza si la API falla,
 * para que el diálogo explique el error. `queueParams` identifica la cola visible: se compara antes y
 * después para avisar cuántos turnos se corrieron.
 */
export function useStaffActions(queueParams) {
  const qc = useQueryClient()
  const key = ['appointments', queueParams]

  const withShiftNotice = async (appt, send) => {
    const before = qc.getQueryData(key)?.data
    await send()
    await qc.invalidateQueries({ queryKey: ['appointments'], refetchType: 'none' })
    const after = (await qc.fetchQuery({ queryKey: key, queryFn: () => getAppointmentList(queueParams), staleTime: 0 })).data
    qc.invalidateQueries({ queryKey: ['appointments'] })
    const n = countShifted(before, after, appt.id)
    if (n > 0) toast('Turnos corridos', n === 1 ? '1 turno se corrió' : `${n} turnos se corrieron`)
  }

  const status = useMutation({ mutationFn: ({ appt, action, duration }) => setStatus(appt.id, statusBody(action, duration)) })
  const duration = useMutation({ mutationFn: ({ appt, body }) => setDuration(appt.id, body) })

  const onFail = (e) => { qc.invalidateQueries({ queryKey: ['appointments'] }); throw e }

  return {
    busy: status.isPending || duration.isPending,
    run: (appt, action, dur) => withShiftNotice(appt, () => status.mutateAsync({ appt, action, duration: dur })).catch(onFail),
    extend: (appt) => withShiftNotice(appt, () => duration.mutateAsync({ appt, body: { extend_minutes: 10 } })).catch(onFail),
    shrink: (appt) => withShiftNotice(appt, () => duration.mutateAsync({ appt, body: { duration_minutes: appt.duration_minutes - 10 } })).catch(onFail),
    setTo: (appt, minutes) => withShiftNotice(appt, () => duration.mutateAsync({ appt, body: { duration_minutes: minutes } })).catch(onFail),
  }
}

export function useClientCancel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (appt) => cancelAppointment(appt.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['appointments'] }); toast('Turno cancelado') },
    onError: () => qc.invalidateQueries({ queryKey: ['appointments'] }),
  })
}

/** Muestra un fallo de acción directa (sin diálogo) como aviso. */
export const toastFailure = (e) => {
  const p = parseError(e)
  toast('No se pudo completar', [...p.general, ...Object.values(p.fields)].join(' '))
}
