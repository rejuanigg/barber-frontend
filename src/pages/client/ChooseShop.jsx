import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useInfiniteQuery } from '@tanstack/react-query'
import { getBusinesses } from '../../lib/api'
import { useSession } from '../../store/session'
import { brandOf, useBrand } from '../../store/brand'
import { Button, Card, EmptyState, QueryGate } from '../../components/ui'

/** Paso 1: barbería. Paso 2: sucursal. Con una sola opción en un paso, se salta. */
export default function ChooseShop() {
  const navigate = useNavigate()
  const setPlace = useSession((s) => s.setPlace)
  const applyBrand = useBrand((s) => s.apply)
  const [picked, setPicked] = useState(null)

  const query = useInfiniteQuery({
    queryKey: ['businesses'],
    queryFn: ({ pageParam }) => getBusinesses({ page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta && last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined),
  })
  const list = query.data?.pages.flatMap((p) => p.data) ?? []
  // Una única barbería en total (no solo en la primera página): no se pregunta.
  const only = list.length === 1 && !query.hasNextPage ? list[0] : null
  const business = picked ?? only
  const shops = business?.shops ?? []

  const choose = (b, shop, replace = false) => {
    setPlace({ businessId: b.id, shopId: shop.id })
    applyBrand(brandOf(b))
    navigate('/cliente/reservar', { replace })
  }

  // Una única sucursal: tampoco se pregunta.
  useEffect(() => {
    if (business && business.shops?.length === 1) choose(business, business.shops[0], true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business])

  const pickBusiness = (b) => { setPicked(b); applyBrand(brandOf(b)) }
  const back = () => { setPicked(null); applyBrand(null) }

  return (
    <div className="stack" style={{ paddingTop: 32 }}>
      {business ? (
        <>
          <h1>{business.name}</h1>
          <p className="muted">Elegí una sucursal.</p>
          {shops.length === 0 && <EmptyState title="Esta barbería todavía no tiene sucursales">Volvé a intentar más tarde.</EmptyState>}
          {shops.map((s) => (
            <Card key={s.id} as="button" className="card-btn" onClick={() => choose(business, s)}>
              <strong>{s.name}</strong>
              <span className="muted">{[s.address, s.phone].filter(Boolean).join(' · ')}</span>
            </Card>
          ))}
          {!only && <Button variant="secondary" onClick={back}>Cambiar de barbería</Button>}
        </>
      ) : (
        <>
          <h1>¿Dónde te cortás?</h1>
          <p className="muted">Elegí una barbería.</p>
          <QueryGate query={query} skeleton={2} errorText="No pudimos cargar las barberías.">
            {list.length === 0
              ? <EmptyState title="Todavía no hay barberías">Volvé a intentar más tarde.</EmptyState>
              : list.map((b) => (
                <Card key={b.id} as="button" className="card-btn card-row" onClick={() => pickBusiness(b)}>
                  {b.branding?.logo_url && <img className="brand-logo" src={b.branding.logo_url} alt="" />}
                  <span className="grow">
                    <strong>{b.name}</strong>
                    <span className="muted" style={{ display: 'block' }}>{b.shops?.length === 1 ? '1 sucursal' : `${b.shops?.length ?? 0} sucursales`}</span>
                  </span>
                </Card>
              ))}
            {query.hasNextPage && <Button variant="secondary" busy={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>Cargar más</Button>}
          </QueryGate>
        </>
      )}
    </div>
  )
}
