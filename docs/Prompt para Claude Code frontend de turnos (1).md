# Prompt para Claude Code: frontend de turnos

## Antes de pegarlo

1. Guardá tu brief original como `docs/brief.md` en la carpeta del frontend.
2. En el [lienzo de mockups](https://claude.ai/artifact/Dmk1XRM8tTD7E8T74dH83B), usá Share › Export para bajar las pantallas en HTML o PNG y ponelas en `docs/mockups/`.
3. Abrí Claude Code en la carpeta del frontend y pegá el bloque de abajo.

## Prompt

```markdown
# Rol y objetivo
Sos el agente de frontend de Sweet Store. Construí la interfaz web de turnos de barbería
(móvil primero) sobre la API Laravel ya terminada en /home/esteban/Projects/sweet-store.

# Fuentes, en orden de prioridad
1. docs/brief.md: API, roles, reglas de negocio, tiempo real, Web Push y aceptación.
2. El README.md y el código del backend (solo lectura): confirman campos y validaciones.
3. docs/mockups/: aspecto y distribución.
Si un mockup contradice al brief o a la API, gana el brief o la API. Avisame la diferencia.
Si falta docs/brief.md, frená y pedímelo.

# Límites
- No modifiques el backend. Lo que falte va a docs/pendientes-backend.md.
- No toques la tienda (/api/products, /api/orders).
- No inventes endpoints ni campos.

# Stack
React + Vite, React Router, Zustand (sesión), TanStack Query, axios, laravel-echo y pusher-js.
Si el repo ya define otras convenciones, respetalas. Variables: VITE_API_URL y VITE_REVERB_*,
documentadas en .env.example.

# Diseño: tokens (definilos como variables CSS)
- Primario verde #1f4d3b, verde oscuro #143528, verde suave #e3eee6 (texto #1f4d3b)
- Texto #14251e, texto secundario #52625a, fondo crema #f5f3ea, superficie #ffffff
- Bordes #e5e1d0 (tarjetas) y #cfcbb8 (campos)
- Dorado #d4ad55 (texto #14251e); nunca dorado como texto sobre blanco
- Dorado claro #f0cd72 (números sobre verde), bordó #8c2f39
- Peligro #b42318; botón peligro secundario: borde #e5b4af, texto #a01f15
- Tipografías: Plus Jakarta Sans 600-800 (títulos y números), Inter 400-700 (texto, 15px)
- Radios: campos 12, botones 14, tarjetas 22, tarjeta principal y encabezado 28,
  hoja modal 28 arriba
- Sombra de tarjeta: 0 6px 18px rgba(20,53,40,.07)
- Botones de 48px de alto; nada táctil por debajo de 44px
- Estados (color + etiqueta de texto siempre):
  Pendiente amarillo (#f0cd72) con borde punteado; Confirmado verde; En curso bordó;
  Completado verde claro (#d6ecd9 / #1d5c33); Cancelado y No se presentó gris (#edebe2 / #444a56)

# Componentes base (crealos primero)
Button (primario, secundario, peligro, peligro secundario, deshabilitado), Card, StatusBadge,
Avatar, Field con error debajo, Switch, Chip, AppHeader (bloque verde redondeado abajo,
campanita con contador), BottomNav (iconos SVG con píldora en la opción activa), BottomSheet,
ConfirmDialog, Toast (aria-live), Skeleton, EmptyState, OfflineBanner.
En pantallas anchas, centrá la app en una columna de 480px como máximo.

# Modales
Hoja inferior con role="dialog", foco atrapado, cierre con Escape, foco devuelto al cerrar,
icono según el tipo (verde: confirmar; rojo suave: destructivo), botón principal con verbo
claro y botón para volver. Mientras se envía, deshabilitá los botones y mostrá el progreso.
Usalos en:
- Confirmar reserva (con nota opcional, 255 máx.)
- Horario ocupado (422): explicar y refrescar la lista
- Cancelar turno (cliente), cancelar turno (barbero u owner), rechazar, no se presentó
- Confirmar turno con duración (pasos de 10, 30 por defecto), ajustar duración (owner)
- Finalizar corte, pausar turnos, editar franjas, reemplazar horario semanal
- Sumar barbero (error 422 bajo el email), quitar barbero, no se puede quitar (turnos activos)
- Activar avisos push, cerrar sesión

# Pantallas
- Público: login, registro.
- Cliente: elegir comercio, reservar, sin barberos libres, mi turno, historial, avisos,
  preferencias.
- Barbero: cola del día, horario semanal, historial, avisos, preferencias.
- Owner: crear comercio, barberos, turnos con filtros, avisos, preferencias.
- Estados: cargando, vacío, error, sin conexión en vivo, 403.
Barbero y owner llegan a Preferencias desde Avisos o desde su navegación.

# Lo que los mockups simulan y vos tenés que hacer de verdad
- Todos los nombres, horas, contadores y textos entre corchetes son de ejemplo.
- Reservar: selector de fecha real y grilla de 10 minutos completa; las pestañas
  Mañana/Tarde filtran. No ofrezcas horas pasadas.
- Los textos de los modales salen del turno o barbero elegido.
- El editor de franjas permite agregar y borrar, y valida solapamientos y fin > inicio.
- "2 turnos se corrieron" se calcula comparando la cola antes y después.
- Preferencias: mostrá email, push y, según available, WhatsApp y SMS.
- Registro: confirmá en el backend qué campos pide antes de armar el formulario.

# Decisiones
- Textos en español con voseo. Excepción: "Hay N personas antes que tú", literal del brief.
- El owner confirma, cancela y ajusta duración; sin Iniciar ni Finalizar.

# Forma de trabajo
1. Explorá el repo y el backend. Mostrame un plan corto y las dudas que bloqueen.
2. Seguí las 7 etapas del brief. Los componentes base van en la etapa 1.
3. Al terminar cada etapa: corré lint, tests y build; probá a 360px de ancho contra la API
   local; resumí qué funciona y qué falta. Esperá mi OK antes de la siguiente.
4. No hagas commit ni push sin pedírmelo.

# Terminado significa
Todos los criterios de aceptación del brief cumplidos y verificados (Vitest + Testing Library
para acciones por estado; Playwright para el flujo cliente → barbero). Si algo no se pudo
verificar, decilo.
```
