# Pendientes para backend

Cosas que el frontend necesita o que difieren del brief. No se resolvieron con atajos en el frontend.

## Faltan datos o endpoints
- **Turnos corridos:** `PATCH /appointments/{id}/duration` y `/status` no dicen cuántos turnos se corrieron. El frontend compara la cola antes y después ("2 turnos se corrieron").
- **Próximo horario libre:** no hay endpoint; cuando nadie está libre solo se dice "Nadie está libre a esa hora".
- **Horario del comercio:** no hay endpoint de horas de atención. La grilla de reserva sale de la unión de los horarios de `GET /shops/{id}/barbers`.
- **Primer owner:** no hay forma de crear al primero desde la API (`PATCH /users/{user}/role` exige ser owner). Hubo que cargarlo por base de datos.
- **Rol en sesión abierta:** al sumar o quitar a un barbero, su sesión sigue con el rol anterior hasta volver a pedir `/me`.

## Resuelto en el backend (ya no es pendiente)
- README del backend documenta los endpoints; la forma de la notificación está documentada.
- `User::$fillable` sin `shop_id`/`role` es intencional (evita asignación masiva de privilegios). Para sembrar datos se usa la API o SQL.
- Barbería con varias sucursales, rol `manager` y marca (logo, fondo, color): implementados en el frontend según `backend-sucursales-gerente-marca.md`.

## Diferencias entre mockup y API
- **Registro:** el mockup pide "Repetir contraseña"; la API solo recibe `name`, `email` y `password`. La repetición se valida en el navegador y no se envía.
