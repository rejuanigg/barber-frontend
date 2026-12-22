import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as api from '../src/lib/api'
import Notifications from '../src/pages/shared/Notifications'
import ChooseShop from '../src/pages/client/ChooseShop'

const page = (items, current, last, extra = {}) => ({ data: items, meta: { current_page: current, last_page: last }, ...extra })
const wrap = (ui) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>,
)

afterEach(() => vi.restoreAllMocks())

describe('fetchAllPages', () => {
  it('junta todas las páginas en orden', async () => {
    const fetchPage = vi.fn(async ({ page }) => page === 1 ? page1() : page === 2 ? page2() : page3())
    const page1 = () => page([{ id: 1 }, { id: 2 }], 1, 3)
    const page2 = () => page([{ id: 3 }, { id: 4 }], 2, 3)
    const page3 = () => page([{ id: 5 }], 3, 3)
    const r = await api.fetchAllPages(fetchPage, { scope: 'active' })
    expect(r.data.map((x) => x.id)).toEqual([1, 2, 3, 4, 5])
    expect(fetchPage).toHaveBeenCalledTimes(3)
    expect(fetchPage).toHaveBeenCalledWith({ scope: 'active', page: 3 })
  })

  it('con una sola página hace una sola llamada, y respeta el tope', async () => {
    const one = vi.fn(async () => page([{ id: 1 }], 1, 1))
    await api.fetchAllPages(one)
    expect(one).toHaveBeenCalledTimes(1)
    const many = vi.fn(async ({ page: p }) => page([{ id: p }], p, 999))
    const r = await api.fetchAllPages(many, {}, 4)
    expect(r.data).toHaveLength(4)
  })

  it('getAppointmentList: sin page trae todo; con page trae solo esa (filtros del owner)', async () => {
    const spy = vi.spyOn(api.api, 'get').mockImplementation(async (_u, { params }) => ({ data: page([{ id: params.page }], params.page, 2) }))
    expect((await api.getAppointmentList({ scope: 'active' })).data).toHaveLength(2)
    spy.mockClear()
    expect((await api.getAppointmentList({ page: 2 })).data).toEqual([{ id: 2 }])
    expect(spy).toHaveBeenCalledTimes(1)
  })
})

describe('Avisos paginados', () => {
  it('muestra "Cargar más" y agrega la página siguiente', async () => {
    const n = (id) => ({ id: `n${id}`, title: `Aviso ${id}`, body: '', read_at: '2026-12-22T10:00:00-03:00', created_at: '2026-12-22T10:00:00-03:00' })
    vi.spyOn(api, 'getNotifications').mockImplementation(async ({ page: p } = {}) =>
      p === 2 ? page([n(21)], 2, 2, { unread_count: 0 }) : page([n(1), n(2)], 1, 2, { unread_count: 0 }))
    wrap(<Notifications />)
    expect(await screen.findByText('Aviso 1')).toBeInTheDocument()
    expect(screen.queryByText('Aviso 21')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cargar más' }))
    expect(await screen.findByText('Aviso 21')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument()
  })
})

describe('Barberías paginadas', () => {
  it('con varias páginas no elige sola y permite cargar más', async () => {
    const biz = (id, shops = 2) => ({ id, name: `Barbería ${id}`, branding: {}, shops: Array.from({ length: shops }, (_, i) => ({ id: id * 10 + i, name: `Sucursal ${i}` })) })
    vi.spyOn(api, 'getBusinesses').mockImplementation(async ({ page: p }) => (p === 2 ? page([biz(16)], 2, 2) : page([biz(1)], 1, 2)))
    wrap(<ChooseShop />)
    expect(await screen.findByText('Barbería 1')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cargar más' }))
    expect(await screen.findByText('Barbería 16')).toBeInTheDocument()
  })
})
