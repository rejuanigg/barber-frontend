import { create } from 'zustand'

let nextId = 1

export const useUi = create((set) => ({
  toasts: [],
  // true cuando el WebSocket está conectado; si no, las pantallas sondean cada 30 s.
  live: false,
  setLive: (live) => set({ live }),
  toast: (title, body, kind = 'info') => {
    const id = nextId++
    set((s) => ({ toasts: [...s.toasts, { id, title, body, kind }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 6000)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export const toast = (...args) => useUi.getState().toast(...args)
