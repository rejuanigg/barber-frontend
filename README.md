# Sweet Store · Turnos de barbería (frontend)

React + Vite, React Router, Zustand (sesión), TanStack Query (datos), axios, Laravel Echo (Reverb) y Web Push.
Brief original: `docs/brief.md`. Backend: `/home/esteban/Projects/sweet-store` (no se modifica).

## Uso
```bash
cp .env.example .env     # VITE_API_URL y VITE_REVERB_*
npm install
npm run dev              # http://localhost:5173
npm run lint
npm test                 # Vitest + Testing Library
E2E_BARBER_EMAIL=… E2E_BARBER_PASSWORD=… E2E_BARBER_NAME=… npm run e2e   # Playwright, requiere API local
```

## Estructura
- `src/lib`: API (axios), zona horaria del comercio, reglas de estados (`status.js`), errores, push, echo.
- `src/hooks`: turnos y acciones de barbero, tiempo real con sondeo de respaldo, cuenta regresiva.
- `src/pages/{client,barber,manager,owner,shared}`: pantallas por rol (cliente, barbero, gerente, owner). Guardas en `components/Guards.jsx`.
- `src/components`: base (`ui.jsx`, `BottomSheet.jsx`), tarjeta y diálogo de turno, layout. Tokens de diseño en `src/styles.css` (variables CSS).
- `docs/`: brief, prompt de diseño y pendientes para backend.

## Pendientes para backend
Ver `docs/pendientes-backend.md`.

## Backend local (cómo se levantó)
```bash
docker run -d --name sweet-mariadb -p 3306:3306 -e MARIADB_ROOT_PASSWORD=root \
  -e MARIADB_DATABASE=sweet_store -e MARIADB_USER=sweet -e MARIADB_PASSWORD=secret mariadb:11
cd /home/esteban/Projects/sweet-store
php artisan migrate && php artisan serve --port=8000 & php artisan reverb:start & php artisan queue:work &
```
Usuarios de prueba (contraseña `password123`): `owner@test.com` (owner de la barbería), `marta@test.com` (gerente de la sucursal 2, cargada por API), `bruno@test.com`, `marcos@test.com` (barberos), `ana@test.com` (cliente).

## Barbería, sucursales, gerente y marca
- Una barbería (`business`) tiene varias sucursales (`shops`). El cliente elige barbería y sucursal (se salta el paso si hay una sola opción).
- Roles: `client`, `employed` (barbero, `/barbero`), `manager` (gerente, `/gerente`), `owner` (`/owner`). El owner tiene `business_id`; el resto de la plantilla, `shop_id`.
- Marca: el owner sube logo, fondo y color en `/owner/marca`. `src/lib/brand.js` deriva los colores de texto con contraste ≥ 4,5:1 para cualquier color; `src/store/brand.js` los aplica como variables CSS sin recargar. Sin marca, se usa el diseño por defecto.
