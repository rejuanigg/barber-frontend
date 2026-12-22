/**
 * Normaliza un error de axios.
 * fields: { campo: "primer mensaje" } — se muestra bajo cada campo.
 * general: avisos sin campo (mensaje del servidor cuando no hay errores por campo, o fallas de red).
 */
export function parseError(err) {
  const res = err?.response
  if (!res) return { fields: {}, general: ['No pudimos conectar con el servidor. Revisa tu conexión.'], status: 0 }
  const { status, data } = res
  const fields = {}
  const general = []
  if (data?.errors && typeof data.errors === 'object') {
    for (const [k, v] of Object.entries(data.errors)) {
      const msgs = Array.isArray(v) ? v : [String(v)]
      if (k && k !== 'general') fields[k.replace(/\..*$/, '')] ??= msgs.join(' ')
      else general.push(...msgs)
    }
  }
  if (!Object.keys(fields).length && !general.length) {
    if (status === 403) general.push('No autorizado')
    else if (status >= 500) general.push('El servidor tuvo un problema. Intenta de nuevo en unos minutos.')
    else general.push(data?.message || 'Ocurrió un error inesperado.')
  }
  return { fields, general, status }
}
