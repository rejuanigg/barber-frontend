import { getPushKey, postPushSub, deletePushSub } from './api'

export const pushSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export function urlBase64ToUint8Array(b64url) {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4)
  const raw = atob((b64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

/** null si Web Push no está disponible (navegador o servidor). */
export async function loadPushKey() {
  if (!pushSupported()) return null
  try {
    return await getPushKey()
  } catch (e) {
    if (e.response?.status === 404) return null
    throw e
  }
}

export async function currentSubscription() {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  return reg.pushManager.getSubscription()
}

// El permiso se pide solo al tocar el botón, nunca al cargar la app.
export async function enablePush(publicKey) {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Permiso de notificaciones denegado en el navegador.')
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  })
  const encodings = window.PushManager.supportedContentEncodings || []
  await postPushSub({
    ...sub.toJSON(),
    content_encoding: encodings.includes('aes128gcm') ? 'aes128gcm' : 'aesgcm',
  })
  return sub
}

export async function disablePush() {
  const sub = await currentSubscription()
  if (!sub) return
  await deletePushSub(sub.endpoint)
  await sub.unsubscribe()
}
