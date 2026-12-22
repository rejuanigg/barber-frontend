import { test, expect } from '@playwright/test'

// Recorre cada pantalla de los tres roles a 360 px y exige que no haya desplazamiento horizontal.
// Requiere la API local y los usuarios de prueba (contraseña password123).
const API = process.env.E2E_API_URL || 'http://localhost:8000/api'
const USERS = {
  client: { email: 'ana@test.com', routes: ['/cliente', '/cliente/reservar', '/cliente/historial', '/avisos', '/avisos/preferencias'] },
  employed: { email: 'bruno@test.com', routes: ['/barbero', '/barbero/horario', '/barbero/historial', '/avisos', '/avisos/preferencias'] },
  owner: { email: 'owner@test.com', routes: ['/owner', '/owner/sucursales', '/owner/sucursales/1', '/owner/marca', '/avisos', '/avisos/preferencias'] },
  manager: { email: 'marta@test.com', routes: ['/gerente', '/gerente/personal', '/gerente/sucursal', '/avisos', '/avisos/preferencias'] },
}

test.use({ viewport: { width: 360, height: 740 } })

for (const [role, { email, routes }] of Object.entries(USERS)) {
  test(`${role}: sin desplazamiento horizontal a 360 px`, async ({ page, request }) => {
    const res = await request.post(`${API}/login`, { data: { email, password: 'password123' }, headers: { Accept: 'application/json' } })
    test.skip(!res.ok(), 'Usuarios de prueba no disponibles')
    const { token } = await res.json()
    await page.addInitScript(([t]) => { localStorage.setItem('barber.token', t); localStorage.setItem('barber.shopId', '1'); localStorage.setItem('barber.businessId', '1') }, [token])

    for (const route of routes) {
      await page.goto(route)
      await page.locator('.app').waitFor()
      await page.waitForLoadState('networkidle')
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, `${route} desborda ${overflow}px`).toBeLessThanOrEqual(0)
      // Todo lo táctil mide al menos 44 px.
      const small = await page.evaluate(() => [...document.querySelectorAll('button, a.btn, a.nav-item, input, select')]
        .filter((el) => el.offsetParent !== null && el.type !== 'hidden')
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.height < 43.5 || r.width < 43.5)
        .map(({ el }) => `${el.tagName}.${el.className}:${(el.textContent || el.getAttribute('aria-label') || '').slice(0, 20)}`))
      expect(small, `${route}: elementos táctiles chicos`).toEqual([])
    }
  })
}
