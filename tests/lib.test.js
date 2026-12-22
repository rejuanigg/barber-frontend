import { actionsFor, statusBody } from '../src/lib/status'
import { countShifted } from '../src/hooks/useAppointments'
import { parseError } from '../src/lib/errors'
import { buildStartsAt, fmtTime, slotsBetween, todayStr, addDays, weekdayOf, summarizeSchedule, fmtDayRelative } from '../src/lib/time'
import { daySlots } from '../src/pages/client/Book'
import { urlBase64ToUint8Array } from '../src/lib/push'
import { validateSlots } from '../src/pages/barber/Schedule'

test('cuerpos de /status', () => {
  expect(statusBody('confirm', 40)).toEqual({ status: 'confirmed', duration_minutes: 40 })
  expect(statusBody('start')).toEqual({ status: 'in_progress' })
  expect(statusBody('reject')).toEqual({ status: 'cancelled' })
  expect(statusBody('no_show')).toEqual({ status: 'no_show' })
  // duration_minutes solo viaja con confirmed
  expect(statusBody('finish')).not.toHaveProperty('duration_minutes')
})

test('el owner nunca ve Iniciar ni Finalizar', () => {
  for (const status of ['pending', 'confirmed', 'in_progress']) {
    const keys = actionsFor({ status, duration_minutes: 30 }, 'owner').buttons.map((b) => b.key)
    expect(keys).not.toContain('start'); expect(keys).not.toContain('finish')
  }
})

test('un turno terminado no ofrece acciones a nadie', () => {
  for (const role of ['client', 'employed', 'owner']) {
    expect(actionsFor({ status: 'completed', duration_minutes: 30 }, role).buttons).toEqual([])
  }
})

test('countShifted cuenta solo turnos cuya hora cambió', () => {
  const before = [{ id: 1, starts_at: 'a' }, { id: 2, starts_at: 'b' }, { id: 3, starts_at: 'c' }]
  const after = [{ id: 1, starts_at: 'a' }, { id: 2, starts_at: 'b2' }, { id: 3, starts_at: 'c2' }, { id: 4, starts_at: 'd' }]
  expect(countShifted(before, after, 1)).toBe(2)
  expect(countShifted(before, after, 2)).toBe(1)
})

test('parseError: mensajes por campo y avisos generales', () => {
  const r = parseError({ response: { status: 422, data: { message: 'x', errors: { email: ['Inválido.'], 'schedules.0.end_time': ['Mal.'] } } } })
  expect(r.fields).toEqual({ email: 'Inválido.', schedules: 'Mal.' })
  expect(r.general).toEqual([])
  expect(parseError({ response: { status: 422, data: { message: 'Ya perteneces a un comercio.' } } }).general).toEqual(['Ya perteneces a un comercio.'])
  expect(parseError({ response: { status: 403, data: {} } }).general).toEqual(['No autorizado'])
  expect(parseError(new Error('net')).general[0]).toMatch(/conectar/)
})

test('fechas siempre en la zona del comercio', () => {
  expect(fmtTime('2026-12-23T11:00:00-03:00')).toBe('11:00')
  expect(fmtTime('2026-12-23T14:00:00Z')).toBe('11:00') // mismo instante, otra notación
  // 01:30 UTC del 24 sigue siendo 22:30 del 23 en Buenos Aires
  expect(todayStr(new Date('2026-12-24T01:30:00Z'))).toBe('2026-12-23')
  expect(buildStartsAt('2026-12-23', '11:10')).toBe('2026-12-23 11:10')
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(weekdayOf('2026-12-23')).toBe(3)
})

test('grilla de 10 minutos', () => {
  expect(slotsBetween('09:00', '09:40')).toEqual(['09:00', '09:10', '09:20', '09:30'])
})

test('clave push base64url → bytes', () => {
  expect(Array.from(urlBase64ToUint8Array('AQID'))).toEqual([1, 2, 3])
  expect(Array.from(urlBase64ToUint8Array('_-8'))).toEqual([255, 239])
})

test('validateSlots detecta fin <= inicio y superposición', () => {
  const ok = [{ weekday: 1, start_time: '09:00', end_time: '13:00' }, { weekday: 1, start_time: '15:00', end_time: '20:00' }]
  expect(validateSlots(ok)).toEqual([])
  expect(validateSlots([{ weekday: 1, start_time: '10:00', end_time: '09:00' }])).toHaveLength(1)
  expect(validateSlots([{ weekday: 2, start_time: '09:00', end_time: '12:00' }, { weekday: 2, start_time: '11:00', end_time: '14:00' }])).toHaveLength(1)
})

test('resumen del horario agrupa días seguidos iguales', () => {
  const w = (weekday, a, b) => ({ weekday, start_time: a, end_time: b })
  const s = [1, 2, 3, 4, 5].flatMap((d) => [w(d, '09:00', '13:00'), w(d, '15:00', '20:00')]).concat([w(6, '10:00', '14:30')])
  expect(summarizeSchedule(s)).toBe('Lun a vie 09–13 y 15–20 · Sáb 10–14:30')
  expect(summarizeSchedule([])).toBe('')
})

test('daySlots: grilla de 10 min, sin horas pasadas, unión de barberos', () => {
  const barbers = [
    { schedules: [{ weekday: 3, start_time: '09:00', end_time: '09:30' }] },
    { schedules: [{ weekday: 3, start_time: '09:20', end_time: '10:00' }, { weekday: 4, start_time: '09:00', end_time: '10:00' }] },
  ]
  const early = new Date('2026-12-23T08:00:00-03:00')
  expect(daySlots(barbers, '2026-12-23', early)).toEqual(['09:00', '09:10', '09:20', '09:30', '09:40', '09:50'])
  const later = new Date('2026-12-23T09:25:00-03:00')
  expect(daySlots(barbers, '2026-12-23', later)).toEqual(['09:30', '09:40', '09:50'])
})

test('fecha relativa: Hoy en la zona del comercio', () => {
  const now = new Date('2026-12-22T15:00:00-03:00')
  expect(fmtDayRelative('2026-12-22T16:30:00-03:00', now)).toMatch(/^Hoy, /)
  expect(fmtDayRelative('2026-12-23T16:30:00-03:00', now)).not.toMatch(/^Hoy/)
})
