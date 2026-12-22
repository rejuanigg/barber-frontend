import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getSchedule, putSchedule } from '../../lib/api'
import { toast } from '../../store/ui'
import { WEEKDAYS } from '../../lib/time'
import { Alert, Button, Card, QueryGate } from '../../components/ui'
import { BottomSheet, ConfirmDialog } from '../../components/BottomSheet'

// Lunes a domingo para mostrar; weekday sigue siendo 0 = domingo, como la API.
const ORDER = [1, 2, 3, 4, 5, 6, 0]
const hour = (t) => (t.slice(3) === '00' ? t.slice(0, 2) : t)
const SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

/** Valida franjas por día: horas completas, fin posterior al inicio y sin superposición. */
export function validateSlots(slots, days = ORDER) {
  const errors = []
  for (const wd of days) {
    const day = slots.filter((s) => s.weekday === wd).sort((a, b) => a.start_time.localeCompare(b.start_time))
    day.forEach((s, i) => {
      if (!s.start_time || !s.end_time) errors.push('Completá las dos horas de cada franja.')
      else if (s.end_time <= s.start_time) errors.push('La hora de fin debe ser posterior al inicio.')
      else if (i > 0 && day[i - 1].end_time > s.start_time) errors.push('Las franjas no pueden superponerse.')
    })
  }
  return [...new Set(errors)]
}

function DayEditor({ weekday, slots, onClose, onSave }) {
  const [draft, setDraft] = useState(() => slots.filter((s) => s.weekday === weekday).map((s) => ({ ...s })))
  const [problems, setProblems] = useState([])

  const update = (i, patch) => setDraft((d) => d.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const done = () => {
    const p = validateSlots(draft.map((s) => ({ ...s, weekday })), [weekday])
    setProblems(p)
    if (!p.length) onSave(weekday, draft)
  }

  return (
    <BottomSheet open onClose={onClose} title={`Franjas del ${WEEKDAYS[weekday].toLowerCase()}`} icon="calendar">
      <p className="muted">No pueden superponerse.</p>
      {draft.length === 0 && <p className="muted">No trabajás este día.</p>}
      {draft.map((s, i) => (
        <div className="slot-row" key={i}>
          <label className="field grow">Desde
            <input className="input" type="time" step={600} value={s.start_time} onChange={(e) => update(i, { start_time: e.target.value })} />
          </label>
          <label className="field grow">Hasta
            <input className="input" type="time" step={600} value={s.end_time} onChange={(e) => update(i, { end_time: e.target.value })} />
          </label>
          <Button variant="dangerSecondary" aria-label={`Quitar franja ${i + 1}`} onClick={() => setDraft((d) => d.filter((_, j) => j !== i))}>✕</Button>
        </div>
      ))}
      <Alert messages={problems} />
      <Button variant="secondary" onClick={() => setDraft((d) => [...d, { weekday, start_time: '09:00', end_time: '13:00' }])}>Agregar franja</Button>
      <Button onClick={done}>Listo</Button>
      <Button variant="secondary" onClick={onClose}>Volver</Button>
    </BottomSheet>
  )
}

export default function Schedule() {
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['schedule'], queryFn: getSchedule })
  // Borrador local: null = sin cambios, se muestra lo que trajo el servidor.
  const [local, setLocal] = useState(null)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const slots = local ?? query.data?.schedules ?? []
  const dirty = local !== null

  const saveDay = (weekday, draft) => {
    setLocal([...slots.filter((s) => s.weekday !== weekday), ...draft.map((s) => ({ ...s, weekday }))])
    setEditing(null)
  }
  const replaceAll = async () => {
    await putSchedule(slots)
    qc.invalidateQueries({ queryKey: ['schedule'] }); qc.invalidateQueries({ queryKey: ['barbers'] })
    setLocal(null); setSaving(false)
    toast('Horario guardado')
  }

  return (
    <div className="stack">
      <QueryGate query={query} skeleton={4} errorText="No pudimos cargar tu horario.">
        {ORDER.map((wd) => {
          const text = slots.filter((s) => s.weekday === wd).sort((a, b) => a.start_time.localeCompare(b.start_time)).map((s) => `${hour(s.start_time)}–${hour(s.end_time)}`).join(' · ')
          return (
            <Card key={wd} className="sched-day card-row" style={{ flexDirection: 'row' }}>
              <strong>{SHORT[wd]}</strong>
              <span className="muted grow">{text || 'No trabajo'}</span>
              <Button variant="secondary" aria-label={`Editar ${WEEKDAYS[wd]}`} onClick={() => setEditing(wd)}>Editar</Button>
            </Card>
          )
        })}
        <Button disabled={!dirty} onClick={() => setSaving(true)}>Guardar horario</Button>
      </QueryGate>
      {editing != null && <DayEditor key={editing} weekday={editing} slots={slots} onClose={() => setEditing(null)} onSave={saveDay} />}
      <ConfirmDialog open={saving} onClose={() => setSaving(false)} title="¿Reemplazar tu horario?"
        body="Se guarda la semana completa y reemplaza la anterior. Los días sin franjas quedan libres."
        confirmLabel="Guardar horario" onConfirm={replaceAll} />
    </div>
  )
}
