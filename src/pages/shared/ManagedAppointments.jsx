import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAppointments } from '../../hooks/useAppointments'
import { useStaffController } from '../../hooks/useStaffController'
import { getBusiness } from '../../lib/api'
import { useSession } from '../../store/session'
import { STATUS_LABEL } from '../../lib/status'
import AppointmentCard from '../../components/AppointmentCard'
import { Button, EmptyState, Field, QueryGate } from '../../components/ui'

/**
 * Turnos que gestiona el owner (toda la barbería, con filtro de sucursal) o el gerente
 * (solo su sucursal: la API ya filtra). `role` es 'owner' | 'manager'.
 */
export default function ManagedAppointments({ role }) {
  const user = useSession((s) => s.user)
  const isOwner = role === 'owner'
  const [date, setDate] = useState('')
  const [status, setStatus] = useState('')
  const [shopId, setShopId] = useState('')
  const [page, setPage] = useState(1)
  const params = { ...(date && { date }), ...(status && { status }), ...(isOwner && shopId && { shop_id: shopId }), page }
  // Un owner sin barbería todavía no tiene turnos que pedir (la API respondería 403).
  const query = useAppointments(params, { enabled: !isOwner || !!user.business_id })
  const staff = useStaffController(params, role)
  const business = useQuery({ queryKey: ['business', user.business_id], queryFn: () => getBusiness(user.business_id), enabled: isOwner && !!user.business_id })

  if (isOwner && !user.business_id) return <Navigate to="/owner/barberia/nueva" replace />

  const shops = business.data?.shops ?? []
  let list = query.data?.data ?? []
  // El gerente ve su sucursal agrupada por barbero.
  if (!isOwner) list = [...list].sort((a, b) => (a.barber?.name ?? '').localeCompare(b.barber?.name ?? '') || a.starts_at.localeCompare(b.starts_at))
  const meta = query.data?.meta
  const filtered = date || status || shopId
  const reset = (fn) => (e) => { fn(e.target.value); setPage(1) }

  return (
    <div className="stack">
      <div className="filters">
        <Field label="Fecha"><input className="input" type="date" value={date} onChange={reset(setDate)} /></Field>
        <Field label="Estado">
          <select className="input" value={status} onChange={reset(setStatus)}>
            <option value="">Todos</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
      </div>
      {isOwner && shops.length > 1 && (
        <Field label="Sucursal">
          <select className="input" value={shopId} onChange={reset(setShopId)}>
            <option value="">Todas</option>
            {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
      )}
      {filtered && <Button variant="secondary" small onClick={() => { setDate(''); setStatus(''); setShopId(''); setPage(1) }}>Limpiar filtros</Button>}

      <QueryGate query={query} errorText="No pudimos cargar los turnos.">
        {list.length === 0 ? <EmptyState icon="calendarCheck" title={filtered ? 'No hay turnos con esos filtros' : 'Todavía no hay turnos'} /> : list.map((a, i) => (
          <div className="stack" key={a.id}>
            {!isOwner && a.barber?.name !== list[i - 1]?.barber?.name && <p className="group-title">{a.barber?.name}</p>}
            <AppointmentCard appt={a} showDay showShop={isOwner} {...staff.cardProps} />
          </div>
        ))}
      </QueryGate>
      {meta && meta.last_page > 1 && (
        <div className="row-between">
          <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
          <span>{meta.current_page} de {meta.last_page}</span>
          <Button variant="secondary" disabled={page >= meta.last_page} onClick={() => setPage(page + 1)}>Siguiente</Button>
        </div>
      )}
      {staff.dialog}
    </div>
  )
}
