# StreamPanel · Rendimiento, fluidez y «Estado del sistema»

> **Para Claude (otro chat de la misma cuenta):** este archivo explica qué se hizo en este repo
> (`Estrada165/C-Codes`, StreamPanel) para quitar cuellos de botella y vigilar la velocidad, y
> **cómo llevar lo mismo a otro proyecto** (React/Vite + Node/Express + Supabase, desplegado en
> Vercel + Railway). Sigue la sección 6 paso a paso. Antes de aplicarlo, lee el repo destino:
> su forma de autenticar, su cliente de Supabase y su menú lateral cambian entre proyectos.
>
> Reglas de Carlos que siguen vigentes: cambios quirúrgicos que no rompan lo que ya funciona,
> en la base de datos solo cambios que no borren datos, proponer antes de tocar producción,
> y entregar archivos completos.

Versión: v3.4 (28/12/2026). v3.3 = Estado del sistema · v3.4 = limpieza del historial, dashboard en un pedido, actualización al instante y registro de actividad (sección 9).

---

## 1. Qué pasó (el diagnóstico)

- **Síntoma:** el login tardaba unos 5 s, el dashboard casi 1 minuto y la primera carga de cada sección era lenta.
- **Medición:**
  - Railway respondía `/api/health` en 0,2–0,4 s, así que el backend estaba bien.
  - Todo lo que tocaba Supabase tardaba entre 3 y 79 s.
- **Base de datos:**
  - `pg_stat_statements` mostraba consultas de 3 a 30 ms, así que el SQL no era el problema.
  - Los `edge_logs` de Supabase (`response.origin_time`) pasaron de **~0,5 s a ~9 s de promedio** desde cierta hora.
  - Los `postgrest_logs` repetían `Warp server error: Thread killed by timeout manager`.
  - La conexión de PostgREST llevaba **122 días** sin reiniciarse.
- **Causa:** la capa API de Supabase (PostgREST y el pooler) se quedó atascada. No fue el código ni el volumen de datos.
- **Solución inmediata:** reiniciar el proyecto en Supabase (Project Settings → General → Restart project).
  - Tarda 1–2 minutos y no borra datos.
  - Después del reinicio, el login bajó a 0,6–0,9 s.

**Cómo diagnosticarlo en otro proyecto** (con el conector de Supabase):

1. Mide con `curl -w "%{time_total}"` un endpoint que no use la base (`/api/health`) y otro que sí la use.
2. Consulta `pg_stat_statements` para ver si el SQL es lento.
3. Usa `query_logs`: `edge_logs` agrupado por hora con `avg(response.origin_time)`, y `postgrest_logs` para buscar errores.
4. Revisa `get_advisors(performance)` para ver claves foráneas sin índice.
5. Si el SQL es rápido pero `origin_time` es alto, el problema es la capa API, y **lo arregla un reinicio**.

---

## 2. Qué se cambió en la base de datos (ya aplicado, no borra datos)

Archivo: `backend/sql/2026-12_estado_sistema.sql`

- **13 índices** sobre las claves foráneas que marcaba el asesor de Supabase, más índices compuestos para el historial de códigos:
  - `codes_log (email_id, platform_id, created_at desc)`
  - `codes_log (user_id, created_at desc)`
  - y otros sobre `assignments`, `emails`, `vinculations`, `users` e `invite_codes`.
- **2 tablas nuevas** (con RLS activado y sin políticas: solo las usa el backend con la service key):
  - `system_config`: horario del reinicio, con la fila `key='restart'`.
  - `system_restarts`: historial de reinicios (manual, programado o automático).

Después de crear índices, el asesor los mostrará como «Unused Index» unos días. Es normal: se van usando con el tráfico.

---

## 3. Backend: qué hace cada archivo

| Archivo | Qué hace |
|---|---|
| `backend/src/metrics.js` | Guarda **en memoria** las últimas 5000 peticiones y llamadas a Supabase, y 180 mediciones de la base. Exporta: `middleware` (mide cada petición `/api/*`, agrupada por ruta con los ids reemplazados por `:id`), `timedFetch` (fetch para supabase-js que mide cada llamada por tabla y **la corta a los 25 s**), `recordProbe` y `summary(windowMs)` (promedio, p95, errores, por hora y pedidos lentos de más de 1,5 s). |
| `backend/src/supabase.js` | `createClient(url, key, { global: { fetch: timedFetch } })`, para que todas las llamadas a Supabase se midan y tengan límite de espera. |
| `backend/src/monitor.js` | Cada minuto mide la base con `select id from platforms limit 1`. Ver la tabla de reglas de abajo. |
| `backend/src/routes/system.js` | Solo admin (`authMiddleware` + `adminOnly`). `GET /api/system/status?window=1h\|24h`, `POST /api/system/probe`, `PUT /api/system/config`, `POST /api/system/restart`. |
| `backend/src/index.js` | Monta `metrics.middleware` antes de las rutas, monta `/api/system` y llama a `monitor.start()` en el `listen`. |

**Reglas de `monitor.js`:**

| Situación | Qué hace |
|---|---|
| Más de 3 s o error, **3 minutos seguidos** | Envía una notificación push a los administradores. Cuando la base se recupera, envía «normal de nuevo». |
| Lenta **10 minutos seguidos**, con la auto-reparación activada | Reinicia Supabase solo, como máximo una vez cada 6 h. |
| Llega el día y la hora programados (hora de Lima, UTC-5) | Reinicio programado, semanal o cada 2 semanas. |

Durante los 5 minutos siguientes a un reinicio no cuenta los fallos.

**Cómo reinicia:** usa la Management API de Supabase, `POST https://api.supabase.com/v1/projects/{ref}/restart` con `Authorization: Bearer <SUPABASE_ACCESS_TOKEN>`.

- El `ref` se toma del subdominio de `SUPABASE_URL`, o de `SUPABASE_PROJECT_REF` si está definida.
- Guarda la configuración en memoria por si la base no responde.

Los avisos usan `push.sendToUser` (Web Push con VAPID) de `backend/src/push.js`. Si el proyecto destino no tiene push, los avisos se omiten solos, porque `notifyAdmins` está dentro de un try.

---

## 4. Frontend: qué hace cada archivo

| Archivo | Qué hace |
|---|---|
| `frontend/src/pages/System.jsx` | La página **Estado del sistema** (ruta `/app/sistema`, solo admin). Ver el detalle de abajo. |
| `frontend/src/lib/netActivity.js` | Envuelve `window.fetch` y cuenta los pedidos en curso a la API. **Se instala antes que la caché** (`installNetActivity()` y después `installApiCache()` en `main.jsx`), así solo cuenta los pedidos reales. |
| `frontend/src/components/TopProgress.jsx` | Barra fina arriba que aparece solo si un pedido tarda más de 250 ms. Si algo tarda más de 5 s, muestra el aviso «Conexión lenta, seguimos cargando…». Montada en `Layout.jsx`. |
| `frontend/src/components/ui.jsx` | `PageLoader` ahora dibuja siluetas de filas (skeleton). `PageSkeleton` es la silueta de una página entera y es el *fallback* del `Suspense` en `Layout.jsx`. |
| `frontend/src/lib/apiCache.js` | Ya existía: caché de los GET con stale-while-revalidate. Se agregó `'/system/'` y `'/health'` a `SKIP` para que esas rutas nunca se guarden en caché. |
| `App.jsx` / `Sidebar.jsx` | Ruta perezosa `sistema` con `PrivateRoute roles={['admin']}` y enlace «Estado del sistema» (icono `Activity`) en el grupo Admin. |
| `index.css` | Bloques «v3.3 · CAPA DE PERCEPCIÓN» y «v3.3 · ESTADO DEL SISTEMA» (clases `top-progress`, `slow-net`, `sk-*` y `sys-*`), adaptables a móvil por debajo de 900 px y de 640 px. |

**Contenido de `System.jsx`, de arriba abajo:**

1. Veredicto: todo bien, algo lento o problema, y dónde está el cuello de botella.
2. Recorrido de un pedido: **tu conexión** (ping desde el navegador a `/api/health`) → **base de datos** (prueba del servidor a Supabase) → **respuesta del panel** (promedio por sección, sin contar «Obtener código»).
3. Puntos críticos, escritos en palabras.
4. Fichas de resumen (última hora o 24 h).
5. Gráfico de la base minuto a minuto, con franjas amarilla y roja.
6. Barras por hora.
7. Tablas por sección y por tabla de Supabase.
8. Pedidos lentos recientes.
9. Tarjeta de reinicio: horario, auto-reparación, «Reiniciar ahora» e historial.
10. Información del servidor.

Se actualiza cada 15 s mientras la pestaña está visible.

**Límites (verde / amarillo / rojo)**, en la constante `LIMITS`:

| Qué se mide | Verde (rápido) | Amarillo (lento) | Rojo (muy lento) |
|---|---|---|---|
| Tu conexión | menos de 400 ms | hasta 1 s | 1 s o más |
| Base de datos | menos de 700 ms | hasta 2 s | 2 s o más |
| Cada sección | menos de 900 ms | hasta 2,5 s | 2,5 s o más |
| «Obtener código» (lee IMAP) | menos de 8 s | hasta 15 s | 15 s o más |

Los nombres legibles de cada ruta están en `SECTION_NAMES` y los de las tablas en `TABLE_NAMES`. **Hay que adaptarlos en cada proyecto.**

---

## 5. Configuración (una sola vez por proyecto)

1. **Token de Supabase:** supabase.com → foto → *Account preferences → Access Tokens* → *Generate new token*.
   - Da control total de la cuenta: va **solo** en Railway, nunca en el frontend ni en el repo.
2. **Railway** → backend → *Variables*:
   - `SUPABASE_ACCESS_TOKEN=<token>` (obligatoria para reiniciar).
   - `SUPABASE_PROJECT_REF=<ref>` (opcional, si `SUPABASE_URL` es un dominio propio).
3. En el panel: *Estado del sistema* → tarjeta «Reinicio de la base de datos».
   - Por defecto: **cada lunes a las 03:00 (Lima)**, con auto-reparación activada.
   - Sin el token, la tarjeta dice «Falta configurar». Los avisos push funcionan igual.

---

## 6. Cómo portarlo a otro proyecto (receta para Claude)

1. **Leer el repo destino.**
   - Cliente de Supabase en el backend (¿usa supabase-js con la service key, o `pg`?).
   - Middleware de autenticación y cómo distingue al admin.
   - Menú lateral, rutas, componentes de UI y variables CSS.
   - ¿Tiene Web Push?
2. **Base de datos** (con el OK de Carlos):
   - Correr `get_advisors(performance)` y crear los índices de las claves foráneas sin índice que marque.
   - Crear `system_config` y `system_restarts`: copiar la parte 2 de `backend/sql/2026-12_estado_sistema.sql`.
3. **Backend.**
   - Copiar `metrics.js`, `monitor.js` y `routes/system.js`.
   - Enchufar `timedFetch` en su `createClient`.
   - En `monitor.probe()`, cambiar `platforms` por una tabla pequeña que exista en ese proyecto.
   - Ajustar los `require` de auth y push. Si no hay push, `notifyAdmins` puede quedar vacío.
   - En `index.js`: `metrics.middleware` antes de las rutas, `/api/system` y `monitor.start()`.
   - Si el proyecto usa `pg` en lugar de supabase-js, medir las consultas envolviendo `pool.query` y no usar `timedFetch`.
4. **Frontend.**
   - Copiar `System.jsx`, `TopProgress.jsx` y `netActivity.js`, y los bloques CSS v3.3.
   - Reemplazar los imports de `components/ui` (`PageHeader`, `Tiles`, `Notice`, `ConfirmDialog`, `Chip`, `CheckRow`, `EmptyState`), `Select` y `toast` por los equivalentes del proyecto destino, o copiarlos.
   - Adaptar `SECTION_NAMES` y `TABLE_NAMES` a sus rutas y tablas.
   - Ruta solo admin y enlace en el menú.
   - `installNetActivity()` en `main.jsx`, **antes** de cualquier otra envoltura de fetch.
   - `<TopProgress />` en el layout.
   - Si tiene caché de API, excluir `/system/` y `/health`.
5. **Probar.**
   - `vite build` sin errores.
   - `curl` a `/api/system/status` sin token debe dar 401.
   - Revisar la página en PC (1440 px) y en móvil (390 px).
6. **Desplegar.** Subir a `main` **solo si Carlos lo pide explícitamente**. Luego recordarle que agregue `SUPABASE_ACCESS_TOKEN` en Railway.

---

## 7. Otras optimizaciones que ya tenía StreamPanel (v3, por si el otro proyecto no las tiene)

**Frontend:**
- Caché de GET en memoria (`lib/apiCache.js`): 10 s frescos y 5 min mostrando lo viejo mientras se actualiza. Une los pedidos duplicados y se limpia con cualquier POST, PATCH o DELETE.
- Secciones perezosas (`lazy`) con precarga en tiempo libre (`requestIdleCallback`).
- Fuentes alojadas en el propio panel (`@fontsource-variable`), en lugar de Google Fonts.
- Iconos de lucide en un solo *chunk* (`manualChunks` en `vite.config.js`).

**Backend:**
- `compression()` en Express.
- No devolver campos pesados o sensibles en las listas (p. ej. las contraseñas de correo en `GET /emails`).
- Límite de peticiones por usuario en las rutas costosas: códigos, 30 por minuto, con respuesta 429.

---

## 8. Pendientes sugeridos

- **Mover Railway a US East.** Queda más cerca de São Paulo (`sa-east-1`) que US West, así que cada consulta tardaría menos.
- (Hecho en v3.4: historial liviano y limpieza mensual; ver sección 9.)

---

## 9. v3.4 · Más velocidad, tiempo real y auditoría

### 9.1 Historial de códigos liviano + limpieza mensual
- `dashboard.js` y `GET /codes/history` ya **no piden la columna `html`** (constante `LOG_COLS`). El HTML solo se usa al mostrar un código (`POST /codes/fetch`).
- **Limpieza automática** en `monitor.js` (`runCleanup`), cada día a las **04:00 de Lima**:
  - Modo `previous` (por defecto): conserva el mes actual y el anterior.
  - Modo `current`: solo el mes actual (cada día 1 el historial empieza vacío).
  - Borra filas completas de `codes_log` anteriores al corte, y del `audit_log` lo que tenga más de 90 días.
  - Configuración en `system_config` (clave `retention`).
  - Rutas: `PUT /api/system/retention` y `POST /api/system/cleanup`.
  - Tarjeta «Limpieza del historial de códigos» en Estado del sistema.
- Primera limpieza (28/12/2026): se borraron 2.828 filas anteriores al 1/11/2026. Antes se exportó un CSV de respaldo sin el HTML, que tiene Carlos.
- Efecto: los contadores de uso por distribuidor (Asignaciones, StreamVault) cuentan solo el periodo conservado.

### 9.2 Dashboard del proveedor en un solo pedido
- `GET /api/dashboard` (proveedor) devuelve también `prov: { codes, assignmentsCount, activity }`. Antes eran 4 pedidos: `/dashboard`, `/invite-codes`, `/assignments` y `/assignments/activity`.
- La actividad sale de `buildActivity(user)`, exportada desde `routes/assignments.js` y compartida con `GET /assignments/activity`. Agrupa los registros con `Map` en vez de filtrar en bucle.
- El frontend (`Dashboard.jsx`) usa `d.prov` si viene, y si no hace los pedidos separados como respaldo.

### 9.3 Actualización al instante (Server-Sent Events)
- `backend/src/realtime.js`: `GET /api/events?token=…`. Va montado **antes** de `compression()`, porque SSE no se puede comprimir. Manda un latido cada 25 s.
- `changeHook`: después de cada POST/PATCH/PUT/DELETE que sale bien, envía `event: change` con `{ section }`. **No viaja ningún dato**, solo el aviso.
- A quién llega:
  - Admin: recibe todo.
  - Proveedor: sus cambios y los del admin.
  - Distribuidor: los de su proveedor y los del admin.
- No avisa en: auth, push, system, codes/fetch, public.
- Frontend: `lib/realtime.js` (`useRealtime(user.id)` en `Layout.jsx`) abre un `EventSource`; al recibir un aviso llama a `notifyApiChanged()` de `apiCache.js`, que vacía la caché, sube la versión y hace que las páginas con `useApiVersion` recarguen **sin parpadeo**.
- Con la pestaña oculta cierra la conexión; al volver, reconecta y refresca.
- Estado del sistema muestra cuántas pantallas hay conectadas (`live`).
- Para portarlo sin backend: usar **Supabase Realtime Broadcast** o `postgres_changes` en lugar de SSE.

### 9.4 Registro de actividad (auditoría, solo admin)
- Tabla `audit_log`: `at`, `user_id`, `user_name`, `role`, `method`, `route`, `section`, `target`, `status`, `detail` (jsonb), `ip`. Tiene RLS y se conserva 90 días.
- `backend/src/audit.js`, middleware `hook`:
  - Registra los cambios que salen bien y **todos los inicios de sesión, incluidos los fallidos**.
  - Escribe en segundo plano, sin demorar la respuesta.
  - Nunca guarda contraseñas, tokens ni claves (el regex `SECRET_RE` las reemplaza por `••••`).
  - En el login solo guarda el email. En el acceso por código de distribuidor no guarda el código.
- `GET /api/system/audit?days=&section=&q=&before=`: paginado por fecha, con búsqueda por persona, ruta o IP.
- Página `pages/Activity.jsx` (ruta `/app/actividad`, menú Admin → «Registro de actividad»):
  - Agrupada por día, con filtros por sección y rango (hoy / 7 / 30 / 90 días).
  - Aviso de intentos de inicio de sesión fallidos.
  - Detalle desplegable con los campos, la IP y el ID.
  - Las frases legibles están en `ACTIONS`: hay que adaptarlas en cada proyecto.
