import axios from 'axios'
import { useSession } from '../store/session'
import { toast } from '../store/ui'

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

export const api = axios.create({
  baseURL: API_URL,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = useSession.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const status = err.response?.status
    const isLogin = err.config?.url?.endsWith('/login')
    if (status === 401 && !isLogin) {
      // El router (guardas) redirige al login al quedar sin token.
      useSession.getState().clear()
    } else if (status === 403) {
      toast('No autorizado', 'No tienes permiso para hacer eso.', 'error')
    }
    return Promise.reject(err)
  },
)

export const unwrap = (r) => r.data.data ?? r.data

// --- Sesión
export async function login(email, password) {
  const { data } = await api.post('/login', { email, password })
  useSession.getState().setToken(data.token)
  return fetchMe()
}
export const register = (payload) => api.post('/register', payload).then(unwrap)
export async function fetchMe() {
  const user = await api.get('/me').then(unwrap)
  useSession.getState().setUser(user)
  return user
}
export const logout = () => api.post('/logout').catch(() => {})

// --- Barberías y sucursales (lectura pública)
export const getBusinesses = (params) => api.get('/businesses', { params }).then((r) => r.data)
export const getBusiness = (id) => api.get(`/businesses/${id}`).then(unwrap)
export const getShop = (id) => api.get(`/shops/${id}`).then(unwrap)
export const getBarbers = (shopId) => api.get(`/shops/${shopId}/barbers`).then((r) => r.data.data)
export const getAvailableBarbers = (shopId, at, duration = 30) =>
  api.get(`/shops/${shopId}/barbers/available`, { params: { at, duration } }).then((r) => r.data.data)

// --- Owner: barbería, sucursales y personal
export const createBusiness = (name) => api.post('/businesses', { name }).then(unwrap)
export const updateBusiness = (id, name) => api.patch(`/businesses/${id}`, { name }).then(unwrap)
export const createShop = (payload) => api.post('/shops', payload).then(unwrap) // exige barbería creada
export const updateShop = (id, payload) => api.patch(`/shops/${id}`, payload).then(unwrap)
export const deleteShop = (id) => api.delete(`/shops/${id}`)
export const getStaff = (shopId) => api.get(`/shops/${shopId}/staff`).then((r) => r.data.data)
export const addBarber = (shopId, email) => api.post(`/shops/${shopId}/barbers`, { email }).then(unwrap)
export const removeBarber = (shopId, userId) => api.delete(`/shops/${shopId}/barbers/${userId}`)
export const assignManager = (shopId, email) => api.post(`/shops/${shopId}/manager`, { email }).then(unwrap)
export const removeManager = (shopId) => api.delete(`/shops/${shopId}/manager`)

/** Marca: solo viajan los campos que cambian. primaryColor '' borra el color. Sin Content-Type a mano. */
export function saveBranding(businessId, { logo, background, primaryColor }) {
  const form = new FormData()
  if (logo) form.append('logo', logo)
  if (background) form.append('background', background)
  if (primaryColor !== undefined) form.append('primary_color', primaryColor ?? '')
  return api.post(`/businesses/${businessId}/branding`, form).then(unwrap)
}
export const removeBrandingAsset = (businessId, asset) => api.delete(`/businesses/${businessId}/branding/${asset}`).then(unwrap)

// --- Turnos
export const getAppointments = (params) => api.get('/appointments', { params }).then((r) => r.data)

/** Junta todas las páginas de una lista paginada de Laravel ({ data, meta }). Tope de seguridad: 25 páginas. */
export async function fetchAllPages(fetchPage, params = {}, maxPages = 25) {
  const first = await fetchPage({ ...params, page: 1 })
  const data = [...first.data]
  const last = Math.min(first.meta?.last_page ?? 1, maxPages)
  for (let page = 2; page <= last; page++) data.push(...(await fetchPage({ ...params, page })).data)
  return { ...first, data }
}

/** Colas y turnos activos: todas las páginas (no se cortan en 20). Con `page` explícito, solo esa. */
export const getAppointmentList = (params) => (params.page ? getAppointments(params) : fetchAllPages(getAppointments, params))
export const createAppointment = (payload) => api.post('/appointments', payload).then(unwrap)
export const cancelAppointment = (id) => api.patch(`/appointments/${id}/cancel`).then(unwrap)
export const setStatus = (id, body) => api.patch(`/appointments/${id}/status`, body).then(unwrap)
export const setDuration = (id, body) => api.patch(`/appointments/${id}/duration`, body).then(unwrap)

// --- Barbero
export const getSchedule = () => api.get('/barber/schedule').then(unwrap)
export const putSchedule = (schedules) => api.put('/barber/schedule', { schedules }).then(unwrap)
export const setAvailability = (is_available) => api.patch('/barber/availability', { is_available }).then(unwrap)

// --- Avisos
export const getNotifications = (params) => api.get('/notifications', { params }).then((r) => r.data)
export const markRead = (id) => api.patch(`/notifications/${id}/read`)
export const markAllRead = () => api.post('/notifications/read-all')
export const getPrefs = () => api.get('/notification-preferences').then((r) => r.data.data ?? r.data)
export const patchPrefs = (body) => api.patch('/notification-preferences', body).then((r) => r.data.data ?? r.data)
export const getPushKey = () => api.get('/push/public-key').then((r) => r.data.public_key)
export const postPushSub = (body) => api.post('/push-subscriptions', body)
export const deletePushSub = (endpoint) => api.delete('/push-subscriptions', { data: { endpoint } })
