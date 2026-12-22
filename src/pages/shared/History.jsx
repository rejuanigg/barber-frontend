import { useAppointmentHistory } from '../../hooks/useAppointments'
import { Button, Card, EmptyState, QueryGate, StatusBadge } from '../../components/ui'
import { fmtDayCompact, fmtMinutes, fmtTime } from '../../lib/time'

const PARAMS = { scope: 'history' }

export default function History({ role }) {
  const q = useAppointmentHistory(PARAMS)
  const items = q.data?.pages.flatMap((p) => p.data) ?? []
  return (
    <div className="stack">
      <QueryGate query={q} errorText="No pudimos cargar el historial.">
        {items.length === 0 ? <EmptyState icon="history" title="Todavía no hay turnos pasados" /> : items.map((a) => (
          <Card as="article" key={a.id} tight>
            <div className="row-between">
              <strong>{fmtDayCompact(a.starts_at)} · {fmtTime(a.starts_at)}</strong>
              <StatusBadge status={a.status} />
            </div>
            <p className="muted">{role === 'client' ? a.barber?.name : a.client?.name} · {fmtMinutes(a.duration_minutes)}</p>
          </Card>
        ))}
        {q.hasNextPage && <Button variant="secondary" busy={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>Cargar más</Button>}
      </QueryGate>
    </div>
  )
}
