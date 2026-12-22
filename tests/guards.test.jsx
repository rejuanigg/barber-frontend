import { render, screen } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { RequireAuth, RequireRole } from '../src/components/Guards'
import { useSession } from '../src/store/session'

function app(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>LOGIN</p>} />
        <Route element={<RequireAuth />}>
          <Route path="/cliente" element={<p>HOME CLIENTE</p>} />
          <Route element={<RequireRole roles={['employed', 'manager']} />}>
            <Route path="/barbero" element={<p>COLA BARBERO</p>} />
          </Route>
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => useSession.setState({ token: null, user: null }))

test('sin sesión va al login', () => {
  app('/barbero')
  expect(screen.getByText('LOGIN')).toBeInTheDocument()
})

test('un cliente que escribe la URL del barbero es redirigido a su inicio', () => {
  useSession.setState({ token: 't', user: { id: 1, role: 'client' } })
  app('/barbero')
  expect(screen.getByText('HOME CLIENTE')).toBeInTheDocument()
  expect(screen.queryByText('COLA BARBERO')).not.toBeInTheDocument()
})

test('el barbero entra a su pantalla', () => {
  useSession.setState({ token: 't', user: { id: 2, role: 'employed' } })
  app('/barbero')
  expect(screen.getByText('COLA BARBERO')).toBeInTheDocument()
})
