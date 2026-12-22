import { useState } from 'react'
import { BottomSheet } from './BottomSheet'
import { Button, Field } from './ui'
import { parseError } from '../lib/errors'

/** Hoja con un email. El error 422 (del campo o de una regla de negocio) va bajo el email. */
export default function EmailSheet({ open, onClose, title, intro, label = 'Email', submitLabel, icon = 'people', onSubmit }) {
  if (!open) return null
  return <Inner onClose={onClose} title={title} intro={intro} label={label} submitLabel={submitLabel} icon={icon} onSubmit={onSubmit} />
}

function Inner({ onClose, title, intro, label, submitLabel, icon, onSubmit }) {
  const [email, setEmail] = useState('')
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setErr(null)
    try { await onSubmit(email.trim()) } catch (ex) { setErr(parseError(ex)) } finally { setBusy(false) }
  }
  const msg = err && (err.fields.email ?? [...err.general, ...Object.values(err.fields)].join(' '))

  return (
    <BottomSheet open onClose={onClose} title={title} icon={icon} locked={busy}>
      {intro && <p className="muted">{intro}</p>}
      <form className="stack" onSubmit={submit} noValidate>
        <Field label={label} error={msg}>
          <input className="input" type="email" inputMode="email" value={email} aria-invalid={!!msg} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Button type="submit" busy={busy} disabled={!email.trim()}>{submitLabel}</Button>
        <Button variant="secondary" disabled={busy} onClick={onClose}>Volver</Button>
      </form>
    </BottomSheet>
  )
}
