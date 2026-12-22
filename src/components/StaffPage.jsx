import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { addBarber, assignManager, getShop, getStaff, removeBarber, removeManager } from '../lib/api'
import { parseError } from '../lib/errors'
import { toast } from '../store/ui'
import { Avatar, Button, Card, EmptyState, QueryGate } from './ui'
import { BottomSheet, ConfirmDialog } from './BottomSheet'
import EmailSheet from './EmailSheet'

/**
 * Personal de una sucursal: el gerente (primero) y los barberos.
 * El owner designa y quita gerente; owner y gerente suman y quitan barberos.
 */
export default function StaffPage({ shopId, canAssignManager, turnosPath, navigate }) {
  const qc = useQueryClient()
  const [sheet, setSheet] = useState(null) // 'barber' | 'manager'
  const [removing, setRemoving] = useState(null) // { kind, user }
  const [blocked, setBlocked] = useState(null)
  const staff = useQuery({ queryKey: ['staff', shopId], queryFn: () => getStaff(shopId), enabled: !!shopId })
  const shop = useQuery({ queryKey: ['shop', shopId], queryFn: () => getShop(shopId), enabled: !!shopId })
  const refresh = () => { qc.invalidateQueries({ queryKey: ['staff'] }); qc.invalidateQueries({ queryKey: ['barbers'] }) }

  const manager = staff.data?.find((u) => u.role === 'manager')
  const barbers = staff.data?.filter((u) => u.role === 'employed') ?? []

  const confirmRemove = async () => {
    const { kind, user } = removing
    try {
      if (kind === 'manager') await removeManager(shopId)
      else await removeBarber(shopId, user.id)
    } catch (e) {
      // Barbero con turnos activos: se explica en otra hoja con el mensaje de la API.
      if (kind === 'barber' && parseError(e).status === 422) { setRemoving(null); setBlocked({ user, message: parseError(e).general.join(' ') }); return }
      throw e
    }
    setRemoving(null); refresh(); toast(kind === 'manager' ? 'Gerente quitado' : 'Barbero quitado')
  }

  return (
    <div className="stack">
      {shop.data && <h2>{shop.data.name}</h2>}
      <QueryGate query={staff} skeleton={2} errorText="No pudimos cargar el personal.">
        <p className="group-title">Gerente</p>
        {manager ? (
          <Card as="article">
            <div className="row">
              <Avatar name={manager.name} tone={2} />
              <div className="grow"><strong>{manager.name}</strong><p className="muted">{manager.email}</p></div>
            </div>
            {canAssignManager && <Button variant="dangerSecondary" onClick={() => setRemoving({ kind: 'manager', user: manager })}>Quitar gerente</Button>}
          </Card>
        ) : (
          <Card>
            <p className="muted">Esta sucursal no tiene gerente.</p>
            {canAssignManager && <Button variant="secondary" onClick={() => setSheet('manager')}>Designar gerente</Button>}
          </Card>
        )}

        <p className="group-title">Barberos</p>
        {barbers.length === 0 ? <EmptyState icon="people" title="Todavía no hay barberos">Sumá a alguien ya registrado.</EmptyState> : barbers.map((b, i) => (
          <Card as="article" key={b.id}>
            <div className="row">
              <Avatar name={b.name} tone={i % 2 ? 2 : 1} />
              <div className="grow">
                <strong>{b.name}</strong>
                <p className="muted">{b.email}</p>
                {!b.is_available && <span className="tag tag-cancelled">Turnos en pausa</span>}
              </div>
            </div>
            <Button variant="dangerSecondary" onClick={() => setRemoving({ kind: 'barber', user: b })}>Quitar de la sucursal</Button>
          </Card>
        ))}
        <Button onClick={() => setSheet('barber')}>Sumar barbero</Button>
      </QueryGate>

      <EmailSheet open={sheet === 'barber'} onClose={() => setSheet(null)} title="Sumar barbero" label="Email del barbero"
        intro="La persona ya tiene que estar registrada. Si ya era barbero de otra sucursal de la barbería, se traslada."
        submitLabel="Sumar a la sucursal" onSubmit={async (email) => { await addBarber(shopId, email); setSheet(null); refresh(); toast('Barbero agregado') }} />
      <EmailSheet open={sheet === 'manager'} onClose={() => setSheet(null)} title="Designar gerente" label="Email del gerente" icon="people"
        intro="La persona ya tiene que estar registrada. Una sucursal tiene un solo gerente."
        submitLabel="Designar gerente" onSubmit={async (email) => { await assignManager(shopId, email); setSheet(null); refresh(); toast('Gerente designado') }} />

      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} tone="danger"
        title={removing?.kind === 'manager' ? '¿Quitar al gerente?' : `¿Quitar a ${removing?.user.name ?? ''}?`}
        body={removing?.kind === 'manager' ? `${removing?.user.name} vuelve a ser cliente.` : 'Dejará de recibir turnos en esta sucursal.'}
        confirmLabel="Sí, quitar" onConfirm={confirmRemove} />
      <BottomSheet open={!!blocked} onClose={() => setBlocked(null)} title={`No se puede quitar a ${blocked?.user.name ?? ''}`} tone="danger">
        <p className="muted">{blocked?.message || 'Tiene turnos activos.'} Finalizalos o cancelalos primero.</p>
        <Button onClick={() => { setBlocked(null); navigate(turnosPath) }}>Ver turnos</Button>
        <Button variant="secondary" onClick={() => setBlocked(null)}>Cerrar</Button>
      </BottomSheet>
    </div>
  )
}
