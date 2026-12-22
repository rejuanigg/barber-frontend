import { useState } from 'react'
import { Alert, Button, Field } from './ui'
import { parseError } from '../lib/errors'

/** Nombre, dirección y teléfono de una sucursal. `onSubmit` es async; los 422 se muestran por campo. */
export default function BranchForm({ initial = {}, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState({ name: initial.name ?? '', address: initial.address ?? '', phone: initial.phone ?? '' })
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try { await onSubmit({ name: form.name.trim(), address: form.address.trim() || null, phone: form.phone.trim() || null }) }
    catch (ex) { setErr(parseError(ex)) } finally { setBusy(false) }
  }
  const f = err?.fields ?? {}

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <Alert messages={err?.general} />
      <Field label="Nombre" error={f.name}><input className="input" maxLength={100} value={form.name} onChange={set('name')} aria-invalid={!!f.name} required /></Field>
      <Field label="Dirección (opcional)" error={f.address}><input className="input" maxLength={255} placeholder="Calle y número" value={form.address} onChange={set('address')} aria-invalid={!!f.address} /></Field>
      <Field label="Teléfono (opcional)" error={f.phone}><input className="input" type="tel" maxLength={30} placeholder="+5491122334455" value={form.phone} onChange={set('phone')} aria-invalid={!!f.phone} /></Field>
      <Button type="submit" busy={busy} disabled={!form.name.trim()}>{submitLabel}</Button>
      {onCancel && <Button variant="secondary" disabled={busy} onClick={onCancel}>Volver</Button>}
    </form>
  )
}
