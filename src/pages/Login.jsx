import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { login } from '../lib/api'
import { parseError } from '../lib/errors'
import { HOME_BY_ROLE } from '../lib/status'
import { useBrand } from '../store/brand'
import { Alert, Button, Field, Icon, Stripes } from '../components/ui'

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' })
  const [err, setErr] = useState(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const brand = useBrand((s) => s.brand)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true); setErr(null)
    try {
      qc.clear()
      const user = await login(form.email, form.password)
      navigate(HOME_BY_ROLE[user.role] ?? '/', { replace: true })
    } catch (ex) {
      const p = parseError(ex)
      if (p.status === 401 && !Object.keys(p.fields).length) p.general = ['Email o contraseña incorrectos.']
      setErr(p)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="app">
      <main className="content">
        <div className="hero-login">
          <div className="row">
            {brand?.logo_url
              ? <img className="brand-logo" src={brand.logo_url} alt="" />
              : <span className="logo"><Icon name="scissors" size={28} /></span>}
            <strong className="display" style={{ fontSize: 20, fontWeight: 800 }}>{brand?.name || 'Sweet Store'}</strong>
          </div>
          <h1>Tu turno, sin hacer fila</h1>
          <p>Ingresá para reservar y seguir tu espera.</p>
          <Stripes />
        </div>
        <form className="stack" style={{ gap: 14, paddingTop: 8 }} onSubmit={submit} noValidate>
          <Alert messages={err?.general} />
          <Field label="Email" error={err?.fields.email}>
            <input className="input" type="email" autoComplete="email" inputMode="email" placeholder="tu@email.com" value={form.email} onChange={set('email')} aria-invalid={!!err?.fields.email} required />
          </Field>
          <Field label="Contraseña" error={err?.fields.password}>
            <input className="input" type="password" autoComplete="current-password" placeholder="Tu contraseña" value={form.password} onChange={set('password')} aria-invalid={!!err?.fields.password} required />
          </Field>
          <Button type="submit" busy={loading}>Ingresar</Button>
          <Button variant="secondary" to="/registro">Crear cuenta</Button>
        </form>
      </main>
    </div>
  )
}
