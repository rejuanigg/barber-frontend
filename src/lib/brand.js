// Marca de la barbería: de un color principal se derivan los tokens del diseño,
// cuidando el contraste porque el color lo elige el dueño.

const HEX = /^#[0-9a-f]{6}$/i
export const isHex = (v) => typeof v === 'string' && HEX.test(v)

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (c) => `#${c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')}`

/** Mezcla a (1-t) y b (t). */
export function mix(a, b, t) {
  const [x, y] = [rgb(a), rgb(b)]
  return toHex(x.map((v, i) => v * (1 - t) + y[i] * t))
}

export function lum(hex) {
  const [r, g, b] = rgb(hex).map((v) => v / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

const DARK_TEXT = '#14251e'
/** Color de texto (blanco u oscuro) con más contraste sobre `hex`. */
export const onColor = (hex) => (contrast(hex, '#ffffff') >= contrast(hex, DARK_TEXT) ? '#ffffff' : DARK_TEXT)

/** Oscurece `hex` hasta que se lea (≥ 4.5:1) sobre todos los fondos dados. */
function readableOn(hex, backgrounds) {
  let c = hex
  for (let i = 0; i < 25 && backgrounds.some((bg) => contrast(c, bg) < 4.5); i++) c = mix(c, '#000000', 0.1)
  return c
}

/** Variables CSS que se pisan para vestir la app con la marca. Los colores de estado, dorado y bordó no se tocan. */
export function deriveTheme(primary) {
  const on = onColor(primary)
  const soft = mix(primary, '#ffffff', 0.88)
  const text = readableOn(primary, ['#ffffff', soft])
  const muted = [0.25, 0.15, 0].map((t) => mix(on, primary, t)).find((c) => contrast(c, primary) >= 4.5) ?? on
  return {
    '--primary': primary,
    '--primary-dark': mix(primary, '#000000', 0.3),
    '--primary-soft': soft,
    '--primary-soft-text': text,
    '--primary-text': text,
    '--on-primary': on,
    '--on-primary-muted': muted,
    '--on-primary-line': mix(on, primary, 0.65),
    '--hero-number': contrast('#f0cd72', primary) >= 3 ? '#f0cd72' : on,
  }
}

/** Cloudinary: pide una versión liviana insertando transformaciones después de /upload/. */
export function lite(url, width = 800) {
  if (!url || !url.includes('/upload/')) return url
  return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width}/`)
}

export const LOGO_MAX = 2 * 1024 * 1024
export const BACKGROUND_MAX = 5 * 1024 * 1024
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']

/** Valida una imagen antes de subirla (la API rechaza SVG, PDF y archivos grandes). */
export function validateImage(file, kind) {
  if (!file) return null
  if (!IMAGE_TYPES.includes(file.type)) return 'Usá una imagen PNG, JPG o WebP (no SVG ni PDF).'
  const max = kind === 'logo' ? LOGO_MAX : BACKGROUND_MAX
  if (file.size > max) return `La imagen pesa demasiado: máximo ${max / 1024 / 1024} MB.`
  return null
}
