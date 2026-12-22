import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getBusiness } from '../lib/api'
import { useSession } from '../store/session'
import { brandOf, useBrand } from '../store/brand'

/**
 * Viste la app con la marca de la barbería, sin recargar.
 * Personal (owner, gerente, barbero): `user.brand` de /me. Cliente: la barbería que eligió.
 */
export function useBrandSync() {
  const user = useSession((s) => s.user)
  const businessId = useSession((s) => s.businessId)
  const apply = useBrand((s) => s.apply)
  const isClient = user?.role === 'client'

  const staffBrand = user && !isClient ? (user.brand ?? null) : undefined
  useEffect(() => {
    if (staffBrand !== undefined) apply(staffBrand)
  }, [staffBrand, apply])

  const { data: business } = useQuery({
    queryKey: ['business', businessId],
    queryFn: () => getBusiness(businessId),
    enabled: isClient && !!businessId,
  })
  useEffect(() => {
    if (business) apply(brandOf(business))
  }, [business, apply])
}
