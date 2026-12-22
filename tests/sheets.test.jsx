import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { BottomSheet, ConfirmDialog, DurationStepper } from '../src/components/BottomSheet'
import AppointmentDialog from '../src/components/AppointmentDialog'

function Harness({ onConfirm }) {
  const [open, setOpen] = useState(false)
  return (
    <MemoryRouter>
      <button onClick={() => setOpen(true)}>Abrir</button>
      <ConfirmDialog open={open} onClose={() => setOpen(false)} title="¿Cancelar?" confirmLabel="Sí, cancelar" onConfirm={onConfirm} tone="danger" />
    </MemoryRouter>
  )
}

describe('hoja inferior', () => {
  it('es un diálogo modal con título, atrapa el foco, cierra con Escape y devuelve el foco', async () => {
    render(<Harness onConfirm={vi.fn()} />)
    const opener = screen.getByRole('button', { name: 'Abrir' })
    await userEvent.click(opener)
    const dialog = screen.getByRole('dialog', { name: '¿Cancelar?' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    // Tab y Shift+Tab no salen de la hoja
    await userEvent.tab(); await userEvent.tab(); await userEvent.tab()
    expect(dialog.contains(document.activeElement)).toBe(true)
    await userEvent.tab({ shift: true }); await userEvent.tab({ shift: true })
    expect(dialog.contains(document.activeElement)).toBe(true)
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('mientras se envía deshabilita los botones y muestra el progreso; Escape no cierra', async () => {
    let finish
    render(<Harness onConfirm={() => new Promise((r) => { finish = r })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sí, cancelar' }))
    expect(screen.getByRole('button', { name: 'Procesando…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Volver' })).toBeDisabled()
    await userEvent.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    finish()
  })

  it('si la acción falla, explica el error dentro de la hoja y queda abierta', async () => {
    const err = { response: { status: 422, data: { message: 'Transición inválida.' } } }
    render(<Harness onConfirm={() => Promise.reject(err)} />)
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sí, cancelar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Transición inválida.')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('cerrada no renderiza nada', () => {
    render(<BottomSheet open={false} onClose={() => {}} title="x" />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('selector de duración', () => {
  it('suma y resta de a 10 y respeta 10–240', async () => {
    function S({ start }) { const [v, setV] = useState(start); return <DurationStepper value={v} onChange={setV} /> }
    const { unmount } = render(<S start={30} />)
    await userEvent.click(screen.getByRole('button', { name: 'Sumar 10 minutos' }))
    expect(screen.getByText('40 min')).toBeInTheDocument()
    unmount()
    render(<S start={10} />)
    expect(screen.getByRole('button', { name: 'Restar 10 minutos' })).toBeDisabled()
  })
})

describe('diálogo de turno', () => {
  const appt = { id: 5, status: 'pending', starts_at: '2026-12-23T17:10:00-03:00', ends_at: '', duration_minutes: 30, barber: { id: 2, name: 'Martín' }, client: { id: 9, name: 'Julián' } }

  it('Confirmar: el texto sale del turno y envía la duración elegida (30 por defecto, pasos de 10)', async () => {
    const actions = { run: vi.fn().mockResolvedValue(), setTo: vi.fn() }
    const onClose = vi.fn()
    render(<AppointmentDialog target={{ appt, key: 'confirm' }} role="owner" actions={actions} onClose={onClose} />)
    expect(screen.getByRole('dialog', { name: 'Confirmar turno' })).toBeInTheDocument()
    expect(screen.getByText(/Julián · 17:10/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sumar 10 minutos' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar turno' }))
    await waitFor(() => expect(actions.run).toHaveBeenCalledWith(appt, 'confirm', 40))
    expect(onClose).toHaveBeenCalled()
  })

  it('Ajustar duración parte de la duración actual y envía el total', async () => {
    const actions = { run: vi.fn(), setTo: vi.fn().mockResolvedValue() }
    render(<AppointmentDialog target={{ appt: { ...appt, status: 'confirmed', duration_minutes: 40 }, key: 'duration' }} role="owner" actions={actions} onClose={() => {}} />)
    expect(screen.getByText('40 min')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Restar 10 minutos' }))
    await userEvent.click(screen.getByRole('button', { name: 'Guardar duración' }))
    await waitFor(() => expect(actions.setTo).toHaveBeenCalledWith(expect.objectContaining({ id: 5 }), 30))
  })

  it('el cliente cancela con textos propios y botón para conservar', async () => {
    const onClientCancel = vi.fn().mockResolvedValue()
    render(<AppointmentDialog target={{ appt: { ...appt, status: 'confirmed' }, key: 'cancel' }} role="client" onClientCancel={onClientCancel} onClose={() => {}} />)
    expect(screen.getByRole('dialog', { name: '¿Cancelar tu turno?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Conservar turno' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sí, cancelar turno' }))
    await waitFor(() => expect(onClientCancel).toHaveBeenCalled())
  })

  it('sin turno no muestra nada', () => {
    render(<AppointmentDialog target={null} role="owner" onClose={() => {}} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
