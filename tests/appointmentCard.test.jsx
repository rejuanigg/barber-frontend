import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import AppointmentCard from '../src/components/AppointmentCard'

const base = {
  id: 1, shop_id: 1, status: 'pending',
  starts_at: '2026-12-23T11:00:00-03:00', ends_at: '2026-12-23T11:30:00-03:00',
  duration_minutes: 30, notes: null,
  barber: { id: 3, name: 'Bruno' }, client: { id: 8, name: 'Ana' },
  minutes_until_start: 25, people_ahead: 1,
}
const appt = (o) => ({ ...base, ...o })
const names = () => screen.queryAllByRole('button').map((b) => b.textContent)
const card = (a, role, props) => render(<MemoryRouter><AppointmentCard appt={a} role={role} {...props} /></MemoryRouter>)

describe('barbero', () => {
  it('pendiente: Rechazar y Confirmar; Confirmar abre el diálogo (acción confirm)', async () => {
    const onAction = vi.fn()
    card(appt({}), 'employed', { onAction })
    expect(names()).toEqual(['Rechazar', 'Confirmar'])
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(onAction).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), 'confirm')
  })

  it('confirmado: Iniciar, No se presentó y Cancelar', () => {
    card(appt({ status: 'confirmed' }), 'employed')
    expect(names()).toEqual(['Iniciar', 'No se presentó', 'Cancelar'])
  })

  it('confirmado: Iniciar se deshabilita con otro turno en curso y explica por qué', () => {
    card(appt({ status: 'confirmed' }), 'employed', { barberBusy: true })
    expect(screen.getByRole('button', { name: 'Iniciar' })).toBeDisabled()
    expect(screen.getByText('Finalizá el turno en curso para iniciar este.')).toBeInTheDocument()
  })

  it('en curso: ±10 y Finalizar', async () => {
    const onExtend = vi.fn(); const onShrink = vi.fn(); const onAction = vi.fn()
    card(appt({ status: 'in_progress' }), 'employed', { onExtend, onShrink, onAction })
    expect(names()).toEqual(['−10 min', '+10 min', 'Finalizar'])
    await userEvent.click(screen.getByRole('button', { name: '+10 min' }))
    await userEvent.click(screen.getByRole('button', { name: '−10 min' }))
    await userEvent.click(screen.getByRole('button', { name: 'Finalizar' }))
    expect(onExtend).toHaveBeenCalled(); expect(onShrink).toHaveBeenCalled()
    expect(onAction).toHaveBeenCalledWith(expect.anything(), 'finish')
  })

  it('−10 se deshabilita en 10 min y +10 en 240 min', () => {
    const { unmount } = card(appt({ status: 'in_progress', duration_minutes: 10 }), 'employed')
    expect(screen.getByRole('button', { name: '−10 min' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '+10 min' })).toBeEnabled()
    unmount()
    card(appt({ status: 'in_progress', duration_minutes: 240 }), 'employed')
    expect(screen.getByRole('button', { name: '+10 min' })).toBeDisabled()
  })

  it.each(['completed', 'cancelled', 'no_show'])('%s: sin botones', (status) => {
    card(appt({ status, minutes_until_start: null, people_ahead: null }), 'employed')
    expect(names()).toEqual([])
  })
})

describe('cliente', () => {
  it.each(['pending', 'confirmed'])('%s: solo Cancelar turno', (status) => {
    card(appt({ status }), 'client')
    expect(names()).toEqual(['Cancelar turno'])
  })
  it.each(['in_progress', 'completed', 'cancelled', 'no_show'])('%s: sin botones', (status) => {
    card(appt({ status }), 'client')
    expect(names()).toEqual([])
  })
  it('muestra la etiqueta en español, no el valor técnico', () => {
    card(appt({ status: 'no_show' }), 'client')
    expect(screen.getByText('No se presentó')).toBeInTheDocument()
    expect(screen.queryByText('no_show')).not.toBeInTheDocument()
  })
})

describe('owner: confirma, cancela y ajusta; sin Iniciar ni Finalizar', () => {
  it('pendiente', () => { card(appt({}), 'owner'); expect(names()).toEqual(['Cancelar', 'Confirmar']) })
  it('confirmado', () => { card(appt({ status: 'confirmed' }), 'owner'); expect(names()).toEqual(['Cancelar', 'Ajustar duración']) })
  it('en curso', () => { card(appt({ status: 'in_progress' }), 'owner'); expect(names()).toEqual(['Ajustar duración']) })
  it.each(['completed', 'cancelled', 'no_show'])('%s: sin botones', (status) => {
    card(appt({ status }), 'owner'); expect(names()).toEqual([])
  })
})
