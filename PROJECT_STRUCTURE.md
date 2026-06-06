# Estructura general del proyecto

Breve descripción de las carpetas y archivos principales.

- agenda-terapeutas-api/
  - `server.js`: arranque del servidor Fastify, CORS y registro de rutas.
  - `routes/`: endpoints (ej. `auth.js`, `citas.js`, `pacientes.js`).
  - `plugins/`: plugins de Fastify (ej. `auth.js` para JWT y utilidades).
  - `db/`: configuración DB (`client.js`), migraciones (`migrate.js`) y `schema.sql`.

- agenda-terapeutas-web/
  - `index.html`, `vite.config.js`, `package.json` (Vite + React).
  - `src/`
    - `App.jsx`: ruteo y guardias de autenticación.
    - `components/`: UI (auth, pacientes, terapeutas, calendario, etc.).
    - `services/authService.js`: lógica de autenticación, manejo de tokens y llamadas protegidas.
    - `db/`: Dexie (base offline) y semillas.

- Variables de entorno:
  - `.env` / `.env.example` (ej. `VITE_API_URL`, `DATABASE_URL`).

Notas rápidas:
- El backend usa refresh tokens en HttpOnly cookie y emite `accessToken` al frontend.
- El frontend guarda `accessToken` en memoria y escucha eventos de sesión para actualizar la UI.
- Para debugging: reinicia backend y borra cookies del navegador si hay problemas con `/auth/refresh`.
