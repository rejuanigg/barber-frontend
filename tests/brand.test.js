import { contrast, deriveTheme, lite, mix, onColor, validateImage } from '../src/lib/brand'
import { paint } from '../src/store/brand'
import { actionsFor, HOME_BY_ROLE } from '../src/lib/status'

describe('contraste de la marca', () => {
  it('el texto de la cabecera es legible con un color muy claro y uno muy oscuro', () => {
    for (const color of ['#ffffff', '#000000', '#f5f5dc', '#ffd700', '#1f6feb', '#8c2f39']) {
      const t = deriveTheme(color)
      expect(contrast(t['--on-primary'], color), `texto sobre ${color}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t['--on-primary-muted'], color), `texto secundario sobre ${color}`).toBeGreaterThanOrEqual(4.5)
      // El texto de color de marca sobre blanco y sobre el fondo suave también se lee
      expect(contrast(t['--primary-text'], '#ffffff'), `texto de marca sobre blanco con ${color}`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(t['--primary-text'], t['--primary-soft']), `texto de marca sobre fondo suave con ${color}`).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('#ffffff lleva texto oscuro y #000000 texto blanco', () => {
    expect(onColor('#ffffff')).toBe('#14251e')
    expect(onColor('#000000')).toBe('#ffffff')
  })
  it('mezcla y oscurece', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(deriveTheme('#1f6feb')['--primary-dark']).toBe(mix('#1f6feb', '#000000', 0.3))
  })
  it('paint escribe y quita las variables (volver al diseño por defecto)', () => {
    paint({ primary_color: '#1f6feb', background_url: 'https://res.cloudinary.com/x/image/upload/v1/fondo.jpg' })
    const root = document.documentElement.style
    expect(root.getPropertyValue('--primary')).toBe('#1f6feb')
    expect(root.getPropertyValue('--brand-bg')).toContain('f_auto,q_auto')
    paint(null)
    expect(root.getPropertyValue('--primary')).toBe('')
    expect(root.getPropertyValue('--brand-bg')).toBe('')
  })
  it('lite agrega transformaciones solo a URLs de Cloudinary', () => {
    expect(lite('https://res.cloudinary.com/x/image/upload/v1/a.png', 400)).toContain('/upload/f_auto,q_auto,w_400/')
    expect(lite('https://otro.com/a.png')).toBe('https://otro.com/a.png')
  })
})

describe('validación de imágenes antes de subir', () => {
  const file = (type, size) => ({ type, size })
  it('rechaza SVG y PDF', () => {
    expect(validateImage(file('image/svg+xml', 100), 'logo')).toMatch(/PNG, JPG o WebP/)
    expect(validateImage(file('application/pdf', 100), 'background')).toMatch(/PNG, JPG o WebP/)
  })
  it('logo: máximo 2 MB; fondo: máximo 5 MB', () => {
    expect(validateImage(file('image/png', 3 * 1024 * 1024), 'logo')).toMatch(/2 MB/)
    expect(validateImage(file('image/png', 3 * 1024 * 1024), 'background')).toBeNull()
    expect(validateImage(file('image/webp', 6 * 1024 * 1024), 'background')).toMatch(/5 MB/)
    expect(validateImage(file('image/jpeg', 1024), 'logo')).toBeNull()
  })
})

describe('gerente', () => {
  it('cae en /gerente', () => expect(HOME_BY_ROLE.manager).toBe('/gerente'))
  it('tiene las mismas acciones que el owner: confirma, cancela y ajusta; sin Iniciar ni Finalizar', () => {
    for (const status of ['pending', 'confirmed', 'in_progress', 'completed']) {
      const a = { status, duration_minutes: 30 }
      expect(actionsFor(a, 'manager').buttons.map((b) => b.key)).toEqual(actionsFor(a, 'owner').buttons.map((b) => b.key))
    }
  })
})
