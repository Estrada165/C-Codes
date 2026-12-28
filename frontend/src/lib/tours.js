// StreamPanel · Pasos de las guías (ver components/Tour.jsx)
// target: selector del elemento que se ilumina (puede ser una lista; se usa el primero visible).
// Sin target → la tarjeta sale al centro.
export const TOURS = {
  'sv-connect': [
    {
      title: 'Conecta tu tienda StreamVault',
      text: 'Si también vendes en <b>StreamVault</b>, cada cuenta que vendas allá le dará al comprador su propio acceso a este bot de códigos. Sin que tengas que asignar nada a mano.',
    },
    {
      target: '[data-tour="sv-card"]',
      title: 'Aquí se conecta',
      text: 'Esta tarjeta muestra si tu tienda ya está conectada y cuándo la usó por última vez.',
    },
    {
      target: ['[data-tour="sv-key"]', '[data-tour="sv-generate"]'],
      title: 'Genera tu clave',
      text: 'Toca <b>Generar clave</b> y cópiala. Por seguridad <b>solo se muestra una vez</b>: si la pierdes, genera otra (la anterior deja de funcionar).',
    },
    {
      title: 'Pégala en StreamVault',
      text: 'En tu tienda StreamVault entra a <b>Configuración → Bot de códigos</b>, pega la clave y toca <b>Conectar</b>. Listo: ya están enlazados.',
    },
    {
      target: '[data-tour="nav-streamvault"]',
      title: 'Tus ventas, aquí',
      text: 'En <b>Ventas StreamVault</b> verás qué correo se vendió, a quién, por cuántos días y si ya pidió códigos.',
    },
  ],

  'sv-sales': [
    {
      title: 'Ventas por StreamVault',
      text: 'Cada pedido de tu tienda crea aquí un <b>acceso propio</b> para el comprador: un código que solo ve ese correo, con los tipos de código que elegiste y hasta la fecha del pedido.',
    },
    {
      target: '[data-tour="sv-tiles"]',
      title: 'Resumen',
      text: 'Accesos activos, los que vencen pronto y cuántos ya pidieron códigos.',
    },
    {
      target: '[data-tour="sv-filter"]',
      title: 'De dónde viene cada acceso',
      text: '<b>StreamVault</b> = llegó por una venta de tu tienda. <b>Manual</b> = lo creaste tú aquí. Puedes ver ambos juntos.',
    },
    {
      target: '[data-tour="sv-row"]',
      title: 'Quién compró',
      text: 'Ves el correo, la plataforma, el cliente con su WhatsApp, el distribuidor que lo vendió y el número de pedido.',
    },
    {
      target: '[data-tour="sv-actions"]',
      title: 'Lo mismo de siempre',
      text: 'Copia el enlace, envíalo por WhatsApp, cambia la fecha o los tipos de código, prueba el correo o pausa el acceso. <b>Al renovar o anular en StreamVault se actualiza solo.</b>',
    },
  ],

  'sv-sales-admin': [
    {
      title: 'Accesos por StreamVault',
      text: 'Todos los accesos creados por las tiendas StreamVault de tus proveedores, y los manuales.',
    },
    {
      target: '[data-tour="sv-provider"]',
      title: 'Filtra por proveedor',
      text: 'Elige un proveedor para ver solo sus ventas.',
    },
    {
      target: '[data-tour="sv-row"]',
      title: 'Proveedor y comprador',
      text: 'Cada fila dice a qué proveedor pertenece, qué correo se vendió y quién lo compró.',
    },
    {
      target: '[data-tour="sv-actions"]',
      title: 'Mismas acciones',
      text: 'Puedes editar la fecha, los tipos de código, el WhatsApp, probar el correo o pausar el acceso.',
    },
  ],

  /* ═══════════ Guías de cada pantalla (salen la primera vez) ═══════════ */

  // ── PROVEEDOR ──
  'p-inicio': [
    { title: '¡Bienvenido a tu panel!', text: 'Desde aquí manejas tus correos, a quién se los das y los códigos que piden. Te mostramos lo principal en 1 minuto.' },
    { target: ['.dash-stats', '.tiles'], title: 'Tu resumen', text: 'Correos, distribuidores, códigos pedidos y lo que vence pronto.' },
    { target: ['[data-tour="nav-app-emails"]', '[data-tour="menu-btn"]'], title: '1 · Registra tus correos', text: 'Agrega los correos de tus cuentas (con su clave de aplicación) y vincula sus plataformas: Netflix, Disney+, etc.' },
    { target: ['[data-tour="nav-app-invite-codes"]', '[data-tour="menu-btn"]'], title: '2 · Crea códigos de acceso', text: 'Cada distribuidor o cliente entra con un código único, sin contraseña. Tú decides hasta cuándo.' },
    { target: ['[data-tour="nav-app-assignments"]', '[data-tour="menu-btn"]'], title: '3 · Asigna correos', text: 'Dale a cada código los correos que puede usar y qué tipos de código puede pedir.' },
    { target: ['[data-tour="nav-app-codes"]', '[data-tour="menu-btn"]'], title: 'Obtener código', text: 'Tú también puedes sacar códigos de cualquiera de tus correos cuando quieras.' },
    { target: ['[data-tour="nav-streamvault"]', '[data-tour="menu-btn"]'], title: 'Ventas StreamVault', text: 'Si conectas tu tienda, cada venta crea su acceso sola y la ves aquí.' },
    { target: '[data-tour="tour-btn"]', title: 'Ayuda en cada pantalla', text: 'Toca el «?» junto al título para ver la ayuda, repetir la guía o saber qué significa cada ícono.' },
  ],
  'p-correos': [
    { title: 'Tus correos', text: 'Aquí registras los correos de tus cuentas. El bot entra a su buzón para leer los códigos que llegan.' },
    { target: '[data-tour="page-action"] > *', title: 'Agregar correo', text: 'Pon el correo y su <b>contraseña de aplicación</b> (Gmail: se crea en tu cuenta de Google → Seguridad). Se prueba la conexión al guardar.' },
    { target: '.tiles', title: 'Estado', text: 'Cuántos correos tienes, cuántos conectan bien y cuáles tienen problemas.' },
    { target: '.group-card', title: 'Cada correo', text: 'Vincula plataformas con <b>+ Plataforma</b> (con fecha de vencimiento si quieres), prueba la conexión, edítalo o pausa.' },
  ],
  'p-codigos-acceso': [
    { title: 'Códigos de acceso', text: 'Son la «llave» de cada distribuidor o cliente: entra con el código, sin correo ni contraseña.' },
    { target: '[data-tour="page-action"] > *', title: 'Nuevo código', text: 'Ponle un nombre (a quién se lo das), WhatsApp y cuántos días dura.' },
    { target: '.toolbar', title: 'Busca y filtra', text: 'Activos, vencidos o pausados.' },
    { target: '.code-card', title: 'Cada código', text: 'Copia el enlace de invitación, envíalo por WhatsApp, cambia la vigencia, pausa o elimina. Los que dicen <b>StreamVault</b> llegaron por una venta de tu tienda.' },
  ],
  'p-asignaciones': [
    { title: 'Asignaciones', text: 'Aquí decides qué correos ve cada código de acceso.' },
    { target: '[data-tour="page-action"] > *', title: 'Nueva asignación', text: 'Elige el correo, la plataforma, el código de acceso y <b>qué tipos de código</b> podrá pedir (inicio de sesión, hogar, viaje…).' },
    { target: '.tiles', title: 'Resumen', text: 'Cuántas asignaciones tienes y cuántas vencen pronto.' },
    { target: '.group-card', title: 'Cada correo asignado', text: 'Cambia los tipos permitidos, la fecha o quita la asignación cuando el cliente no renueve.' },
  ],
  'p-obtener': [
    { title: 'Obtener código', text: 'Saca el código más reciente que llegó a un correo, sin entrar al buzón.' },
    { target: '[data-tour="codes-form"]', title: 'Elige correo y plataforma', text: 'Primero el correo, luego la plataforma y el tipo de código.' },
    { target: '[data-tour="codes-fetch"]', title: 'Obtener', text: 'Pide el código en la app (Netflix, Disney+…) y luego toca aquí. Si llega un enlace (hogar, viaje), también se muestra.' },
  ],
  'p-config': [
    { title: 'Configuración', text: 'Tu panel con tu marca, la conexión con tu tienda y tu cuenta.' },
    { target: '[data-tour="tab-panel"]', title: 'Mi panel', text: 'Nombre, logo y color que ven tus distribuidores al entrar con su código.' },
    { target: '[data-tour="tab-store"]', title: 'Tienda StreamVault', text: 'Conecta tu tienda para que cada venta cree su acceso solo.' },
    { target: '[data-tour="tab-notif"]', title: 'Notificaciones', text: 'Actívalas para recibir avisos de vencimiento en tu celular.' },
    { target: '[data-tour="tab-security"]', title: 'Seguridad', text: 'Cambia tu contraseña cuando quieras.' },
  ],

  // ── DISTRIBUIDOR ──
  'd-inicio': [
    { title: '¡Bienvenido!', text: 'Aquí sacas los códigos de las cuentas que te asignaron. Te mostramos cómo en 30 segundos.' },
    { target: '[data-tour="hero-codes"]', title: 'Obtener un código', text: 'Lo más usado: eliges el correo y la plataforma y recibes el código al instante.' },
    { target: '[data-tour="dist-stats"]', title: 'Tus correos', text: 'Cuántos correos tienes, cuántas plataformas activas y cuáles vencen pronto.' },
    { target: ['[data-tour="nav-app-my-emails"]', '[data-tour="menu-btn"]'], title: 'Mis correos', text: 'La lista de correos que te asignaron y hasta cuándo puedes usarlos.' },
  ],
  'd-correos': [
    { title: 'Mis correos', text: 'Los correos que te asignaron, sus plataformas y hasta cuándo puedes usarlos.' },
    { target: '[data-tour="page-action"] > *', title: 'Sacar un código', text: 'Te lleva directo a obtener el código.' },
    { target: '.group-card', title: 'Cada correo', text: 'Ves sus plataformas y los días que te quedan.' },
  ],
  'd-obtener': [
    { title: 'Mis códigos', text: 'Solo ves los correos que te asignaron.' },
    { target: '[data-tour="codes-form"]', title: 'Elige correo y plataforma', text: 'Selecciona el correo y la plataforma. Solo aparecen los tipos de código que tienes permitidos.' },
    { target: '[data-tour="codes-fetch"]', title: 'Pide y obtén', text: 'Primero pide el código en la app (por ejemplo, «Enviar código» en Netflix), espera unos segundos y toca aquí. Luego cópialo con un toque.' },
  ],
}

// Pantalla → guía (por rol). Clave: "rol:/ruta" o solo "/ruta"
export const ROUTE_TOURS = {
  'proveedor:/app': 'p-inicio',
  'proveedor:/app/emails': 'p-correos',
  'proveedor:/app/invite-codes': 'p-codigos-acceso',
  'proveedor:/app/assignments': 'p-asignaciones',
  'proveedor:/app/codes': 'p-obtener',
  'proveedor:/app/settings': 'p-config',
  'proveedor:/app/streamvault': 'sv-sales',
  'distribuidor:/app': 'd-inicio',
  'distribuidor:/app/my-emails': 'd-correos',
  'distribuidor:/app/codes': 'd-obtener',
}
