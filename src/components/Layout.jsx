import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useSession } from '../store/session'
import { getNotifications, getShop } from '../lib/api'
import { useRealtime, usePollInterval } from '../hooks/useRealtime'
import { useBrandSync } from '../hooks/useBrandSync'
import { useBrand } from '../store/brand'
import { useUi } from '../store/ui'
import { realtimeConfigured } from '../lib/echo'
import { fmtDayCompact } from '../lib/time'
import { Icon, OfflineBanner } from './ui'

const NAV = {
  client: [
    { to: '/cliente/reservar', label: 'Reservar', icon: 'book' },
    { to: '/cliente', label: 'Mi turno', icon: 'clock', end: true },
    { to: '/cliente/historial', label: 'Historial', icon: 'history' },
    { to: '/avisos', label: 'Avisos', icon: 'bell', end: true },
  ],
  employed: [
    { to: '/barbero', label: 'Cola', icon: 'queue', end: true },
    { to: '/barbero/horario', label: 'Horario', icon: 'calendar' },
    { to: '/barbero/historial', label: 'Historial', icon: 'history' },
    { to: '/avisos', label: 'Avisos', icon: 'bell', end: true },
  ],
  manager: [
    { to: '/gerente', label: 'Turnos', icon: 'calendarCheck', end: true },
    { to: '/gerente/personal', label: 'Personal', icon: 'people' },
    { to: '/gerente/sucursal', label: 'Sucursal', icon: 'store' },
    { to: '/avisos', label: 'Avisos', icon: 'bell', end: true },
  ],
  owner: [
    { to: '/owner', label: 'Turnos', icon: 'calendarCheck', end: true },
    { to: '/owner/sucursales', label: 'Sucursales', icon: 'store' },
    { to: '/owner/marca', label: 'Marca', icon: 'palette' },
    { to: '/avisos', label: 'Avisos', icon: 'bell', end: true },
  ],
}

// Pantallas sin encabezado ni navegación (flujos de una sola vez).
const BARE = ['/cliente/comercio', '/owner/barberia/nueva']

function useUnread() {
  const poll = usePollInterval()
  const { data } = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => getNotifications({ unread: 1 }),
    refetchInterval: poll,
  })
  return data?.unread_count ?? 0
}

function headerFor(pathname, { user, shopName, brandName, unread }) {
  const first = user.name?.split(' ')[0]
  const map = {
    '/cliente': [`Hola, ${first}`, 'Mi turno'],
    '/cliente/reservar': [shopName, 'Reservar turno'],
    '/cliente/historial': ['Turnos pasados', 'Historial'],
    '/avisos': [unread ? `${unread} sin leer` : 'Todo al día', 'Avisos'],
    '/avisos/preferencias': ['Notificaciones', 'Preferencias'],
    '/barbero': [`${first} · ${fmtDayCompact(new Date().toISOString())}`, 'Cola del día'],
    '/barbero/horario': ['Semana', 'Mi horario'],
    '/barbero/historial': ['Turnos pasados', 'Historial'],
    '/owner': [brandName, 'Turnos'],
    '/owner/sucursales': [brandName, 'Sucursales'],
    '/owner/marca': [brandName, 'Marca'],
    '/gerente': [shopName, 'Turnos'],
    '/gerente/personal': [shopName, 'Personal'],
    '/gerente/sucursal': [shopName, 'Mi sucursal'],
  }
  if (/^\/owner\/sucursales\/\d+$/.test(pathname)) return [brandName, 'Personal']
  return map[pathname] ?? ['', 'Sweet Store']
}

export default function Layout() {
  useRealtime()
  const user = useSession((s) => s.user)
  // Sucursal de referencia: la elegida (cliente) o la propia (gerente y barbero). El owner no tiene una.
  const shopId = useSession((s) => (s.user?.role === 'client' ? s.shopId : s.user?.shop_id))
  const brand = useBrand((s) => s.brand)
  useBrandSync()
  const live = useUi((s) => s.live)
  const { pathname } = useLocation()
  const unread = useUnread()
  const { data: shop } = useQuery({ queryKey: ['shop', shopId], queryFn: () => getShop(shopId), enabled: !!shopId })

  // El banner aparece unos segundos después de perder el socket para no parpadear al cargar.
  const [grace, setGrace] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setGrace(true), 4000)
    return () => clearTimeout(t)
  }, [])
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  const bare = BARE.includes(pathname)
  const [kicker, title] = headerFor(pathname, { user, shopName: shop?.name ?? '', brandName: brand?.name ?? '', unread })
  const offline = (!live && grace && realtimeConfigured()) || !online

  return (
    <div className="app">
      {!bare && (
        <header className="header">
          <div className="header-brand">
            {brand?.logo_url && <img className="brand-logo" src={brand.logo_url} alt={brand.name} />}
            <div>
              <p>{kicker}</p>
              <h1>{title}</h1>
            </div>
          </div>
          <div className="header-actions">
            <NavLink to="/avisos" className="bell" aria-label={unread ? `Avisos, ${unread} sin leer` : 'Avisos'}>
              <Icon name="bell" />
              {unread > 0 && <span className="bell-count" data-testid="unread-count">{unread > 99 ? '99+' : unread}</span>}
            </NavLink>
            <NavLink to="/avisos/preferencias" className="bell" aria-label="Preferencias">
              <Icon name="user" />
            </NavLink>
          </div>
        </header>
      )}
      <main className="content">
        <OfflineBanner show={offline && !bare} />
        <Outlet />
      </main>
      {!bare && (
        <nav className="bottom-nav" aria-label="Principal">
          {(NAV[user.role] ?? []).map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className="nav-item">
              <span className="pill"><Icon name={i.icon} /></span>
              {i.label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
