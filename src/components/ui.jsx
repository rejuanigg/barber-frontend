import { Link } from 'react-router-dom'
import { STATUS_LABEL } from '../lib/status'
import { useUi } from '../store/ui'
import { parseError } from '../lib/errors'

export const ICONS = {
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  bell: 'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8M10 21h4',
  scissors: 'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 8l12 10M8 16L20 6',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  check: 'M5 12l5 5 9-10',
  warn: 'M12 8v5M12 17h.01M12 3l10 18H2z',
  book: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M12 13v5M9.5 15.5h5',
  history: 'M4 12a8 8 0 1 0 3-6M4 4v4h4M12 8v5h4',
  queue: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  calendarCheck: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  people: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  store: 'M4 9l1-5h14l1 5M4 9v11h16V9M4 9h16M9 20v-6h6v6',
  palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a4 4 0 0 0 4-4c0-5-4.5-10-9-10zM7.5 11h.01M10 7h.01M15 7h.01',
}

export function Icon({ name, d, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d ?? ICONS[name]} />
    </svg>
  )
}

const VARIANT = { primary: 'btn-primary', secondary: 'btn-secondary', danger: 'btn-danger', dangerSecondary: 'btn-danger-secondary' }

/** Botón de 48 px. `busy` lo deshabilita y muestra progreso. */
export function Button({ variant = 'primary', busy = false, block = false, small = false, to, className = '', children, disabled, ...rest }) {
  const cls = `btn ${VARIANT[variant]} ${block ? 'btn-block' : ''} ${small ? 'btn-sm' : ''} ${className}`
  if (to) return <Link to={to} className={cls} {...rest}>{children}</Link>
  return (
    <button type="button" className={cls} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy ? 'Procesando…' : children}
    </button>
  )
}

export const Card = ({ as: Tag = 'div', tight = false, className = '', children, ...rest }) => (
  <Tag className={`card ${tight ? 'card-tight' : ''} ${className}`} {...rest}>{children}</Tag>
)

export const StatusBadge = ({ status }) => (
  <span className={`tag tag-${status}`}>{STATUS_LABEL[status] ?? status}</span>
)

export const Avatar = ({ name = '?', tone = 1 }) => (
  <span className={`avatar ${tone === 2 ? 'a2' : ''}`} aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>
)

export const Stripes = () => <div className="stripes" aria-hidden="true" />

export function Field({ label, error, hint, children }) {
  return (
    <label className="field">
      {label}
      {children}
      {hint && <span className="hint">{hint}</span>}
      {error && <span className="field-error" role="alert">{error}</span>}
    </label>
  )
}

/** Interruptor con texto (Activado / Apagado): no depende solo del color. */
export function Switch({ label, checked, onChange, disabled, onText = 'Activado', offText = 'Apagado', ...rest }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" disabled={disabled} onClick={() => onChange(!checked)} {...rest}>
      {checked ? onText : offText}
    </button>
  )
}

export const Chip = ({ on, className = '', ...rest }) => (
  <button type="button" aria-pressed={on} className={`chip ${on ? 'on' : ''} ${className}`} {...rest} />
)

export const Skeleton = ({ count = 3 }) => (
  <div className="stack" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <div className="card" key={i}>
        <div className="skeleton" style={{ height: 20, width: '40%' }} />
        <div className="skeleton" style={{ height: 14, width: '70%' }} />
        <div className="skeleton" style={{ height: 48, borderRadius: 14 }} />
      </div>
    ))}
  </div>
)

export function EmptyState({ icon = 'clock', title, children, action }) {
  return (
    <Card className="empty">
      <Icon name={icon} size={48} />
      <h2>{title}</h2>
      {children && <p className="muted">{children}</p>}
      {action}
    </Card>
  )
}

export function Alert({ messages = [], kind = 'error' }) {
  const list = messages.filter(Boolean)
  if (!list.length) return null
  return (
    <div className={`alert ${kind === 'warn' ? 'alert-warn' : ''}`} role="alert">
      {list.map((m) => <p key={m}>{m}</p>)}
    </div>
  )
}

export function OfflineBanner({ show }) {
  if (!show) return null
  return <p className="banner" role="status">Sin conexión en vivo. Actualizamos cada 30 segundos.</p>
}

export const Spinner = ({ label = 'Cargando…' }) => <p className="muted center" role="status">{label}</p>

/** 403: la cuenta no tiene acceso. */
export function Denied() {
  return (
    <Card className="empty" style={{ marginTop: 40 }}>
      <h1>No autorizado</h1>
      <p className="muted">Tu cuenta no tiene acceso a esta pantalla.</p>
      <Button to="/">Volver al inicio</Button>
    </Card>
  )
}

/** Estados de una consulta: cargando (esqueleto), 403, error con reintento. */
export function QueryGate({ query, skeleton = 3, errorText = 'No pudimos cargar los datos.', children }) {
  if (query.isLoading) return <><p className="sr-only" role="status">Cargando…</p><Skeleton count={skeleton} /></>
  if (query.isError && !query.data) {
    if (query.error?.response?.status === 403) return <Denied />
    return (
      <Card className="empty">
        <Alert messages={[errorText]} />
        <Button variant="secondary" onClick={() => query.refetch()}>Reintentar</Button>
      </Card>
    )
  }
  return children
}

export function ErrorLines({ error }) {
  if (!error) return null
  const p = parseError(error)
  return <Alert messages={[...p.general, ...Object.values(p.fields)]} />
}

export function Toasts() {
  const toasts = useUi((s) => s.toasts)
  const dismiss = useUi((s) => s.dismiss)
  return (
    <div className="toasts" role="status" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <div className="toast-body">
            <strong>{t.title}</strong>
            {t.body && <span>{t.body}</span>}
          </div>
          <button type="button" className="btn" onClick={() => dismiss(t.id)} aria-label="Cerrar aviso">✕</button>
        </div>
      ))}
    </div>
  )
}
