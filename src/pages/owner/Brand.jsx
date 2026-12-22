import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { fetchMe, removeBrandingAsset, saveBranding } from '../../lib/api'
import { parseError } from '../../lib/errors'
import { deriveTheme, isHex, validateImage } from '../../lib/brand'
import { brandOf, useBrand } from '../../store/brand'
import { useSession } from '../../store/session'
import { toast } from '../../store/ui'
import { Alert, Button, Card, Field, Icon } from '../../components/ui'

const DEFAULT_COLOR = '#1f4d3b'

/** Vista previa del encabezado con el logo y el color elegidos, antes de guardar. */
function Preview({ name, logo, color }) {
  const theme = isHex(color) ? deriveTheme(color) : {}
  return (
    <div className="brand-preview" style={theme} aria-label="Vista previa">
      <div className="header">
        <div className="header-brand">
          {logo && <img className="brand-logo" src={logo} alt={name} />}
          <div><p>{name || 'Tu barbería'}</p><h1>Mi turno</h1></div>
        </div>
        <span className="bell" aria-hidden="true"><Icon name="bell" /></span>
      </div>
      <div className="card" style={{ margin: 12, flexDirection: 'row', alignItems: 'center' }}>
        <button type="button" tabIndex={-1} className="btn btn-primary" style={{ flex: 1 }}>Confirmar turno</button>
        <span className="tag tag-confirmed">Confirmado</span>
      </div>
    </div>
  )
}

export default function Brand() {
  const user = useSession((s) => s.user)
  const current = useBrand((s) => s.brand)
  const apply = useBrand((s) => s.apply)
  const qc = useQueryClient()
  // null = sin tocar: sigue a la marca guardada, que puede llegar después de montar la pantalla.
  const [draft, setColor] = useState(null)
  const color = draft ?? current?.primary_color ?? ''
  const [logo, setLogo] = useState(null)
  const [background, setBackground] = useState(null)
  const [problems, setProblems] = useState({})
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)

  const logoUrl = useMemo(() => (logo ? URL.createObjectURL(logo) : null), [logo])
  const bgUrl = useMemo(() => (background ? URL.createObjectURL(background) : null), [background])
  useEffect(() => () => { if (logoUrl) URL.revokeObjectURL(logoUrl) }, [logoUrl])
  useEffect(() => () => { if (bgUrl) URL.revokeObjectURL(bgUrl) }, [bgUrl])

  if (!user.business_id) return <Navigate to="/owner/barberia/nueva" replace />

  const colorChanged = color !== (current?.primary_color ?? '')
  const dirty = colorChanged || logo || background
  const fields = { ...problems, ...(err?.fields ?? {}) }

  const pick = (kind, setFile) => (e) => {
    const file = e.target.files?.[0] ?? null
    const msg = validateImage(file, kind)
    setProblems((p) => ({ ...p, [kind]: msg }))
    setFile(msg ? null : file) // un archivo inválido no se sube
    if (msg) e.target.value = ''
  }

  const done = async (business, message) => {
    apply(brandOf(business)) // la app se viste sin recargar
    await fetchMe()
    qc.invalidateQueries({ queryKey: ['business'] })
    toast(message)
  }

  const save = async (e) => {
    e.preventDefault()
    if (color && !isHex(color)) { setProblems((p) => ({ ...p, primary_color: 'Usá el formato #RRGGBB, por ejemplo #1f4d3b.' })); return }
    setBusy(true); setErr(null)
    try {
      const business = await saveBranding(user.business_id, { logo, background, primaryColor: colorChanged ? color.toLowerCase() : undefined })
      setLogo(null); setBackground(null); setColor(null); setProblems({})
      await done(business, 'Marca guardada')
    } catch (ex) { setErr(parseError(ex)) } finally { setBusy(false) }
  }

  const remove = async (asset) => {
    setBusy(true); setErr(null)
    try { await done(await removeBrandingAsset(user.business_id, asset), asset === 'logo' ? 'Logo quitado' : 'Fondo quitado') }
    catch (ex) { setErr(parseError(ex)) } finally { setBusy(false) }
  }

  return (
    <form className="stack" onSubmit={save} noValidate>
      <Preview name={current?.name} logo={logoUrl ?? current?.logo_url} color={color || null} />
      <Alert messages={err?.general} />

      <Card>
        <Field label="Color principal" error={fields.primary_color} hint="Formato #RRGGBB. El texto se adapta solo para que se lea bien.">
          <span className="color-row">
            <input className="input" type="color" aria-label="Elegir color" value={isHex(color) ? color : DEFAULT_COLOR} onChange={(e) => setColor(e.target.value)} />
            <input className="input" placeholder="#1f4d3b" maxLength={7} value={color} aria-invalid={!!fields.primary_color} onChange={(e) => setColor(e.target.value.trim())} />
          </span>
        </Field>
        {(color || current?.primary_color) && <Button variant="secondary" small onClick={() => setColor('')}>Quitar color</Button>}
      </Card>

      <Card>
        <Field label="Logo" error={fields.logo} hint="PNG, JPG o WebP, hasta 2 MB.">
          <input className="input" style={{ height: 'auto', padding: 10 }} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick('logo', setLogo)} />
        </Field>
        {current?.logo_url && !logo && (
          <div className="row">
            <img className="brand-thumb" src={current.logo_url} alt="Logo actual" />
            <Button variant="dangerSecondary" small disabled={busy} onClick={() => remove('logo')}>Quitar logo</Button>
          </div>
        )}
      </Card>

      <Card>
        <Field label="Imagen de fondo" error={fields.background} hint="PNG, JPG o WebP, hasta 5 MB. Se ve detrás de la app en pantallas anchas.">
          <input className="input" style={{ height: 'auto', padding: 10 }} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick('background', setBackground)} />
        </Field>
        {(bgUrl || current?.background_url) && (
          <div className="row">
            <img className="brand-thumb" src={bgUrl ?? current.background_url} alt="Fondo" />
            {current?.background_url && !background && <Button variant="dangerSecondary" small disabled={busy} onClick={() => remove('background')}>Quitar fondo</Button>}
          </div>
        )}
      </Card>

      <Button type="submit" busy={busy} disabled={!dirty}>Guardar marca</Button>
    </form>
  )
}
