import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as api from '../src/lib/api'
import { RequireAuth, RequireRole } from '../src/components/Guards'
import { useSession } from '../src/store/session'
import { useBrand } from '../src/store/brand'
import ChooseShop from '../src/pages/client/ChooseShop'
import ManagedAppointments from '../src/pages/shared/ManagedAppointments'
import CreateBusiness from '../src/pages/owner/CreateBusiness'
import Brand from '../src/pages/owner/Brand'
import StaffPage from '../src/components/StaffPage'

const wrap = (ui, path = '/') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
  </QueryClientProvider>,
)
const ok = (data) => ({ data, meta: { current_page: 1, last_page: 1 } })

afterEach(() => { cleanup(); useBrand.getState().reset(); vi.restoreAllMocks(); useSession.setState({ token: null, user: null, businessId: null, shopId: null }); localStorage.clear() })

describe('rutas por rol con gerente', () => {
  const app = (path) => wrap(
    <Routes>
      <Route path="/login" element={<p>LOGIN</p>} />
      <Route element={<RequireAuth />}>
        <Route path="/gerente" element={<p>TURNOS GERENTE</p>} />
        <Route element={<RequireRole roles={['owner']} />}><Route path="/owner" element={<p>OWNER</p>} /></Route>
        <Route element={<RequireRole roles={['employed']} />}><Route path="/barbero" element={<p>BARBERO</p>} /></Route>
      </Route>
    </Routes>, path)

  it.each(['/owner', '/barbero'])('un gerente que abre %s vuelve a su inicio', (path) => {
    useSession.setState({ token: 't', user: { id: 7, role: 'manager', shop_id: 3 } })
    app(path)
    expect(screen.getByText('TURNOS GERENTE')).toBeInTheDocument()
  })
})

describe('cliente: barbería y sucursal', () => {
  const shop = (id, name) => ({ id, name, address: 'Calle 1', phone: null })
  const biz = (id, name, shops) => ({ id, name, branding: { primary_color: null }, shops })
  const NAV = <Route path="/cliente/reservar" element={<p>RESERVAR</p>} />
  const screen_ = () => wrap(<Routes><Route path="/cliente/comercio" element={<ChooseShop />} />{NAV}</Routes>, '/cliente/comercio')

  it('con dos barberías y varias sucursales llega a reservar en la correcta', async () => {
    useSession.setState({ token: 't', user: { role: 'client' } })
    vi.spyOn(api, 'getBusinesses').mockResolvedValue(ok([biz(1, 'Barbería Real', [shop(3, 'Centro'), shop(4, 'Norte')]), biz(2, 'Otra', [shop(9, 'Única'), shop(10, 'Otra 2')])]))
    screen_()
    await userEvent.click(await screen.findByText('Otra'))
    await userEvent.click(await screen.findByText('Otra 2'))
    expect(await screen.findByText('RESERVAR')).toBeInTheDocument()
    expect(useSession.getState().businessId).toBe(2)
    expect(useSession.getState().shopId).toBe(10)
  })

  it('con una sola barbería salta el primer paso y pregunta la sucursal', async () => {
    vi.spyOn(api, 'getBusinesses').mockResolvedValue(ok([biz(1, 'Barbería Real', [shop(3, 'Centro'), shop(4, 'Norte')])]))
    screen_()
    expect(await screen.findByText('Elegí una sucursal.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cambiar de barbería' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByText('Norte'))
    await waitFor(() => expect(useSession.getState().shopId).toBe(4))
  })

  it('con una barbería y una sucursal no pregunta nada', async () => {
    vi.spyOn(api, 'getBusinesses').mockResolvedValue(ok([biz(1, 'Barbería Real', [shop(3, 'Centro')])]))
    screen_()
    expect(await screen.findByText('RESERVAR')).toBeInTheDocument()
    expect(useSession.getState().shopId).toBe(3)
  })
})

describe('owner: turnos de toda la barbería', () => {
  const appt = (id, shop, barber) => ({ id, status: 'confirmed', starts_at: '2026-12-23T11:00:00-03:00', ends_at: '', duration_minutes: 30, barber: { id: 1, name: barber }, client: { id: 2, name: 'Ana' }, shop: { id: shop.id, name: shop.name } })

  it('filtra por sucursal (shop_id) y cada turno muestra a cuál pertenece', async () => {
    useSession.setState({ token: 't', user: { id: 1, role: 'owner', business_id: 1 } })
    const A = { id: 3, name: 'Centro' }; const B = { id: 4, name: 'Norte' }
    vi.spyOn(api, 'getBusiness').mockResolvedValue({ id: 1, name: 'Real', shops: [A, B] })
    const list = vi.spyOn(api, 'getAppointmentList').mockImplementation(async (p) => ok(p.shop_id ? [appt(2, B, 'Luis')] : [appt(1, A, 'Bruno'), appt(2, B, 'Luis')]))
    wrap(<ManagedAppointments role="owner" />)
    const cards = () => screen.queryAllByRole('article').map((c) => c.textContent)
    await waitFor(() => expect(cards()).toHaveLength(2))
    expect(cards()[0]).toMatch(/Bruno.*Centro/)   // cada turno muestra su sucursal
    expect(cards()[1]).toMatch(/Luis.*Norte/)
    await userEvent.selectOptions(await screen.findByLabelText('Sucursal'), '4')
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ shop_id: '4' })))
    await waitFor(() => expect(cards()).toHaveLength(1))
    expect(cards()[0]).toMatch(/Norte/)
  })

  it('un owner sin barbería es llevado al alta', () => {
    useSession.setState({ token: 't', user: { id: 1, role: 'owner', business_id: null } })
    wrap(<Routes><Route path="/owner" element={<ManagedAppointments role="owner" />} /><Route path="/owner/barberia/nueva" element={<p>ALTA</p>} /></Routes>, '/owner')
    expect(screen.getByText('ALTA')).toBeInTheDocument()
  })

  it('el gerente no ve filtro de sucursal y no manda shop_id', async () => {
    useSession.setState({ token: 't', user: { id: 7, role: 'manager', shop_id: 3 } })
    const list = vi.spyOn(api, 'getAppointmentList').mockResolvedValue(ok([appt(1, { id: 3, name: 'Centro' }, 'Bruno')]))
    wrap(<ManagedAppointments role="manager" />)
    expect(await screen.findByText('Bruno', { selector: 'p' })).toBeInTheDocument() // encabezado de grupo
    expect(screen.queryByLabelText('Sucursal')).not.toBeInTheDocument()
    expect(list.mock.calls[0][0]).not.toHaveProperty('shop_id')
  })
})

describe('alta de barbería', () => {
  it('primero la barbería, después de volver a pedir /me la primera sucursal', async () => {
    useSession.setState({ token: 't', user: { id: 1, role: 'owner', business_id: null } })
    const create = vi.spyOn(api, 'createBusiness').mockResolvedValue({ id: 1 })
    vi.spyOn(api, 'fetchMe').mockImplementation(async () => { const u = { id: 1, role: 'owner', business_id: 1 }; useSession.setState({ user: u }); return u })
    const shop = vi.spyOn(api, 'createShop').mockResolvedValue({ id: 3 })
    wrap(<Routes><Route path="/owner/barberia/nueva" element={<CreateBusiness />} /><Route path="/owner" element={<p>TURNOS</p>} /></Routes>, '/owner/barberia/nueva')
    await userEvent.type(screen.getByLabelText('Nombre de la barbería'), 'Barbería Real')
    await userEvent.click(screen.getByRole('button', { name: 'Crear barbería' }))
    expect(create).toHaveBeenCalledWith('Barbería Real')
    expect(await screen.findByText('Abrí tu primera sucursal')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Nombre'), 'Centro')
    await userEvent.click(screen.getByRole('button', { name: 'Abrir sucursal' }))
    expect(shop).toHaveBeenCalledWith({ name: 'Centro', address: null, phone: null })
    expect(await screen.findByText('TURNOS')).toBeInTheDocument()
  })
})

describe('marca del owner', () => {
  const svg = new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' })
  const big = new File([new Uint8Array(3 * 1024 * 1024)], 'logo.png', { type: 'image/png' })
  const png = new File(['x'], 'logo.png', { type: 'image/png' })
  const setup = () => {
    useSession.setState({ token: 't', user: { id: 1, role: 'owner', business_id: 1 } })
    return { save: vi.spyOn(api, 'saveBranding').mockResolvedValue({ id: 1, name: 'Real', branding: { logo_url: 'u', primary_color: '#1f6feb' } }), me: vi.spyOn(api, 'fetchMe').mockResolvedValue({}) }
  }
  const upload = (file) => userEvent.upload(document.querySelector('input[type=file]'), file, { applyAccept: false })

  it.each([['SVG', svg], ['de más de 2 MB', big]])('un logo %s muestra el error y no sube nada', async (_n, file) => {
    const { save } = setup()
    wrap(<Brand />)
    await upload(file)
    expect(await screen.findByText(/PNG, JPG o WebP|2 MB\./, { selector: '.field-error' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar marca' })).toBeDisabled()
    expect(save).not.toHaveBeenCalled()
  })

  it('guardar color y logo manda solo lo que cambió y actualiza la marca aplicada', async () => {
    const { save, me } = setup()
    wrap(<Brand />)
    await upload(png)
    await userEvent.type(screen.getByPlaceholderText('#1f4d3b'), '#1F6FEB')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar marca' }))
    await waitFor(() => expect(save).toHaveBeenCalledWith(1, { logo: png, background: null, primaryColor: '#1f6feb' }))
    await waitFor(() => expect(me).toHaveBeenCalled())
    expect(document.documentElement.style.getPropertyValue('--primary')).toBe('#1f6feb')
  })

  it('un color mal escrito no se envía', async () => {
    const { save } = setup()
    wrap(<Brand />)
    await userEvent.type(screen.getByPlaceholderText('#1f4d3b'), 'azul')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar marca' }))
    expect(await screen.findByText(/#RRGGBB, por ejemplo/)).toBeInTheDocument()
    expect(save).not.toHaveBeenCalled()
  })
})

describe('personal de la sucursal', () => {
  const staff = [{ id: 5, name: 'Bruno', email: 'b@x.com', role: 'employed', is_available: true }]

  it('designar un segundo gerente muestra el error de la API bajo el email', async () => {
    vi.spyOn(api, 'getStaff').mockResolvedValue(staff)
    vi.spyOn(api, 'getShop').mockResolvedValue({ id: 3, name: 'Centro' })
    vi.spyOn(api, 'assignManager').mockRejectedValue({ response: { status: 422, data: { message: 'La sucursal ya tiene un gerente. Quítalo antes de designar otro.' } } })
    wrap(<StaffPage shopId={3} canAssignManager turnosPath="/owner" navigate={() => {}} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Designar gerente' }))
    const dialog = screen.getByRole('dialog', { name: 'Designar gerente' })
    await userEvent.type(within(dialog).getByLabelText('Email del gerente'), 'marta@test.com')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Designar gerente' }))
    expect(await within(dialog).findByText(/ya tiene un gerente/)).toBeInTheDocument()
  })

  it('el gerente no puede designar ni quitar gerente, pero sí sumar barberos', async () => {
    vi.spyOn(api, 'getStaff').mockResolvedValue([{ id: 7, name: 'Marta', email: 'm@x.com', role: 'manager' }, ...staff])
    vi.spyOn(api, 'getShop').mockResolvedValue({ id: 3, name: 'Centro' })
    wrap(<StaffPage shopId={3} canAssignManager={false} turnosPath="/gerente" navigate={() => {}} />)
    expect(await screen.findByText('Marta')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /gerente/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sumar barbero' })).toBeInTheDocument()
  })
})
