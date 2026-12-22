import { useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createAppointment, getAvailableBarbers, getBarbers } from '../../lib/api'
import { parseError } from '../../lib/errors'
import { useSession } from '../../store/session'
import { toast } from '../../store/ui'
import { DEFAULT_DURATION } from '../../lib/status'
import { addDays, buildStartsAt, fmtDayCompact, shopInstant, slotsBetween, todayStr, weekdayOf } from '../../lib/time'
import { Avatar, Button, Card, Chip, EmptyState, ErrorLines, Field, QueryGate, Skeleton } from '../../components/ui'
import { BottomSheet, ConfirmDialog } from '../../components/BottomSheet'

const QUICK_DAYS = 4
const MAX_DAYS = 60

/** Grilla de 10 min del día: horas de trabajo de los barberos del comercio, sin horas pasadas. */
export function daySlots(barbers, day, now = new Date()) {
  const wd = weekdayOf(day)
  const set = new Set()
  for (const b of barbers ?? []) {
    for (const s of b.schedules ?? []) {
      if (s.weekday === wd) slotsBetween(s.start_time, s.end_time).forEach((t) => set.add(t))
    }
  }
  return [...set].sort().filter((t) => shopInstant(day, t) > now)
}

export default function Book() {
  const shopId = useSession((s) => s.shopId)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const today = todayStr()
  const [day, setDay] = useState(today)
  const [part, setPart] = useState('am')
  const [time, setTime] = useState(null)
  const [pick, setPick] = useState(null) // barbero elegido → abre "Confirmar reserva"
  const [notes, setNotes] = useState('')
  const [taken, setTaken] = useState(false)

  const barbers = useQuery({ queryKey: ['barbers', shopId], queryFn: () => getBarbers(shopId), enabled: !!shopId })
  const slots = useMemo(() => daySlots(barbers.data, day), [barbers.data, day])
  const am = slots.filter((t) => t < '13:00')
  const pm = slots.filter((t) => t >= '13:00')
  const shown = part === 'am' ? am : pm
  const startsAt = time ? buildStartsAt(day, time) : null

  const available = useQuery({
    queryKey: ['available', shopId, startsAt],
    queryFn: () => getAvailableBarbers(shopId, startsAt, DEFAULT_DURATION),
    enabled: !!shopId && !!startsAt,
    staleTime: 0,
  })

  const book = useMutation({
    mutationFn: () => createAppointment({ barber_id: pick.id, starts_at: startsAt, notes: notes.trim() || undefined }),
  })

  if (!shopId) return <Navigate to="/cliente/comercio" replace />

  const quick = Array.from({ length: QUICK_DAYS }, (_, i) => addDays(today, i))
  const chooseDay = (d) => {
    setDay(d); setTime(null)
    const next = daySlots(barbers.data, d)
    setPart(next.some((t) => t < '13:00') || !next.length ? 'am' : 'pm')
  }

  const confirm = async () => {
    try {
      await book.mutateAsync()
    } catch (e) {
      if (parseError(e).status === 422) {
        // El horario se ocupó mientras elegías: se explica y se refresca la lista.
        setPick(null); setTaken(true)
        qc.invalidateQueries({ queryKey: ['available'] })
        return
      }
      throw e
    }
    qc.invalidateQueries({ queryKey: ['appointments'] })
    setPick(null); setNotes('')
    toast('Turno pedido', 'Esperá a que el barbero lo confirme.')
    navigate('/cliente')
  }

  return (
    <div className="stack">
      <h2>Día</h2>
      <div className="grid4">
        {quick.map((d) => (
          <Chip key={d} on={d === day} style={{ minHeight: 56 }} onClick={() => chooseDay(d)}>{d === today ? 'Hoy' : fmtDayCompact(`${d}T12:00:00-03:00`)}</Chip>
        ))}
      </div>
      <Field label="Otra fecha">
        <input className="input" type="date" min={today} max={addDays(today, MAX_DAYS)} value={day}
          onChange={(e) => e.target.value >= today && e.target.value <= addDays(today, MAX_DAYS) && chooseDay(e.target.value)} />
      </Field>

      <h2>Hora</h2>
      <div className="row" style={{ gap: 8 }}>
        <Chip className="grow" on={part === 'am'} onClick={() => setPart('am')}>Mañana</Chip>
        <Chip className="grow" on={part === 'pm'} onClick={() => setPart('pm')}>Tarde</Chip>
      </div>
      <QueryGate query={barbers} skeleton={1} errorText="No pudimos cargar los horarios.">
        {shown.length === 0
          ? <p className="muted center">{slots.length ? `No hay horarios a la ${part === 'am' ? 'mañana' : 'tarde'}. Probá la otra pestaña.` : 'No quedan horarios este día. Probá con otro.'}</p>
          : (
            <div className="grid4" role="group" aria-label="Horas disponibles">
              {shown.map((t) => <Chip key={t} on={t === time} onClick={() => setTime(t)}>{t}</Chip>)}
            </div>
          )}
      </QueryGate>

      {time && (
        <>
          <h2>Libres a las {time}</h2>
          {available.isLoading || available.isFetching ? <Skeleton count={2} />
            : available.isError ? <Card><ErrorLines error={available.error} /><Button variant="secondary" onClick={() => available.refetch()}>Reintentar</Button></Card>
            : available.data.length === 0
              ? <EmptyState title="Nadie está libre a esa hora" action={<Button onClick={() => { setTime(null); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Elegir otra hora</Button>}>Probá con otro horario u otro día.</EmptyState>
              : available.data.map((b, i) => (
                <Card key={b.id} as="button" className="card-btn card-row" onClick={() => { setNotes(''); setPick(b) }} aria-label={`Reservar con ${b.name}, libre`}>
                  <Avatar name={b.name} tone={i % 2 ? 2 : 1} />
                  <span className="grow"><strong>{b.name}</strong></span>
                  <span className="tag tag-free">Libre</span>
                </Card>
              ))}
        </>
      )}

      <ConfirmDialog
        open={!!pick}
        onClose={() => setPick(null)}
        title="Confirmar reserva"
        body={pick && `${pick.name} · ${fmtDayCompact(`${day}T12:00:00-03:00`)}, ${time} · ${DEFAULT_DURATION} min`}
        confirmLabel="Confirmar turno"
        onConfirm={confirm}
      >
        <Field label="Nota (opcional)" hint={`${notes.length}/255 · Máximo 255 caracteres`}>
          <textarea className="input" maxLength={255} placeholder="Ej.: degradé bajo" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </ConfirmDialog>

      <BottomSheet open={taken} onClose={() => setTaken(false)} title="Ese horario se acaba de ocupar">
        <p className="muted">Alguien reservó mientras elegías. Ya actualizamos la lista de barberos libres.</p>
        <Button onClick={() => setTaken(false)}>Ver barberos libres</Button>
      </BottomSheet>
    </div>
  )
}
