import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getShop, updateShop } from '../../lib/api'
import { useSession } from '../../store/session'
import { toast } from '../../store/ui'
import { Card, QueryGate } from '../../components/ui'
import BranchForm from '../../components/BranchForm'

/** El gerente edita nombre, dirección y teléfono de su sucursal. */
export default function ShopDetails() {
  const shopId = useSession((s) => s.user.shop_id)
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['shop', shopId], queryFn: () => getShop(shopId), enabled: !!shopId })

  const save = async (payload) => {
    await updateShop(shopId, payload)
    qc.invalidateQueries({ queryKey: ['shop'] }); qc.invalidateQueries({ queryKey: ['business'] })
    toast('Datos guardados')
  }

  return (
    <div className="stack">
      <QueryGate query={query} skeleton={1} errorText="No pudimos cargar tu sucursal.">
        {query.data && <Card><BranchForm key={query.dataUpdatedAt} initial={query.data} submitLabel="Guardar datos" onSubmit={save} /></Card>}
      </QueryGate>
    </div>
  )
}
