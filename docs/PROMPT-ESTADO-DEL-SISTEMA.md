Quiero agregar a este proyecto una sección **«Estado del sistema»**, visible solo para el rol administrador. Sirve para medir la velocidad del sitio y de la base de datos, ver los cuellos de botella y reiniciar Supabase de forma programada o automática.

Ya lo hice en otro proyecto mío. Antes de empezar:

1. Revisa el repo **Estrada165/C-Codes** (StreamPanel) y lee primero **`docs/RENDIMIENTO-Y-ESTADO-DEL-SISTEMA.md`**. Ahí está el diagnóstico, cada archivo, la configuración y una receta para portarlo. Tómalo como referencia de funcionamiento y de calidad, no como algo para copiar a ciegas.
2. Después analiza **este** repo a fondo y adapta todo a su estructura:
   - Cómo se autentica y cómo distingue al admin.
   - El cliente de Supabase.
   - El menú lateral, las rutas y los componentes de UI.
   - El tema claro/oscuro y las variables CSS.
   - Cómo se ve en móvil.

## Paso 0 · Detecta la arquitectura y dime cuál es antes de construir

**A) Con backend propio (Node/Express en Railway u otro):** sigue la receta de StreamPanel.
- `metrics.js`: middleware que mide cada petición, más un `fetch` medido y con límite de 25 s para supabase-js.
- `monitor.js`: prueba la base cada minuto, avisa, reinicia de forma programada y se auto-repara.
- `routes/system.js`: rutas solo para admin.

**B) Sin backend (solo frontend en Vercel + Supabase):** hazlo con piezas de Supabase.
- **Edge Function `system-monitor`:**
  - Cada vez que se ejecuta mide la latencia de la API REST del propio proyecto con una consulta mínima a una tabla pequeña.
  - Guarda el resultado en `system_probes` (`at`, `ms`, `ok`) y borra las filas de más de 7 días.
  - Revisa las rachas: si la base está lenta (más de 3 s) o falla 3 veces seguidas, registra una alerta. Si sigue mal unos 10 minutos y la auto-reparación está activa, reinicia (como máximo cada 6 h).
  - Revisa si toca el reinicio programado.
- **`pg_cron` + `pg_net`:** llaman a esa función cada 1–2 minutos. Elige el intervalo cuidando la cuota gratuita de invocaciones y explícame el costo.
- **Edge Function `system-admin`:**
  - Verifica el JWT del usuario y que su rol sea admin en la tabla de perfiles de este proyecto.
  - Expone: estado, medir ahora, guardar horario y reiniciar ahora.
- **Reinicio:** con la Management API, `POST https://api.supabase.com/v1/projects/{ref}/restart`, usando un token personal guardado como **secret de la Edge Function** (`SUPABASE_ACCESS_TOKEN`). **Nunca** en el frontend ni en el repo.
- **Medición del lado del navegador:**
  - Un `fetch` medido para el cliente supabase-js del frontend, que registre en memoria el tiempo por tabla.
  - Una barra de carga superior que aparezca solo si un pedido tarda más de 250 ms.
  - Un aviso discreto si algo tarda más de 5 s: «Conexión lenta, seguimos cargando…».

## Base de datos (proponer el SQL y esperar mi OK antes de aplicarlo)

- Solo cambios que **no borren ni modifiquen datos**.
- Corre el asesor de rendimiento de Supabase y propón índices para las claves foráneas sin índice y para las consultas más frecuentes (revisa `pg_stat_statements` y `pg_stat_user_tables`).
- Tablas nuevas, con RLS activado:
  - `system_config`: horario del reinicio. Por defecto `{"schedule":"weekly","weekday":1,"hour":3,"heal":true}`, es decir, cada lunes a las 03:00 hora de Lima (UTC-5) con auto-reparación activada.
  - `system_restarts`: historial de reinicios (`at`, `reason`: manual/programado/automático, `ok`, `detail`).
  - `system_probes`: solo en la opción B.
- En la opción B, solo el admin puede leer estas tablas, o se leen únicamente a través de `system-admin`.

## La página (solo admin, en el menú lateral)

Usa los mismos componentes y estilos del proyecto. Debe quedar bien en PC y en móvil (390 px).

1. **Veredicto arriba:** «Todo funciona bien», «Algo va más lento de lo normal» o «Hay un problema», más una frase que diga dónde está el cuello de botella. Debe ser coherente con los puntos críticos.
2. **Recorrido de un pedido:** tu conexión → base de datos → respuesta del sitio, con milisegundos y semáforo (verde / amarillo / rojo).
3. **Puntos críticos** escritos en palabras simples, por ejemplo: «La sección Eventos tarda 2,1 s en promedio».
4. **Fichas de resumen** (última hora / 24 h), un **gráfico minuto a minuto** de la base con franjas de lento y muy lento y lectura al pasar el dedo o el ratón, y **barras por hora**.
5. **Tablas por sección y por tabla de Supabase** (pedidos, promedio y p95), con nombres entendibles y no rutas técnicas. Más una lista de **pedidos lentos recientes** (más de 1,5 s).
6. **Tarjeta «Reinicio de la base de datos»:**
   - Frecuencia: desactivado / cada semana / cada 2 semanas.
   - Día y hora de madrugada (00:00–06:00, hora de Lima).
   - Casilla de auto-reparación y texto con el próximo reinicio.
   - Botón «Reiniciar ahora» con confirmación: «1–2 minutos sin datos, no se borra nada».
   - Historial de reinicios.
   - Si falta el token, un aviso con los pasos: supabase.com → Account preferences → Access Tokens → Generate new token → guardarlo en Railway (opción A) o en los secrets de la Edge Function (opción B).
7. **Botón «Medir ahora»** y refresco automático cada 15 s mientras la pestaña esté visible.

**Límites de referencia:**

| Qué se mide | Verde (rápido) | Amarillo (lento) | Rojo (muy lento) |
|---|---|---|---|
| Tu conexión | menos de 400 ms | hasta 1 s | 1 s o más |
| Base de datos | menos de 700 ms | hasta 2 s | 2 s o más |
| Cada sección | menos de 900 ms | hasta 2,5 s | 2,5 s o más |

Ajústalos si alguna sección hace algo pesado por naturaleza.

## Avisos

- Si el proyecto ya tiene notificaciones push, avisa al admin cuando la base esté lenta 3 minutos seguidos y cuando vuelva a la normalidad.
- Si no tiene push, muestra un banner para el admin dentro del sitio. Que no tumbe nada si falla.

## Reglas de trabajo

- Cambios quirúrgicos: no romper nada de lo que ya funciona.
- Trabaja en una rama de prueba y dime los pasos exactos para probarla.
- Antes de cualquier SQL o cambio en Supabase, muéstramelo y espera mi OK, aunque sea solo un índice.
- Si existe una caché de API, que nunca guarde las rutas de estado.
- Verifica el build, que las rutas de estado den 401/403 sin sesión de admin, y que se vea bien en PC y en móvil.
- Al terminar, deja en el repo `docs/RENDIMIENTO-Y-ESTADO-DEL-SISTEMA.md`, adaptado a este proyecto, y un `CLAUDE.md` que apunte a él.
- Responde en español, conciso y con archivos completos.
