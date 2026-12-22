import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSession } from '../store/session'
import { useUi, toast } from '../store/ui'
import { createEcho, realtimeConfigured } from '../lib/echo'

/** Conexión en vivo: un canal privado por usuario. Sin socket, las pantallas sondean (ver pollInterval). */
export function useRealtime() {
  const token = useSession((s) => s.token)
  const userId = useSession((s) => s.user?.id)
  const qc = useQueryClient()
  const setLive = useUi((s) => s.setLive)

  useEffect(() => {
    if (!token || !userId || !realtimeConfigured()) return undefined
    const echo = createEcho(token)
    let wasLive = false

    const pusher = echo.connector.pusher
    pusher.connection.bind('state_change', ({ current }) => {
      const live = current === 'connected'
      setLive(live)
      // Al reconectar se recarga todo: pudimos perdernos eventos.
      if (live && wasLive === false) qc.invalidateQueries()
      wasLive = live
    })

    echo
      .private(`App.Models.User.${userId}`)
      .notification((n) => {
        qc.invalidateQueries({ queryKey: ['notifications'] })
        qc.invalidateQueries({ queryKey: ['appointments'] })
        toast(n.title ?? n.data?.title ?? 'Aviso nuevo', n.body ?? n.data?.body ?? '')
      })
      // Solo trae { barber_id }: se vuelve a pedir la cola y la espera viene del servidor.
      .listen('.appointment.queue.changed', () => qc.invalidateQueries({ queryKey: ['appointments'] }))

    return () => {
      setLive(false)
      echo.disconnect()
    }
  }, [token, userId, qc, setLive])
}

/** refetchInterval para listas de turnos: sondeo de 30 s solo con el socket caído. */
export const usePollInterval = () => useUi((s) => (s.live ? false : 30_000))
