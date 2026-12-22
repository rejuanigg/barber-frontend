import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useSession } from '../store/session'
import { fetchMe } from '../lib/api'
import { HOME_BY_ROLE } from '../lib/status'
import { Skeleton } from './ui'

/** Exige sesión; si hay token pero aún no usuario, lo carga con /me. */
export function RequireAuth() {
  const token = useSession((s) => s.token)
  const user = useSession((s) => s.user)
  const location = useLocation()

  useEffect(() => {
    if (token && !user) fetchMe().catch(() => {})
  }, [token, user])

  if (!token) return <Navigate to="/login" replace state={{ from: location }} />
  if (!user) return <div className="app"><main className="content"><p className="sr-only" role="status">Cargando tu sesión…</p><Skeleton count={2} /></main></div>
  return <Outlet />
}

/** Bloquea pantallas de otros roles (la API igual las rechaza). */
export function RequireRole({ roles }) {
  const user = useSession((s) => s.user)
  if (!roles.includes(user.role)) return <Navigate to={HOME_BY_ROLE[user.role] ?? '/login'} replace />
  return <Outlet />
}

/** Redirige al inicio del rol si ya hay sesión (login / registro). */
export function PublicOnly() {
  const token = useSession((s) => s.token)
  const user = useSession((s) => s.user)
  if (token && user) return <Navigate to={HOME_BY_ROLE[user.role] ?? '/'} replace />
  return <Outlet />
}

export function HomeRedirect() {
  const user = useSession((s) => s.user)
  return <Navigate to={user ? HOME_BY_ROLE[user.role] : '/login'} replace />
}
