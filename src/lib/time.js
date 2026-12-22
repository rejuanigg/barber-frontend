// El comercio trabaja siempre en esta zona, sin importar la del navegador.
export const SHOP_TZ = 'America/Argentina/Buenos_Aires'
// Argentina no tiene horario de verano: el offset es fijo.
const SHOP_OFFSET = '-03:00'

const parts = (date, opts) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TZ, hourCycle: 'h23', ...opts })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  )

/** YYYY-MM-DD del día de hoy en el comercio. */
export function todayStr(now = new Date()) {
  const p = parts(now, { year: 'numeric', month: '2-digit', day: '2-digit' })
  return `${p.year}-${p.month}-${p.day}`
}

/** Suma días a un YYYY-MM-DD (aritmética de calendario, sin zona). */
export function addDays(day, n) {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 0 = domingo … 6 = sábado, igual que la API. */
export function weekdayOf(day) {
  return new Date(`${day}T12:00:00Z`).getUTCDay()
}

export const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

/** Instante real de un día + hora del comercio. */
export function shopInstant(day, hhmm) {
  return new Date(`${day}T${hhmm}:00${SHOP_OFFSET}`)
}

/** Formato que espera la API para starts_at. */
export const buildStartsAt = (day, hhmm) => `${day} ${hhmm}`

export function fmtTime(iso) {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: SHOP_TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(iso))
}

export function fmtDay(iso) {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: SHOP_TZ, weekday: 'long', day: 'numeric', month: 'long',
  }).format(new Date(iso))
}

export function fmtDayShort(day) {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short',
  }).format(new Date(`${day}T12:00:00Z`))
}

export const fmtDateTime = (iso) => `${fmtDay(iso)}, ${fmtTime(iso)}`

/** Grilla de 10 minutos entre dos horas "HH:mm" (fin excluido). */
export function slotsBetween(start, end, step = 10) {
  const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5))
  const out = []
  for (let m = toMin(start); m < toMin(end); m += step) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
  }
  return out
}

export function fmtMinutes(min) {
  if (min == null) return ''
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

/** "mar 22 dic" en la zona del comercio. */
export function fmtDayCompact(iso) {
  return new Intl.DateTimeFormat('es-AR', { timeZone: SHOP_TZ, weekday: 'short', day: 'numeric', month: 'short' })
    .format(new Date(iso)).replace(/[.,]/g, '').replace(/\s+/g, ' ')
}

/** "Hoy, mar 22 dic" o "mié 23 dic". */
export function fmtDayRelative(iso, now = new Date()) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: SHOP_TZ }).format(new Date(iso))
  return day === todayStr(now) ? `Hoy, ${fmtDayCompact(iso)}` : fmtDayCompact(iso)
}

/** Resume el horario semanal agrupando días seguidos iguales: "Lun a vie 09–13 y 15–20". */
export function summarizeSchedule(schedules = []) {
  const short = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
  const order = [1, 2, 3, 4, 5, 6, 0]
  const hour = (t) => (t.slice(3) === '00' ? t.slice(0, 2) : t)
  const text = (wd) => schedules.filter((s) => s.weekday === wd)
    .sort((a, b) => a.start_time.localeCompare(b.start_time))
    .map((s) => `${hour(s.start_time)}–${hour(s.end_time)}`)
    .join(' y ')
  const groups = []
  order.forEach((wd, i) => {
    const t = text(wd)
    if (!t) return
    const last = groups[groups.length - 1]
    if (last && last.t === t && last.toIdx === i - 1) { last.to = wd; last.toIdx = i }
    else groups.push({ from: wd, to: wd, toIdx: i, t })
  })
  return groups.map((g) => `${g.from === g.to ? short[g.from] : `${short[g.from]} a ${short[g.to].toLowerCase()}`} ${g.t}`).join(' · ')
}
