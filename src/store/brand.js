import { create } from 'zustand'
import { deriveTheme, isHex, lite } from '../lib/brand'

const KEY = 'barber.brand'
const VARS = ['--primary', '--primary-dark', '--primary-soft', '--primary-soft-text', '--primary-text', '--on-primary', '--on-primary-muted', '--on-primary-line', '--hero-number', '--brand-bg']

/** Escribe la marca en el documento (variables CSS y fondo); sin marca vuelve al diseño por defecto. */
export function paint(brand) {
  const root = document.documentElement.style
  VARS.forEach((v) => root.removeProperty(v))
  if (!brand) return
  if (isHex(brand.primary_color)) Object.entries(deriveTheme(brand.primary_color)).forEach(([k, v]) => root.setProperty(k, v))
  if (brand.background_url) root.setProperty('--brand-bg', `url("${lite(brand.background_url, 1200)}")`)
}

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }

export const useBrand = create((set) => ({
  // { name, logo_url, background_url, primary_color } o null (diseño por defecto)
  brand: read(),
  apply: (brand) => {
    const next = brand ? { name: brand.name ?? '', logo_url: brand.logo_url ?? null, background_url: brand.background_url ?? null, primary_color: brand.primary_color ?? null } : null
    paint(next)
    if (next) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY)
    set({ brand: next })
  },
  reset: () => { paint(null); localStorage.removeItem(KEY); set({ brand: null }) },
}))

/** Usa la última marca guardada al arrancar para evitar el parpadeo del verde por defecto. */
export const paintStoredBrand = () => paint(useBrand.getState().brand)

/** `branding` de una barbería (GET /businesses) + su nombre → marca. */
export const brandOf = (business) => (business ? { name: business.name, ...(business.branding ?? {}) } : null)
