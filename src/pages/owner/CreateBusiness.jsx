import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createBusiness, createShop, fetchMe } from '../../lib/api'
import { parseError } from '../../lib/errors'
import { useSession } from '../../store/session'
import { Alert, Button, Field } from '../../components/ui'
import BranchForm from '../../components/BranchForm'

/** Primer ingreso del owner: 1) crear la barbería (solo el nombre), 2) abrir la primera sucursal. */
export default function CreateBusiness() {
  const user = useSession((s) => s.user)
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [opening, setOpening] = useState(false) // paso 2 aunque /me aún no se haya refrescado

  const step2 = opening || !!user.business_id

  const makeBusiness = async (e) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      await createBusiness(name.trim())
      await fetchMe() // recibe business_id (y la marca)
      setOpening(true)
    } catch (ex) { setErr(parseError(ex)) } finally { setBusy(false) }
  }

  const openShop = async (payload) => {
    await createShop(payload)
    navigate('/owner', { replace: true })
  }

  if (step2) {
    return (
      <div className="stack" style={{ gap: 16, paddingTop: 56 }}>
        <h1 style={{ fontSize: 30 }}>Abrí tu primera sucursal</h1>
        <p className="muted">Paso 2 de 2. Después podés abrir más desde “Sucursales”.</p>
        <BranchForm submitLabel="Abrir sucursal" onSubmit={openShop} />
      </div>
    )
  }

  const f = err?.fields ?? {}
  return (
    <form className="stack" style={{ gap: 16, paddingTop: 56 }} onSubmit={makeBusiness} noValidate>
      <h1 style={{ fontSize: 30 }}>Creá tu barbería</h1>
      <p className="muted">Paso 1 de 2. Es el nombre de tu marca; las sucursales vienen después.</p>
      <Alert messages={err?.general} />
      <Field label="Nombre de la barbería" error={f.name}>
        <input className="input" maxLength={100} placeholder="Barbería Real" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!f.name} required />
      </Field>
      <Button type="submit" busy={busy} disabled={!name.trim()}>Crear barbería</Button>
    </form>
  )
}
