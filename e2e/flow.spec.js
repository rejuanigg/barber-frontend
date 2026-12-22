import { test, expect } from '@playwright/test'

// Flujo cliente → barbero contra la API local.
// Variables: E2E_BARBER_EMAIL / E2E_BARBER_PASSWORD / E2E_BARBER_NAME (barbero con horario cargado y turnos activos).
const barber = {
  email: process.env.E2E_BARBER_EMAIL,
  password: process.env.E2E_BARBER_PASSWORD,
  name: process.env.E2E_BARBER_NAME,
}
test.skip(!barber.email, 'Define E2E_BARBER_EMAIL, E2E_BARBER_PASSWORD y E2E_BARBER_NAME')

test('cliente reserva, barbero confirma y el cliente ve el cambio sin recargar', async ({ browser }) => {
  const stamp = Date.now()
  const client = await (await browser.newContext()).newPage()
  await client.goto('/registro')
  await client.getByLabel('Nombre').fill('Cliente E2E')
  await client.getByLabel('Email').fill(`e2e${stamp}@example.com`)
  await client.getByLabel(/^Contraseña/).fill('password123')
  await client.getByLabel('Repetir contraseña').fill('password123')
  await client.getByRole('button', { name: 'Registrarme' }).click()

  // Una barbería con dos sucursales: se elige la sucursal donde atiende el barbero de la prueba.
  await client.getByRole('heading', { name: 'Elegí una sucursal.' }).or(client.getByText('Elegí una sucursal.')).waitFor()
  await client.getByRole('button', { name: /^Sweet Barber(?! Norte)/ }).click()
  await client.waitForURL('**/cliente/reservar')
  // Un día (mañana, +2 o +3) y una hora distintos en cada corrida, para no chocar con turnos de corridas anteriores.
  const offset = 1 + (stamp % 3)
  await client.getByRole('button', { name: 'Hoy' }).waitFor()
  await client.locator('.grid4').first().getByRole('button').nth(offset).click()
  const slots = client.getByRole('group', { name: 'Horas disponibles' }).getByRole('button')
  await slots.nth((stamp % 4) * 6).click()
  await client.getByRole('button', { name: new RegExp(`Reservar con ${barber.name}`) }).click()

  const sheet = client.getByRole('dialog', { name: 'Confirmar reserva' })
  await sheet.getByLabel(/Nota/).fill('E2E')
  await sheet.getByRole('button', { name: 'Confirmar turno' }).click()
  await client.waitForURL('**/cliente')
  await expect(client.locator('.hero .tag')).toHaveText('Pendiente')
  await expect(client.getByText(/Hay \d+ personas? antes que tú|No hay nadie antes que tú/)).toBeVisible()

  // El barbero confirma con 40 min desde el diálogo.
  const b = await (await browser.newContext()).newPage()
  await b.goto('/login')
  await b.getByLabel('Email').fill(barber.email)
  await b.getByLabel('Contraseña').fill(barber.password)
  await b.getByRole('button', { name: 'Ingresar' }).click()
  const day = new Date(Date.now() + offset * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
  await b.getByLabel('Día').fill(day)
  await b.getByRole('button', { name: 'Confirmar', exact: true }).first().click()
  const dialog = b.getByRole('dialog', { name: 'Confirmar turno' })
  await dialog.getByRole('button', { name: 'Sumar 10 minutos' }).click()
  await dialog.getByRole('button', { name: 'Confirmar turno' }).click()

  // Sin recargar: por socket, o por sondeo de 30 s si el socket está caído.
  await expect(client.locator('.hero .tag')).toHaveText('Confirmado', { timeout: 45_000 })
})

test('el gerente cae en /gerente, ve solo su sucursal y no entra a /owner ni /barbero', async ({ page, request }) => {
  const API = process.env.E2E_API_URL || 'http://localhost:8000/api'
  const res = await request.post(`${API}/login`, { data: { email: 'marta@test.com', password: 'password123' }, headers: { Accept: 'application/json' } })
  test.skip(!res.ok(), 'Gerente de prueba no disponible (marta@test.com)')
  await page.goto('/login')
  await page.getByLabel('Email').fill('marta@test.com')
  await page.getByLabel('Contraseña').fill('password123')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.waitForURL('**/gerente')
  for (const path of ['/owner', '/barbero']) {
    await page.goto(path)
    await page.waitForURL('**/gerente')
  }
  // Turnos de la sucursal 1 (otra sucursal): no aparecen en la lista de la gerente de la sucursal 2.
  await expect(page.getByRole('article').filter({ hasText: 'Sweet Barber Norte' })).toHaveCount(0)
})
