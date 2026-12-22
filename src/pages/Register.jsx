import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { register, login } from '../lib/api'
import { parseError } from '../lib/errors'
import { Alert, Button, Field } from '../components/ui'

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', repeat: '' })
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    // La API pide solo name, email y password: la repetición se valida acá.
    if (form.password !== form.repeat) {
      setErr({ fields: { repeat: 'Las contraseñas no coinciden.' }, general: [] })
      return
    }
    setLoading(true); setErr(null)
    try {
      await register({ name: form.name, email: form.email, password: form.password }) // siempre crea un cliente
      await login(form.email, form.password)
      navigate('/cliente/comercio', { replace: true })
    } catch (ex) {
      setErr(parseError(ex))
    } finally {
      setLoading(false)
    }
  }

  const f = err?.fields ?? {}
  return (
    <div className="app">
      <main className="content">
        <form className="stack" style={{ gap: 16, paddingTop: 40 }} onSubmit={submit} noValidate>
          <h1 style={{ fontSize: 30 }}>Crear cuenta</h1>
          <Alert messages={err?.general} />
          <Field label="Nombre" error={f.name}>
            <input className="input" autoComplete="name" maxLength={100} value={form.name} onChange={set('name')} aria-invalid={!!f.name} required />
          </Field>
          <Field label="Email" error={f.email}>
            <input className="input" type="email" autoComplete="email" inputMode="email" placeholder="tu@email.com" value={form.email} onChange={set('email')} aria-invalid={!!f.email} required />
          </Field>
          <Field label="Contraseña" error={f.password} hint="Mínimo 8 caracteres">
            <input className="input" type="password" autoComplete="new-password" placeholder="Elegí una contraseña" value={form.password} onChange={set('password')} aria-invalid={!!f.password} required />
          </Field>
          <Field label="Repetir contraseña" error={f.repeat}>
            <input className="input" type="password" autoComplete="new-password" placeholder="Repetila" value={form.repeat} onChange={set('repeat')} aria-invalid={!!f.repeat} required />
          </Field>
          <Button type="submit" busy={loading}>Registrarme</Button>
          <Button variant="secondary" to="/login">Ya tengo cuenta</Button>
        </form>
      </main>
    </div>
  )
}
