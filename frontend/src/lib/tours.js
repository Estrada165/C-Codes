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
}
