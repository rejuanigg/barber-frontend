import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getPrefs, logout, patchPrefs } from '../../lib/api'
import { parseError } from '../../lib/errors'
import { currentSubscription, disablePush, enablePush, loadPushKey } from '../../lib/push'
import { useSession } from '../../store/session'
import { toast } from '../../store/ui'
import { Alert, Button, Card, Field, QueryGate, Switch } from '../../components/ui'
import { ConfirmDialog } from '../../components/BottomSheet'

function DevicePush() {
  const [key, setKey] = useState(undefined) // undefined = cargando, null = no disponible
  const [subscribed, setSubscribed] = useState(false)
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const k = await loadPushKey()
        if (!alive) return
        setKey(k)
        if (k) setSubscribed(!!(await currentSubscription()))
      } catch {
        if (alive) setKey(null)
      }
    })()
    return () => { alive = false }
  }, [])

  // Sin Web Push (servidor o navegador), la opción no se muestra.
  if (!key) return null

  const turnOff = async () => {
    setBusy(true)
    try { await disablePush(); setSubscribed(false); toast('Avisos desactivados en este dispositivo') }
    catch (e) { toast('No se pudo desactivar', parseError(e).general.join(' ')) }
    finally { setBusy(false) }
  }
  const turnOn = async () => {
    try { await enablePush(key) } catch (e) { throw e.response ? e : new Error(e.message) }
    setSubscribed(true); setAsk(false); toast('Avisos activados en este dispositivo')
  }

  return (
    <Card>
      <h3>Avisos con la app cerrada</h3>
      {subscribed
        ? <Button variant="secondary" busy={busy} onClick={turnOff}>Desactivar avisos en este dispositivo</Button>
        : <Button onClick={() => setAsk(true)}>Activar avisos en este dispositivo</Button>}
      <ConfirmDialog open={ask} onClose={() => setAsk(false)} title="Activar avisos"
        body="A continuación el navegador te va a pedir permiso para avisarte aunque la app esté cerrada."
        confirmLabel="Continuar" backLabel="Ahora no" onConfirm={turnOn} />
    </Card>
  )
}

export default function Preferences() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const clear = useSession((s) => s.clear)
  const query = useQuery({ queryKey: ['prefs'], queryFn: getPrefs })
  const data = query.data
  const [phoneDraft, setPhoneDraft] = useState(null)
  const phone = phoneDraft ?? data?.phone ?? ''
  const setPhone = setPhoneDraft
  const [leaving, setLeaving] = useState(false)

  const save = useMutation({
    mutationFn: patchPrefs,
    onSuccess: (d) => { qc.setQueryData(['prefs'], (old) => ({ ...old, ...d })); setPhoneDraft(null) },
  })
  const err = save.isError ? parseError(save.error) : null

  const exit = async () => {
    await logout()
    clear()
    qc.clear()
    navigate('/login', { replace: true })
  }

  const av = data?.available ?? {}
  const hasPhone = Boolean(data?.phone)
  const set = (ch) => (value) => save.mutate({ [ch]: value })
  const note = (ok, needsPhone) => (!ok ? 'No disponible en este servidor.' : needsPhone && !hasPhone ? 'Guardá tu teléfono para activarlo.' : undefined)

  const rows = data && [
    { id: 'email', label: 'Email', on: !!data.email, disabled: false },
    { id: 'push', label: 'Notificaciones del navegador', on: !!data.push, disabled: av.push === false, note: av.push === false ? 'No disponible en este servidor.' : undefined },
    { id: 'whatsapp', label: 'WhatsApp', on: !!data.whatsapp, disabled: !av.whatsapp || (!hasPhone && !data.whatsapp), note: note(av.whatsapp, true) },
    { id: 'sms', label: 'SMS', on: !!data.sms, disabled: !av.sms || (!hasPhone && !data.sms), note: note(av.sms, true) },
  ]

  return (
    <div className="stack">
      <QueryGate query={query} errorText="No pudimos cargar tus preferencias.">
        <Alert messages={err?.general} />
        <Card>
          {rows?.map((r) => (
            <div className="switch-row" key={r.id}>
              <div>
                <span style={{ fontWeight: 600 }}>{r.label}</span>
                {r.note && <p className="hint">{r.note}</p>}
              </div>
              <Switch label={r.label} checked={r.on} disabled={save.isPending || r.disabled} onChange={set(r.id)} />
            </div>
          ))}
        </Card>
        {Object.entries(err?.fields ?? {}).filter(([k]) => k !== 'phone').map(([k, m]) => <Alert key={k} messages={[m]} />)}

        {(av.whatsapp || av.sms) && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); save.mutate({ phone: phone.trim() }) }}>
            <Field label="Teléfono para WhatsApp y SMS" error={err?.fields.phone} hint="Formato internacional, ej. +5491122334455">
              <input className="input" type="tel" inputMode="tel" autoComplete="tel" placeholder="+5491122334455" value={phone} aria-invalid={!!err?.fields.phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <Button type="submit" variant="secondary" busy={save.isPending}>Guardar teléfono</Button>
          </form>
        )}
        <p className="muted">WhatsApp y SMS se usan solo para avisos que no se pueden perder: turno confirmado, corrido, recordatorio, cancelado y “es tu turno”.</p>

        <DevicePush />
        <Button variant="secondary" onClick={() => setLeaving(true)}>Cerrar sesión</Button>
      </QueryGate>
      <ConfirmDialog open={leaving} onClose={() => setLeaving(false)} title="¿Cerrar sesión?" body="Vas a tener que ingresar de nuevo." confirmLabel="Cerrar sesión" tone="danger" onConfirm={exit} />
    </div>
  )
}
