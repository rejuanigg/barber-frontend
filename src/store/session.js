import { create } from 'zustand'
import { useBrand } from './brand'

const TOKEN_KEY = 'barber.token'
const SHOP_KEY = 'barber.shopId'
const BUSINESS_KEY = 'barber.businessId'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
const num = (k) => (localStorage.getItem(k) ? Number(localStorage.getItem(k)) : null)

export const useSession = create((set, get) => ({
  token: getToken(),
  user: null,
  // Barbería y sucursal elegidas por el cliente.
  businessId: num(BUSINESS_KEY),
  shopId: num(SHOP_KEY),
  setToken: (token) => {
    localStorage.setItem(TOKEN_KEY, token)
    set({ token })
  },
  setUser: (user) => set({ user }),
  setPlace: ({ businessId, shopId }) => {
    localStorage.setItem(BUSINESS_KEY, String(businessId))
    localStorage.setItem(SHOP_KEY, String(shopId))
    set({ businessId, shopId })
  },
  clear: () => {
    // El personal deja de ver la marca de su barbería; el cliente conserva la que eligió.
    if (get().user?.role !== 'client') useBrand.getState().reset()
    localStorage.removeItem(TOKEN_KEY)
    set({ token: null, user: null })
  },
}))
