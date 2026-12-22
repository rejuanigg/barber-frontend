# Backend nuevo: sucursales, gerente y marca

Este documento describe lo que se agregó al backend (`/home/esteban/Projects/sweet-store`) después del brief original y lo que hay que hacer en este frontend. El backend ya está probado (52 tests); no hay que tocarlo.

Hay tres novedades:

1. **Barbería con varias sucursales.** Una barbería (`business`) tiene muchas sucursales (`shop`). Cada barbero trabaja en una sola sucursal.
2. **Rol nuevo: gerente (`manager`).** Dirige una sucursal y ve solo lo suyo. El `owner` sigue viendo todas.
3. **Marca de la barbería.** Cada barbería puede tener logo, imagen de fondo y color principal. El frontend tiene que vestirse con ellos.

> **Antes de probar:** en el backend hay que correr `php artisan migrate`. Son dos migraciones nuevas (barbería con sucursales, y gerente con marca). Los datos viejos se convierten solos: cada comercio existente pasa a ser una barbería con una sucursal, y su owner pasa a colgar de la barbería.

---

## 1. Qué se rompe en el código actual

Estos cambios son **obligatorios**: sin ellos el frontend actual falla contra el backend nuevo.

| Dónde | Problema | Qué hacer |
| --- | --- | --- |
| `src/lib/api.js` → `addBarber`, `removeBarber` | `POST /shop/barbers` y `DELETE /shop/barbers/{id}` **ya no existen** (404). Ahora hay que decir en qué sucursal. | Usar `POST /shops/{shopId}/barbers` y `DELETE /shops/{shopId}/barbers/{userId}` (sección 4). |
| `src/lib/api.js` → `createShop` | `POST /shops` ahora devuelve `422 "Primero debes crear tu barbería."` si el owner no tiene barbería. | Crear primero la barbería con `POST /businesses` y recién después la sucursal (sección 4). |
| `src/components/Layout.jsx` (línea ~66) | Lee `user.shop_id` para el owner. **El owner ya no tiene `shop_id`** (viene `null`); tiene `business_id`. | Owner → `user.business_id`. Gerente y barbero → `user.shop_id`. |
| `src/lib/status.js` → `HOME_BY_ROLE` | No conoce el rol `manager`. Un gerente que inicia sesión queda sin pantalla de inicio. | Agregar `manager: '/gerente'`. |
| `src/lib/status.js` → `actionsFor` | Solo contempla `client`, `employed` y `owner`. Para `manager` devuelve cero botones. | Tratar a `manager` igual que a `owner` (o darle las acciones del barbero, ver sección 6). |
| `src/components/Guards.jsx` → `RequireRole` | Acepta un solo rol. Las pantallas de turnos del owner también tienen que servir al gerente. | Aceptar una lista: `<RequireRole roles={['owner','manager']} />`. |
| `src/pages/client/ChooseShop.jsx` | Lista sucursales sueltas. Ahora el cliente elige primero la **barbería** y después la **sucursal**. | Dos pasos (sección 6). |
| `src/store/session.js` | Solo guarda `shopId`. | Guardar también `businessId` y la marca (sección 5). |

Lo que **no** cambia: login, registro, reservas, cola del barbero, horario del barbero, historial, notificaciones, preferencias y Web Push. `GET /barbers`, `/barbers/available` y todo `/appointments` siguen igual, salvo lo que se detalla abajo.

---

## 2. Modelo y alcance de cada rol

```
Barbería (business)
 ├─ Sucursal A (shop) ── 1 gerente · N barberos
 └─ Sucursal B (shop) ── 1 gerente · N barberos
```

- Un **turno** se guarda con la sucursal de su barbero. **Nunca** aparece en otra sucursal.
- Un barbero pertenece a **una** sucursal. Un gerente dirige **una** sucursal. Un owner pertenece a la **barbería** (todas sus sucursales).
- Una sucursal tiene **un solo** gerente.

| Rol | Valor de `role` | Campos de `/me` | Qué ve y qué puede |
| --- | --- | --- | --- |
| Cliente | `client` | sin `business_id` ni `shop_id` | Sus turnos. Reserva, cancela. |
| Barbero | `employed` | `shop_id` | Sus turnos. Confirma, inicia, finaliza, ajusta duración. Su horario y disponibilidad. |
| **Gerente** | `manager` | `shop_id` | Todos los turnos **de su sucursal**. Confirma, cancela y ajusta duración de cualquiera. Edita los datos de la sucursal. Asigna y quita barberos **de su sucursal**. |
| Owner | `owner` | `business_id` (`shop_id` es `null`) | Todos los turnos de **todas** sus sucursales (puede filtrar por una). Crea y cierra sucursales, designa gerentes, asigna barberos, edita la marca. |

La API rechaza con `403` cualquier acceso fuera de ese alcance (por ejemplo, un gerente pidiendo un turno de otra sucursal). El frontend **no** debe ser la barrera de seguridad, pero sí no mostrar lo que la API no devuelve.

---

## 3. Sesión: `GET /api/me`

Sigue llegando dentro de `data`. Campos nuevos:

```json
{
  "data": {
    "id": 7, "name": "Marta", "email": "marta@test.com", "role": "manager",
    "business_id": null,
    "shop_id": 3,
    "is_available": true,
    "phone": null,
    "brand": {
      "id": 1, "name": "Barbería Real",
      "logo_url": "https://res.cloudinary.com/.../logo.png",
      "background_url": "https://res.cloudinary.com/.../fondo.jpg",
      "primary_color": "#1f6feb"
    }
  }
}
```

- `brand` viene para `owner`, `manager` y `employed`. Para `client` **no viene la clave**.
- Dentro de `brand`, cualquiera de `logo_url`, `background_url` y `primary_color` puede ser `null`.
- `/login` devuelve `{ token, role, id }` y `role` ahora puede ser `manager`.
- Al asignar o quitar a alguien, su sesión abierta conserva el rol viejo hasta que vuelva a pedir `/me` (ya figuraba en `pendientes-backend.md`; sigue igual).

---

## 4. API: lo nuevo y lo que cambió

Convenciones de siempre: respuestas de un recurso dentro de `data`; listas paginadas con `data`, `links` y `meta`; errores de validación `422` con `{ message, errors }`. Los errores de **reglas de negocio** llegan como `422` con solo `{ message }` (sin `errors`): mostrar el `message`.

### 4.1 Barberías y sucursales (lectura pública, sin token)

| Endpoint | Qué devuelve |
| --- | --- |
| `GET /businesses` | Barberías paginadas (15): `id`, `name`, `slug`, `branding`, `shops: [...]`. |
| `GET /businesses/{id}` | Una barbería con `branding` y sus sucursales. |
| `GET /shops?business_id=` | Sucursales paginadas (15). Cada una trae `business: { id, name, branding }`. El filtro es opcional. |
| `GET /shops/{id}` | Una sucursal con su `business`. |
| `GET /shops/{id}/barbers` | Barberos de **esa** sucursal con su horario. Sin cambios. |
| `GET /shops/{id}/barbers/available?at=…&duration=…` | Barberos libres de **esa** sucursal. Sin cambios. |

Forma:

```json
// una barbería
{ "id": 1, "name": "Barbería Real", "slug": "barberia-real",
  "branding": { "logo_url": "…", "background_url": null, "primary_color": "#1f6feb" },
  "shops": [ { "id": 3, "business_id": 1, "name": "Centro", "slug": "centro", "address": "Av. Siempreviva 742", "phone": "3815550000" } ] }

// una sucursal
{ "id": 3, "business_id": 1,
  "business": { "id": 1, "name": "Barbería Real", "branding": { "logo_url": "…", "background_url": null, "primary_color": "#1f6feb" } },
  "name": "Centro", "slug": "centro", "address": "Av. Siempreviva 742", "phone": "3815550000" }
```

### 4.2 Owner: barbería y sucursales

| Endpoint | Rol | Cuerpo y respuesta |
| --- | --- | --- |
| `POST /businesses` | owner | `{ name }`. `201`. `422` si ya tiene barbería. **Después hay que volver a pedir `/me`** para recibir `business_id`. |
| `PATCH /businesses/{id}` | owner | `{ name }`. Solo la suya (`403` si no). |
| `POST /shops` | owner | `{ name, address?, phone? }`. `201`. `422` si todavía no creó la barbería. |
| `PATCH /shops/{id}` | owner, gerente | Cualquiera de `name`, `address`, `phone`. El gerente, solo en su sucursal. |
| `DELETE /shops/{id}` | owner | `204`. `422` si tiene barberos ("Reasigna a los barberos…") o turnos registrados. |

### 4.3 Personal de una sucursal

| Endpoint | Rol | Cuerpo y respuesta |
| --- | --- | --- |
| `GET /shops/{id}/staff` | owner, gerente | Lista el gerente (primero) y los barberos: `id`, `name`, `email`, `role`, `is_available`, `phone`, … |
| `POST /shops/{id}/barbers` | owner, gerente | `{ email }` de un usuario ya registrado. Devuelve `{ data: { id, name, shop_id, is_available } }`. Si ya era barbero de **otra sucursal de la misma barbería**, lo traslada. |
| `DELETE /shops/{id}/barbers/{userId}` | owner, gerente | `204`. El usuario vuelve a ser `client`. `422` si tiene turnos activos. |
| `POST /shops/{id}/manager` | **solo owner** | `{ email }`. Devuelve `{ data: usuario }` con `role: "manager"`. |
| `DELETE /shops/{id}/manager` | **solo owner** | `204`. El gerente vuelve a ser `client`. `404` si no había. |

Errores `422` que conviene mostrar tal cual (vienen en `message`):

- Asignar barbero: "Un owner o gerente no puede ser asignado como barbero." · "El usuario ya pertenece a otra barbería." · "El barbero tiene turnos activos en su sucursal actual."
- Designar gerente: "La sucursal ya tiene un gerente. Quítalo antes de designar otro." · "Un owner no puede ser gerente." · "El usuario ya pertenece a otra barbería." · "El usuario tiene turnos activos como barbero."

> No existe forma de **buscar** usuarios por nombre: siempre se asigna por **email** de alguien ya registrado.

### 4.4 Turnos (cambios chicos)

- Cada turno trae ahora la sucursal: `shop: { id, name, address }` (además de `shop_id`). Mostrar nombre y dirección al cliente en "Mi turno".
- `GET /appointments` acepta `?shop_id=` (sirve para el owner). Sin filtro:
  - cliente → los suyos · barbero → los suyos · **gerente → los de su sucursal** · owner → los de todas sus sucursales.
- `PATCH /appointments/{id}/status` y `/duration` ahora también los pueden usar el **gerente** (solo en turnos de su sucursal). Las reglas de transición no cambian.
- `GET /appointments/{id}` lo puede leer el cliente dueño del turno o quien lo gestiona; el resto recibe `403`.

### 4.5 Marca (solo owner de esa barbería)

| Endpoint | Cuerpo y respuesta |
| --- | --- |
| `POST /businesses/{id}/branding` | `multipart/form-data` con **cualquiera** de: `logo` (png/jpg/webp, hasta **2 MB**), `background` (png/jpg/webp, hasta **5 MB**), `primary_color` (`#RRGGBB`; **string vacío lo borra**). Responde `{ data: barbería }` con `branding`. |
| `DELETE /businesses/{id}/branding/logo` | Quita el logo. Responde la barbería. |
| `DELETE /businesses/{id}/branding/background` | Quita el fondo. |

Detalles que importan:

- Es `POST` aunque sea una edición (PHP no lee bien `multipart` en `PATCH`).
- Con axios, mandar un `FormData` y **no fijar `Content-Type`** a mano (el navegador agrega el `boundary`).
- Mandar **solo** los campos que cambian; los demás se conservan. Un `FormData` sin ningún campo da `422`.
- Se rechazan SVG y PDF (`422`). El color se guarda en minúsculas.
- Si el almacenamiento externo falla responde `502` y no cambia nada.
- Los errores de campo vienen en `errors.logo`, `errors.background` y `errors.primary_color`.

```js
// src/lib/api.js — para pegar
export const getBusinesses = (params) => api.get('/businesses', { params }).then((r) => r.data)
export const getBusiness = (id) => api.get(`/businesses/${id}`).then(unwrap)
export const createBusiness = (name) => api.post('/businesses', { name }).then(unwrap)
export const updateBusiness = (id, name) => api.patch(`/businesses/${id}`, { name }).then(unwrap)

export const createShop = (payload) => api.post('/shops', payload).then(unwrap)            // ya existe: ahora exige barbería
export const updateShop = (id, payload) => api.patch(`/shops/${id}`, payload).then(unwrap)
export const deleteShop = (id) => api.delete(`/shops/${id}`)

export const getStaff = (shopId) => api.get(`/shops/${shopId}/staff`).then((r) => r.data.data)
export const addBarber = (shopId, email) => api.post(`/shops/${shopId}/barbers`, { email }).then(unwrap)   // cambió la firma
export const removeBarber = (shopId, userId) => api.delete(`/shops/${shopId}/barbers/${userId}`)           // cambió la firma
export const assignManager = (shopId, email) => api.post(`/shops/${shopId}/manager`, { email }).then(unwrap)
export const removeManager = (shopId) => api.delete(`/shops/${shopId}/manager`)

export function saveBranding(businessId, { logo, background, primaryColor }) {
  const form = new FormData()
  if (logo) form.append('logo', logo)
  if (background) form.append('background', background)
  if (primaryColor !== undefined) form.append('primary_color', primaryColor ?? '')   // '' = borrar
  return api.post(`/businesses/${businessId}/branding`, form).then(unwrap)
}
export const removeBrandingAsset = (businessId, asset) =>        // 'logo' | 'background'
  api.delete(`/businesses/${businessId}/branding/${asset}`).then(unwrap)
```

---

## 5. Marca: cómo aplicarla

El objetivo es que la app cambie de aspecto según la barbería, sin recargar, y que el cliente vea la marca **antes** de iniciar sesión (en la pantalla donde elige la barbería).

### De dónde sale la marca

| Quién | Fuente |
| --- | --- |
| Owner, gerente, barbero | `user.brand` de `/me`. Se aplica apenas hay usuario. |
| Cliente | La barbería que eligió: `business.branding` de la sucursal (`GET /shops/{id}`) o `branding` de `GET /businesses`. Guardar `businessId` en la sesión junto con `shopId`. |
| Sin sesión / sin elegir | Diseño por defecto actual (`--primary: #1f4d3b`, etc.). |

Guardar la última marca aplicada en `localStorage` y usarla al arrancar evita el "parpadeo" del verde por defecto mientras carga `/me`.

### Mapa a los tokens de `src/styles.css`

Hoy los colores salen de variables CSS en `:root`. Alcanza con **pisar esas variables** desde un único lugar (por ejemplo, un hook `useBrand` en `Layout.jsx` que escriba en `document.documentElement.style`):

| Variable actual | Con marca |
| --- | --- |
| `--primary` | `primary_color` |
| `--primary-dark` | `color-mix(in srgb, var(--primary) 70%, black)` |
| `--primary-soft` | `color-mix(in srgb, var(--primary) 12%, white)` |
| `--primary-soft-text` | igual a `--primary`, o su versión oscura si el contraste es bajo |
| texto sobre `.header` (hoy blanco / `--on-green`) | blanco u oscuro según el contraste con `--primary` |
| `--gold`, `--bordo`, `--danger`, estados | **no** se tocan: tienen significado fijo |

**Contraste.** El color lo elige el dueño, así que puede ser muy claro u oscuro. Calcular el color del texto sobre `--primary` en vez de asumir blanco:

```js
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
export const onColor = (hex) => (contrast(hex, '#ffffff') >= contrast(hex, '#14251e') ? '#ffffff' : '#14251e')
```

### Logo y fondo

- **Logo:** en el `.header` y en las pantallas de login/registro cuando se conoce la barbería. Altura fija (por ejemplo 40 px), `object-fit: contain`, con `alt` = nombre de la barbería. Sin logo, mostrar el nombre como texto como hoy.
- **Fondo:** la app es una columna de 480 px centrada, y `body` hoy tiene un color liso (`#e8e4d3`). La opción más simple es poner la imagen en `body` (`background-size: cover; background-position: center; background-attachment: fixed`) y dejar la columna `.app` opaca, así el texto nunca pierde legibilidad. En móvil, donde la columna ocupa todo el ancho, el fondo casi no se ve: usarlo también como banda detrás del `.header` con una capa oscura (`linear-gradient(rgb(0 0 0 / .35), rgb(0 0 0 / .35))`) es opcional.
- **Nunca** poner texto directo sobre la imagen sin una capa que asegure contraste.
- Son URLs de Cloudinary: se pueden pedir versiones livianas insertando transformaciones después de `/upload/` (por ejemplo `/upload/f_auto,q_auto,w_800/`). Es opcional, pero el fondo puede pesar hasta 5 MB.

### Pantalla de marca del owner

Ver sección 6. Puntos clave: vista previa **antes** de guardar (cabecera con el logo y el color elegidos), validar en el cliente tipo y tamaño (2 MB logo, 5 MB fondo) para dar el error antes de subir, botón "Quitar" por imagen, y al guardar **actualizar la marca aplicada** (invalidar `/me` o actualizar el store) sin recargar.

---

## 6. Pantallas

### Cliente
1. **Elegir barbería y sucursal** (reemplaza `ChooseShop`).
   - Paso 1: `GET /businesses`. Mostrar logo (si hay) y nombre. Si hay una sola barbería, saltar este paso.
   - Paso 2: sus sucursales (ya vienen en `shops`), con nombre y dirección. Si hay una sola, saltar este paso.
   - Guardar `businessId` y `shopId`; aplicar la marca al elegir.
   - El resto de la reserva queda igual (cada llamada usa el `shopId`).
2. **Mi turno / historial:** mostrar `shop.name` y `shop.address` en el turno.

### Gerente (`/gerente`, nuevo)
1. **Turnos de la sucursal** (`GET /appointments`, ya viene filtrado a su sucursal). Es la pantalla actual del owner (`owner/Appointments.jsx`) **sin** el selector de sucursal. Conviene agrupar por barbero (cada turno trae `barber.name`).
2. **Personal** (`GET /shops/{shop_id}/staff`): el gerente y los barberos; formulario para asignar un barbero por email y botón para quitarlo. Es la pantalla actual `owner/Barbers.jsx` con el `shopId` del gerente.
3. **Datos de la sucursal:** nombre, dirección, teléfono (`PATCH /shops/{shop_id}`).
4. Avisos y preferencias: los mismos que el resto.

Qué acciones dar sobre un turno al gerente: la API le permite confirmar, iniciar, finalizar, marcar ausencia, cancelar y ajustar duración (igual que el barbero). El frontend hoy le da al owner solo confirmar, cancelar y ajustar. Se recomienda **repetir ese criterio** para el gerente (mismo `actionsFor`), pero es una decisión de producto, no una limitación de la API.

### Owner
1. **Primer ingreso:** si `business_id` es `null` → crear la barbería (solo el nombre) y después la primera sucursal. Reemplaza la pantalla `owner/CreateShop.jsx`, que hoy crea un comercio en un solo paso. Entre ambos pasos, volver a pedir `/me`.
2. **Sucursales:** lista con nombre, dirección y teléfono; abrir, editar y cerrar. Al cerrar, si la API responde `422` (tiene barberos o turnos), mostrar el `message`.
3. **Personal por sucursal:** para cada sucursal, el gerente actual con "Designar" (por email) y "Quitar", y la lista de barberos con asignar y quitar. Una sucursal tiene un solo gerente: si ya hay uno, ocultar "Designar" o mostrar el error de la API.
4. **Turnos de toda la barbería:** selector de sucursal ("Todas" por defecto → `?shop_id=`), y **mostrar la sucursal en cada turno** (`shop.name`), porque ahora hay varias.
5. **Marca:** formulario con logo, fondo y color (`<input type="color">` más campo de texto `#RRGGBB`), vista previa, "Guardar" y "Quitar" por imagen. Ver sección 4.5.

### Barbero
Sin cambios, salvo que ahora recibe la marca de su barbería.

---

## 7. Tiempo real y avisos

- El gerente escucha el mismo canal privado que los demás: `App.Models.User.{id}`, y recibe `.appointment.queue.changed` cuando cambia la cola **de su sucursal** (no de otras). El evento sigue trayendo solo `{ barber_id }`: al recibirlo, volver a pedir los turnos.
- El owner lo recibe por cualquier sucursal de su barbería.
- Forma del mensaje `notification` (esto figuraba como "sin documentar" en `pendientes-backend.md`): llega el objeto con `kind`, `title`, `body`, `appointment_id`, `starts_at`, más `id` y `type` que agrega Laravel. Los valores de `kind` son `requested`, `confirmed`, `started`, `duration_changed`, `rescheduled`, `reminder`, `cancelled_by_shop`, `cancelled_by_client` y `no_show`. Los avisos de `confirmed` y `reminder` ahora incluyen el nombre de la sucursal en el texto.
- Los avisos de "turno nuevo" siguen yendo solo al barbero, no al gerente.

---

## 8. Cambios de seguridad que pueden sorprender

- `PATCH /users/{user}/role` ahora solo permite a un owner pasar a `employed` o `client` a personal **de su propia barbería** (nunca a otros owners ni gerentes). Antes cualquier owner podía cambiar a cualquiera. Si alguna pantalla lo usaba para crear barberos, usar en su lugar `POST /shops/{id}/barbers`.
- Un `employed` **sin sucursal** (como los que gestionaban productos de la tienda vieja) ya no se puede crear por API.
- Sigue sin haber forma de crear el **primer owner** desde la API. Se hace por base de datos (`User::where('email', …)->update(['role' => 'owner'])` en `php artisan tinker`). Está pendiente un comando de consola para eso.

---

## 9. Probar

Usuarios de prueba existentes (contraseña `password123`): `owner@test.com`, `bruno@test.com`, `marcos@test.com`, `ana@test.com`. Tras `php artisan migrate`, `owner@test.com` ya tiene su barbería y su sucursal.

Para tener un gerente y una segunda sucursal, sin tocar la base de datos:

1. Iniciar sesión como `owner@test.com` y abrir una segunda sucursal (`POST /shops`).
2. Registrar un usuario nuevo (`POST /register`), por ejemplo `marta@test.com`.
3. Como owner: `POST /shops/{id}/manager` con `{ "email": "marta@test.com" }`.
4. Mover un barbero a la sucursal nueva: `POST /shops/{id}/barbers` con su email (se traslada si no tiene turnos activos).

Casos que vale la pena cubrir con tests (Vitest) y en el e2e:

- [ ] Un gerente inicia sesión y cae en `/gerente`; si abre `/owner` o `/barbero` lo redirige a su inicio.
- [ ] Un turno de la sucursal A no aparece en la lista del gerente de la B.
- [ ] El owner filtra por sucursal y cada turno muestra a cuál pertenece.
- [ ] Un owner sin barbería ve el alta de barbería; después de crearla puede abrir sucursales.
- [ ] El cliente con dos barberías y varias sucursales llega a reservar en la correcta.
- [ ] Subir logo, fondo y color cambia la cabecera sin recargar; "Quitar" vuelve al diseño por defecto.
- [ ] Un color muy claro (`#ffffff`) y uno muy oscuro (`#000000`) dejan el texto de la cabecera legible.
- [ ] Un archivo SVG o de más de 2 MB como logo muestra el error y no sube nada.
- [ ] Designar un segundo gerente en la misma sucursal muestra el error de la API.

---

## 10. Relación con `pendientes-backend.md`

| Pendiente anotado | Estado |
| --- | --- |
| README del backend sin documentar endpoints | Resuelto: el `README.md` del backend documenta turnos, sucursales, notificaciones, push, gerente y marca (y dice React). |
| Forma del mensaje `notification` | Documentada en la sección 7. |
| `User::$fillable` sin `shop_id` ni `role` | Es a propósito: `shop_id`, `business_id` y `role` solo se asignan por los endpoints de asignación, nunca por entrada del usuario. En seeders usar `forceFill` o `User::unguarded()`. |
| Turnos corridos (cuántos se movieron) | Sigue pendiente. |
| Próximo horario libre | Sigue pendiente. |
| Horario de atención de la sucursal | Sigue pendiente. |
| Primer owner por API | Sigue pendiente (ver sección 8). |
| Rol en sesión abierta | Sigue igual (ver sección 3). |
