import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createShop, deleteShop, getBusiness, updateShop } from '../../lib/api'
import { useSession } from '../../store/session'
import { toast } from '../../store/ui'
import { Button, Card, EmptyState, QueryGate } from '../../components/ui'
import { BottomSheet, ConfirmDialog } from '../../components/BottomSheet'
import BranchForm from '../../components/BranchForm'

export default function Branches() {
  const businessId = useSession((s) => s.user.business_id)
  const qc = useQueryClient()
  const [editing, setEditing] = useState(null) // sucursal, o {} para una nueva
  const [closing, setClosing] = useState(null)
  const query = useQuery({ queryKey: ['business', businessId], queryFn: () => getBusiness(businessId), enabled: !!businessId })

  if (!businessId) return <Navigate to="/owner/barberia/nueva" replace />

  const refresh = () => { qc.invalidateQueries({ queryKey: ['business'] }); qc.invalidateQueries({ queryKey: ['shop'] }) }
  const shops = query.data?.shops ?? []

  const save = async (payload) => {
    if (editing.id) await updateShop(editing.id, payload)
    else await createShop(payload)
    toast(editing.id ? 'Sucursal actualizada' : 'Sucursal abierta')
    setEditing(null); refresh()
  }
  const close = async () => {
    await deleteShop(closing.id) // 422 con barberos o turnos: se explica dentro del diálogo
    setClosing(null); refresh(); toast('Sucursal cerrada')
  }

  return (
    <div className="stack">
      <QueryGate query={query} skeleton={2} errorText="No pudimos cargar las sucursales.">
        {shops.length === 0
          ? <EmptyState icon="store" title="Todavía no tenés sucursales">Abrí la primera para empezar a recibir turnos.</EmptyState>
          : shops.map((s) => (
            <Card as="article" key={s.id}>
              <div>
                <strong>{s.name}</strong>
                <p className="muted">{[s.address, s.phone].filter(Boolean).join(' · ') || 'Sin dirección ni teléfono'}</p>
              </div>
              <div className="actions">
                <Button variant="secondary" to={`/owner/sucursales/${s.id}`}>Personal</Button>
                <Button variant="secondary" onClick={() => setEditing(s)}>Editar</Button>
                <Button variant="dangerSecondary" className="btn-full" onClick={() => setClosing(s)}>Cerrar sucursal</Button>
              </div>
            </Card>
          ))}
      </QueryGate>
      <Button onClick={() => setEditing({})}>Abrir sucursal</Button>

      {editing && (
        <BottomSheet open onClose={() => setEditing(null)} title={editing.id ? 'Editar sucursal' : 'Abrir sucursal'} icon="store">
          <BranchForm initial={editing} submitLabel={editing.id ? 'Guardar cambios' : 'Abrir sucursal'} onSubmit={save} onCancel={() => setEditing(null)} />
        </BottomSheet>
      )}
      <ConfirmDialog open={!!closing} onClose={() => setClosing(null)} tone="danger" title={`¿Cerrar ${closing?.name ?? ''}?`}
        body="Solo se puede cerrar si no tiene barberos ni turnos registrados." confirmLabel="Sí, cerrar sucursal" onConfirm={close} />
    </div>
  )
}
