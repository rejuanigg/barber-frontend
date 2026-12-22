import { useEffect, useState } from 'react'

/**
 * Cuenta hacia atrás entre recargas: la espera real viene del servidor,
 * acá solo se descuentan los minutos pasados desde que llegó el dato.
 */
export function useCountdown(minutes, fetchedAt) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (minutes == null) return undefined
    const t = setInterval(() => setNow(Date.now()), 15_000)
    return () => clearInterval(t)
  }, [minutes])
  if (minutes == null) return null
  const elapsed = Math.floor((now - (fetchedAt || now)) / 60_000)
  return Math.max(0, minutes - Math.max(0, elapsed))
}
