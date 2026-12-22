import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getNotifications, markAllRead, markRead } from '../../lib/api'
import { usePollInterval } from '../../hooks/useRealtime'
import { fmtDayRelative, fmtTime } from '../../lib/time'
import { Button, Card, EmptyState, QueryGate } from '../../components/ui'

export default function Notifications() {
  const qc = useQueryClient()
  const poll = usePollInterval()
  const query = useInfiniteQuery({
    queryKey: ['notifications', 'all'],
    queryFn: ({ pageParam }) => getNotifications({ page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta && last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
    refetchInterval: poll,
  })
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] })
  const one = useMutation({ mutationFn: markRead, onSuccess: refresh })
  const all = useMutation({ mutationFn: markAllRead, onSuccess: refresh })
  const items = query.data?.pages.flatMap((p) => p.data) ?? []
  const unread = query.data?.pages[0]?.unread_count ?? 0

  return (
    <div className="stack">
      <div className="row">
        <Button variant="secondary" className="grow" busy={all.isPending} disabled={!unread} onClick={() => all.mutate()}>Marcar todas</Button>
        <Button variant="secondary" className="grow" to="/avisos/preferencias">Preferencias</Button>
      </div>
      <QueryGate query={query} errorText="No pudimos cargar tus avisos.">
        {items.length === 0 ? <EmptyState icon="bell" title="No tenés avisos" /> : items.map((n) => (
          <Card as="article" key={n.id} className={n.read_at ? '' : 'notif-unread'}>
            <div className="row-between">
              <strong>{n.title}</strong>
              {!n.read_at && <span className="tag tag-new">Nuevo</span>}
            </div>
            <p className="muted">{n.body}</p>
            <div className="row-between">
              <p className="muted" style={{ fontSize: 12 }}>{fmtDayRelative(n.created_at)} · {fmtTime(n.created_at)}</p>
              {!n.read_at && <Button variant="secondary" small disabled={one.isPending} onClick={() => one.mutate(n.id)}>Marcar leído</Button>}
            </div>
          </Card>
        ))}
        {query.hasNextPage && <Button variant="secondary" busy={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>Cargar más</Button>}
      </QueryGate>
    </div>
  )
}
