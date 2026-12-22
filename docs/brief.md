# Prompt para el agente de frontend: turnos de barbería

Dec 22, 2026 · @Juan Esteban

Eres el agente de frontend de Sweet Store: construye la interfaz web de turnos de barbería sobre una API Laravel ya terminada y probada. Pega este documento como tu brief y síguelo en orden.

## Contexto y objetivo

El producto permite que un cliente vea qué barberos están libres en un horario, pida un turno y siga su espera desde el celular sin hacer fila. El barbero gestiona su cola y estima cuánto tarda cada corte. El dueño del comercio administra a sus barberos y ve todos los turnos.

- **Backend:** Laravel 13, API REST JSON, en `/home/esteban/Projects/sweet-store` (el `README.md` lista los endpoints). En desarrollo corre en `http://localhost:8000/api`.
- **No modifiques el backend.** Si falta un dato o un endpoint, anótalo en una lista “Pendientes para backend” y sigue con lo que sí existe.
- **Fuera de alcance:** la tienda de productos y órdenes que ya existe (`/api/products`, `/api/orders`). No la toques ni la rompas.
- **Prioridad de diseño:** móvil primero. Los clientes y los barberos usarán el teléfono, de pie, con una mano.

## Stack, convenciones y autenticación

Usa React con Vite, React Router, Zustand para la sesión, TanStack Query para los datos del servidor y axios, salvo que el repo del frontend ya defina otra cosa: las convenciones existentes ganan. El `README.md` del backend menciona Vue.js, pero el proyecto usa React: ignora esa mención. Si el repo todavía no existe, créalo con el stack de arriba.

- **URL de la API:** variable `VITE_API_URL` (por defecto `http://localhost:8000/api`). El CORS ya está abierto para `/api/*`.
- **Login:** `POST /api/login` con `{ email, password }` devuelve `{ token, role, id }`. Guarda el token y envíalo en cada request como `Authorization: Bearer <token>`, junto con `Accept: application/json`.
- **Sesión:** tras el login llama a `GET /api/me`. Devuelve `id`, `name`, `email`, `role`, `shop_id`, `is_available` y `phone`. Guarda ese usuario en el store de sesión (Zustand).
- **Roles:** `client`, `employed` (es el barbero) y `owner`. `POST /api/register` siempre crea un `client`.
- **Errores:** `401` borra el token y vuelve al login. `403` muestra “No autorizado”. `422` trae `{ message, errors: { campo: ["..."] } }`: muestra cada mensaje bajo su campo, y los que no tienen campo como aviso general.
- **Zona horaria:** el comercio trabaja en `America/Argentina/Buenos_Aires`. La API devuelve fechas ISO 8601 con offset (`2026-12-23T11:00:00-03:00`). Muéstralas siempre en esa zona, nunca en la del navegador. Al enviar `starts_at`, usa `YYYY-MM-DD HH:mm` en hora del comercio.
- **Rutas por rol:** el router redirige según `role` después del login y bloquea las pantallas de otros roles. La API igual rechaza lo no permitido; la UI no es la barrera de seguridad.

## Pantallas por rol

Son tres experiencias en una misma app. Cada una tiene su propia navegación inferior en móvil.

### Cliente

1. **Registro e inicio de sesión.**
2. **Elegir comercio** (`GET /shops`). Si solo hay uno, respétalo sin preguntar.
3. **Reservar turno.** Selector de día y de hora en una grilla de 10 minutos. Al elegir un horario se pide la lista de barberos libres y se muestran como tarjetas (nombre y estado). El cliente elige uno, puede dejar una nota de hasta 255 caracteres y confirma. Si la API responde `422` porque el horario se ocupó mientras tanto, refresca la lista y avisa.
4. **Mi turno** (pantalla principal). Tarjeta del turno activo con estado, hora, duración estimada, “Faltan X min” y “Hay N personas antes que tú”. Se actualiza sola (ver la sección de tiempo real). Botón para cancelar mientras el turno esté pendiente o confirmado.
5. **Historial** de turnos pasados.
6. **Avisos:** campanita con contador de no leídas, bandeja y pantalla de preferencias de notificación.

### Barbero (`employed`)

1. **Cola del día** (`GET /appointments?scope=active&date=hoy`). Lista ordenada por hora. Cada tarjeta muestra cliente, horario, estado y notas, con las acciones que corresponden al estado:
   - Pendiente: **Confirmar** (con selector de duración en pasos de 10 min, 30 por defecto) o **Rechazar**.
   - Confirmado: **Iniciar**, **No se presentó** o **Cancelar**.
   - En curso: **Finalizar** y los botones **+10 min** y **−10 min** para ajustar la estimación.
2. **Aviso de corrimiento.** Cuando alargar un turno corre a los siguientes, recarga la cola y muestra un aviso (“2 turnos se corrieron”). Esa cuenta se calcula comparando la cola antes y después.
3. **Mi horario semanal.** Editor por día de la semana, con varias franjas por día (por ejemplo 09:00–13:00 y 15:00–20:00).
4. **Interruptor “Recibir turnos”** para pausar o reanudar nuevas solicitudes.
5. **Historial, avisos y preferencias**, igual que el cliente.

### Owner

1. **Crear comercio**, solo si `shop_id` es `null`. Nombre obligatorio; dirección y teléfono opcionales.
2. **Barberos del comercio.** Lista con su horario, formulario para sumar un barbero por email y botón para quitarlo.
3. **Turnos del comercio** con filtros por fecha y estado. Puede confirmar, cancelar y ajustar la duración igual que el barbero.
4. **Avisos y preferencias.**

## Referencia de la API

Todas las rutas cuelgan de `/api`. Las que dicen “Auth” necesitan el token. Las respuestas de un solo recurso vienen dentro de `data`; las listas paginadas traen además `links` y `meta`.

### Comercios y barberos (público)

| Endpoint | Qué devuelve o recibe |
| --- | --- |
| `GET /shops` | Lista paginada de comercios: `id`, `name`, `slug`, `address`, `phone` |
| `GET /shops/{id}` | Un comercio |
| `GET /shops/{id}/barbers` | Barberos con su horario semanal |
| `GET /shops/{id}/barbers/available?at=2026-12-23 11:00&duration=30` | Solo los barberos libres a esa hora. `at` es obligatorio y debe ser futuro; `duration` es opcional |

### Turnos (Auth)

| Endpoint | Rol | Qué recibe |
| --- | --- | --- |
| `POST /appointments` | cliente | `{ barber_id, starts_at, notes? }`. Responde `201` con el turno |
| `GET /appointments` | todos | Filtros: `scope` (`active` o `history`), `date` (`YYYY-MM-DD`), `status`. Paginado de 20. El cliente ve los suyos, el barbero los suyos, el owner los del comercio |
| `GET /appointments/{id}` | dueño del turno o quien lo gestiona | Un turno |
| `PATCH /appointments/{id}/cancel` | cliente | Sin cuerpo. Solo turnos pendientes o confirmados |
| `PATCH /appointments/{id}/status` | barbero, owner | `{ status, duration_minutes? }`. `status` es `confirmed`, `in_progress`, `completed`, `cancelled` o `no_show`. `duration_minutes` solo vale junto con `confirmed` |
| `PATCH /appointments/{id}/duration` | barbero, owner | Una de dos: `{ duration_minutes }` (valor total) o `{ extend_minutes }` (suma). Siempre múltiplos de 10; el total va de 10 a 240 |

Forma de un turno (`data`):

```json
{
  "id": 12, "shop_id": 1, "status": "confirmed",
  "starts_at": "2026-12-23T11:00:00-03:00", "ends_at": "2026-12-23T11:40:00-03:00",
  "duration_minutes": 40, "notes": null,
  "barber": { "id": 3, "name": "Bruno" }, "client": { "id": 8, "name": "Ana" },
  "minutes_until_start": 25, "people_ahead": 1,
  "started_at": null, "finished_at": null
}
```

`minutes_until_start` y `people_ahead` son `null` cuando el turno ya terminó o se canceló.

### Panel del barbero y del owner (Auth)

| Endpoint | Rol | Qué recibe |
| --- | --- | --- |
| `GET /barber/schedule` | barbero | Su perfil con `schedules: [{ weekday, start_time, end_time }]`. `weekday` va de 0 (domingo) a 6 (sábado); las horas son `HH:mm` |
| `PUT /barber/schedule` | barbero | `{ schedules: [...] }`. **Reemplaza todo el horario.** Una lista vacía lo borra. Las franjas de un mismo día no pueden superponerse y `end_time` debe ser posterior a `start_time` |
| `PATCH /barber/availability` | barbero | `{ is_available: true o false }` |
| `POST /shops` | owner | `{ name, address?, phone? }`. Solo si aún no tiene comercio |
| `POST /shop/barbers` | owner | `{ email }` de un usuario ya registrado; pasa a ser barbero del comercio |
| `DELETE /shop/barbers/{userId}` | owner | Responde `204`. Falla con `422` si el barbero tiene turnos activos |

### Notificaciones (Auth)

| Endpoint | Qué hace |
| --- | --- |
| `GET /notifications?unread=1` | `{ data: [{ id, kind, title, body, appointment_id, starts_at, read_at, created_at }], unread_count, meta }` |
| `PATCH /notifications/{id}/read` | Marca una como leída |
| `POST /notifications/read-all` | Marca todas |
| `GET /notification-preferences` | `{ email, push, whatsapp, sms, phone, available: { push, whatsapp, sms } }`. `available` dice qué canales están activos en el servidor |
| `PATCH /notification-preferences` | Cualquier subconjunto de `email`, `push`, `whatsapp`, `sms` (booleanos) y `phone` en formato `+5491122334455`. WhatsApp y SMS exigen teléfono |
| `GET /push/public-key` | `{ public_key }` para suscribir el navegador. `404` si Web Push no está configurado |
| `POST /push-subscriptions` | `{ endpoint, keys: { p256dh, auth }, content_encoding? }` |
| `DELETE /push-subscriptions` | `{ endpoint }`. Responde `204` |

## Tiempo real, notificaciones y Web Push

Hay tres capas y las tres deben funcionar a la vez: la bandeja (siempre), la actualización en vivo con la app abierta (WebSocket) y el aviso del navegador con la app cerrada (Web Push).

### Conexión en vivo con Reverb

Instala `laravel-echo` y `pusher-js`. Crea el cliente en un efecto (useEffect) cuando haya sesión y llama a echo.disconnect() en la limpieza del efecto, para no duplicar conexiones.

```js
import Echo from 'laravel-echo'
import Pusher from 'pusher-js'
window.Pusher = Pusher

export const createEcho = (token) => new Echo({
  broadcaster: 'reverb',
  key: import.meta.env.VITE_REVERB_APP_KEY,
  wsHost: import.meta.env.VITE_REVERB_HOST,
  wsPort: import.meta.env.VITE_REVERB_PORT,
  wssPort: import.meta.env.VITE_REVERB_PORT,
  forceTLS: import.meta.env.VITE_REVERB_SCHEME === 'https',
  enabledTransports: ['ws', 'wss'],
  authEndpoint: `${import.meta.env.VITE_API_URL}/broadcasting/auth`,
  auth: { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } },
})
```

Cada usuario escucha **un solo canal privado**, `App.Models.User.{id}`, con dos tipos de mensaje:

```js
echo.private(`App.Models.User.${user.id}`)
  // Un aviso nuevo: suma a la campanita y muestra un toast.
  .notification((n) => { store.addNotification(n); toast(n.title, n.body) })
  // La cola de un barbero cambió: vuelve a pedir los turnos activos.
  .listen('.appointment.queue.changed', () => queryClient.invalidateQueries({ queryKey: ['appointments'] }))
```

- El evento `.appointment.queue.changed` solo trae `{ barber_id }`. No contiene datos del turno: al recibirlo, pide `GET /appointments?scope=active` y deja que `people_ahead` y `minutes_until_start` se actualicen.
- Si el socket se cae, cae a un sondeo cada 30 segundos y recarga todo al reconectar. La pantalla “Mi turno” no puede quedar desactualizada en silencio.
- Entre recargas, cuenta hacia atrás `minutes_until_start` en el cliente para que el contador no se vea congelado.

### Web Push (avisos con la app cerrada)

1. Copia el `sw.js` del backend (`public/sw.js`) a la carpeta `public/` **del frontend**. Un service worker solo funciona desde el mismo origen que la página.
2. Ofrece un botón “Activar avisos en este dispositivo” en las preferencias. Pide el permiso solo al tocarlo, nunca al cargar la app.
3. Pide `GET /push/public-key`, convierte la clave de base64url a `Uint8Array` y llama a `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`.
4. Envía `subscription.toJSON()` a `POST /push-subscriptions`. Agrega `content_encoding: 'aes128gcm'` si `PushManager.supportedContentEncodings` lo incluye; si no, `'aesgcm'`.
5. Al desactivar, llama `DELETE /push-subscriptions` con el `endpoint` y `subscription.unsubscribe()`.
6. Si la API responde `404` en la clave pública, o el navegador no soporta push, oculta la opción. Web Push exige HTTPS (en `localhost` funciona sin él).

### Preferencias

Muestra un interruptor por canal: email, push, WhatsApp y SMS. Habilita WhatsApp y SMS solo si `available.whatsapp` o `available.sms` es `true`, y pídele el teléfono en formato internacional antes de activarlos. WhatsApp y SMS se usan únicamente para avisos que no se pueden perder (turno confirmado, corrido, recordatorio, cancelado y “es tu turno”), y el texto de la pantalla debe decirlo.

## Reglas de negocio y estados

Un turno nace `pending` y solo avanza; nunca vuelve atrás. La API rechaza con `422` cualquier salto no permitido, así que la interfaz debe mostrar únicamente los botones que corresponden al estado actual.

*Diagram: Un turno solo avanza y se cancela antes de empezar (estados de un turno · 6 estados)*

+ Pendiente · Espera al barbero
+ Confirmado · Con duración fijada
+ En curso · Estimación editable
+ Completado · Libera el horario
+ Cancelado · Cliente, barbero u owner
+ No se presentó · Desde Confirmado
+ Punteado: estado final
+ Pendiente → Confirmado
+ Confirmado → En curso
+ En curso → Completado
+ Pendiente → Cancelado
+ Confirmado → Cancelado
+ Confirmado → No se presentó

Pendiente pasa a Confirmado o a Cancelado. Confirmado pasa a En curso, Cancelado o No se presentó. Solo el barbero o el owner mueven un turno hacia adelante; el cliente solo puede cancelar, y únicamente en Pendiente o Confirmado.

### Reglas que la interfaz debe respetar

- **Etiquetas en español:** `pending` Pendiente, `confirmed` Confirmado, `in_progress` En curso, `completed` Completado, `cancelled` Cancelado, `no_show` No se presentó. No muestres el valor técnico al usuario ni uses solo el color para distinguir estados.
- **Grilla de 10 minutos:** los horarios se piden en `:00`, `:10`, `:20`, etc. Un turno nuevo dura 30 minutos hasta que el barbero fije otra duración.
- **Duración:** múltiplos de 10, de 10 a 240 minutos. Los botones ±10 envían `extend_minutes: 10` para sumar o `duration_minutes` con el valor nuevo para restar. Deshabilita −10 cuando el resultado sería menor a 10, y +10 al llegar a 240.
- **Cuándo se puede cambiar la duración:** solo en turnos pendientes, confirmados o en curso. En `/status`, `duration_minutes` solo se acepta con `confirmed`.
- **Un turno en curso por barbero:** deshabilita “Iniciar” mientras ese barbero tenga otro `in_progress`.
- **Alargar corre a los siguientes.** Si el turno alargado pisa al siguiente, la API lo corre en cadena; acortar no adelanta a nadie. Después de cualquier cambio de duración, vuelve a pedir la cola.
- **No calcules la espera en el cliente.** `people_ahead` y `minutes_until_start` vienen del servidor. Solo cuenta hacia atrás entre recargas.
- **Barberos que no aparecen como libres:** los que pausaron turnos, los que no trabajan ese día y los que ya tienen un turno que se pisa. Si la lista viene vacía, di “Nadie está libre a esa hora” y deja elegir otra.
- **Permisos:** el cliente solo cancela sus propios turnos y solo antes de que empiecen. El barbero gestiona los suyos. El owner gestiona todos los del comercio.
- **Interfaz:** botones táctiles de al menos 44 px, estados de carga y vacíos en cada lista, y avisos de turno anunciados con `aria-live`. Todo el texto en español.

## Orden de trabajo y criterios de aceptación

Trabaja por etapas y entrega cada una funcionando antes de empezar la siguiente.

1. **Base:** proyecto, cliente HTTP con el token, store de sesión, router con guardas por rol, manejo global de `401` y `422`.
2. **Cliente:** registro, login, elegir comercio, reservar, “Mi turno”, cancelar e historial.
3. **Barbero:** cola del día con todas las acciones, ajuste de duración, horario semanal e interruptor de disponibilidad.
4. **Owner:** crear comercio, administrar barberos y ver los turnos del comercio.
5. **Bandeja y preferencias:** campanita, listado, marcar como leídas y pantalla de canales.
6. **Tiempo real:** Echo con Reverb, actualización de la cola y toasts, con el sondeo de respaldo.
7. **Web Push:** service worker, suscripción y baja.

### El trabajo está terminado cuando

- [ ] Un cliente nuevo puede registrarse, elegir una hora, ver solo barberos libres, reservar y ver “Hay N personas antes que tú” sin recargar.
- [ ] Un barbero confirma con una duración, la ajusta de a 10 minutos y los clientes de los turnos siguientes ven el cambio de hora en vivo.
- [ ] Cada botón aparece solo en los estados donde la API lo permite, y ningún flujo normal produce un `422` de transición inválida.
- [ ] Cada rol ve únicamente sus pantallas; un cliente que escribe la URL de una pantalla de barbero es redirigido.
- [ ] Un horario que se ocupó mientras el cliente eligía se explica con un mensaje claro y la lista se refresca.
- [ ] Con el socket caído, la pantalla “Mi turno” sigue actualizándose por sondeo.
- [ ] La campanita muestra el número de avisos sin leer y baja al marcarlos.
- [ ] Las preferencias respetan `available`: WhatsApp y SMS no se ofrecen si el servidor no los tiene activos.
- [ ] La app se usa sin desplazamiento horizontal en un teléfono de 360 px de ancho.
- [ ] Hay pruebas de componentes (Vitest y React Testing Library) para las acciones por estado y una prueba de punta a punta del flujo cliente → barbero (Playwright o equivalente) contra la API local.

### Pendientes para backend

Anota aquí lo que descubras que falta; no lo resuelvas en el frontend con atajos. Ya conocido: la API no devuelve cuántos turnos se corrieron al alargar uno, y no ofrece “próximo horario libre” cuando nadie está disponible.
