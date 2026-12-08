// Páginas institucionales y legales de la tienda (las pide Google Merchant Center):
// quiénes somos, contacto, envíos, cambios y devoluciones, privacidad y cookies.
// Las genera tools/paginas-legales.mjs en site/<slug>/index.html con legalPage() de render.mjs.
// Datos del negocio: los mismos publicados en optimuscars.cl. Marco legal: Ley 19.496 (consumidor)
// y Ley 19.628 (datos personales). Revisar y actualizar ACTUALIZADO si cambia alguna condición.

export const ACTUALIZADO = '2026-11-22';
const WA = 'https://wa.me/56945398710';
const WA_TXT = '+56 9 4539 8710';
const DIR = 'Eduardo Matte 1998, Santiago, Región Metropolitana, Chile';
const MAPA = 'https://maps.app.goo.gl/GPy9juBAGtU9B5haA';
const HORARIO = 'Lunes a viernes de 9:30 a 19:00 · sábados de 9:30 a 16:00 · domingos de 10:00 a 16:00';
const PAGOS = 'transferencia bancaria, tarjeta de débito o crédito y efectivo (en el taller)';

export const PAGINAS_LEGALES = [
  {
    slug: 'quienes-somos',
    nombre: 'Quiénes somos',
    title: 'Quiénes somos | Tienda Optimus Cars · Optimus Cars SPA',
    desc: 'Tienda Optimus Cars es la tienda en línea de Optimus Cars SPA, centro automotriz en Eduardo Matte 1998, Santiago: accesorios, Pisos 5D e instalación en taller.',
    tipo: 'AboutPage',
    html: `
<p><b>Tienda Optimus Cars</b> es la tienda en línea oficial de <b>Optimus Cars SPA</b>, un centro automotriz integral de Santiago de Chile fundado en octubre de 2024 por un equipo con más de 20 años de experiencia en estética automotriz, láminas de seguridad, polarizado y accesorios.</p>
<p>Desde nuestro taller en ${DIR} vendemos e instalamos Pisos Calce Perfecto 5D, protectores de cabina, pisaderas, defensas, barras, iluminación, audio, cámaras y sistemas de seguridad para autos y camionetas. También despachamos a todo Chile.</p>
<h2>Por qué comprar con nosotros</h2>
<ul>
  <li><b>Taller propio:</b> puedes ver los productos e instalarlos en nuestro taller de Santiago.</li>
  <li><b>Asesoría real:</b> te ayudamos a elegir el modelo correcto para tu vehículo antes de comprar.</li>
  <li><b>Calificación 4,9 en Google</b> con 102 reseñas de clientes.</li>
  <li><b>Empresa formal:</b> emitimos boleta o factura electrónica.</li>
</ul>
<p>Conoce también nuestros servicios de taller (láminas de seguridad, polarizado, aire acondicionado, parabrisas, desabolladura y pintura, y más) en <a href="https://optimuscars.cl/">optimuscars.cl</a> y la historia completa del equipo en <a href="https://optimuscars.cl/quienes-somos/">Quiénes somos de Optimus Cars</a>.</p>`,
  },
  {
    slug: 'contacto',
    nombre: 'Contacto',
    title: 'Contacto | Tienda Optimus Cars · WhatsApp y dirección',
    desc: 'Contacta a Tienda Optimus Cars por WhatsApp +56 9 4539 8710 o visítanos en Eduardo Matte 1998, Santiago. Horarios de atención, pedidos y postventa.',
    tipo: 'ContactPage',
    html: `
<p>Atendemos consultas, pedidos, despachos, cambios y garantías por los siguientes canales:</p>
<ul>
  <li><b>WhatsApp:</b> <a href="${WA}" target="_blank" rel="noopener">${WA_TXT}</a> (pedidos, cotizaciones y postventa).</li>
  <li><b>Teléfono:</b> <a href="tel:+56945398710">${WA_TXT}</a></li>
  <li><b>Dirección del taller y retiro:</b> <a href="${MAPA}" target="_blank" rel="noopener">${DIR}</a></li>
  <li><b>Horario de atención:</b> ${HORARIO}.</li>
  <li><b>Instagram:</b> <a href="https://www.instagram.com/optimuscars.cl/" target="_blank" rel="noopener">@optimuscars.cl</a></li>
  <li><b>Sitio del taller:</b> <a href="https://optimuscars.cl/contacto/">optimuscars.cl/contacto</a></li>
</ul>
<p>Respondemos por WhatsApp dentro del horario de atención. Para un pedido, indícanos el código del producto (aparece en cada ficha), la cantidad y la comuna o ciudad de entrega.</p>`,
  },
  {
    slug: 'politica-de-envios',
    nombre: 'Política de envíos',
    title: 'Política de envíos y despacho | Tienda Optimus Cars',
    desc: 'Envíos de Tienda Optimus Cars: retiro en el taller de Santiago, instalación en taller y despacho a todo Chile. Costo y plazo informados antes de pagar.',
    tipo: 'WebPage',
    html: `
<h2>Cómo se hace un pedido</h2>
<p>Agregas los productos al carrito y envías el pedido por WhatsApp. Te confirmamos disponibilidad, el total con despacho y los datos de pago. El pedido queda confirmado una vez recibido el pago. Medios de pago: ${PAGOS}.</p>
<h2>Formas de entrega</h2>
<ul>
  <li><b>Retiro en el taller:</b> sin costo, en ${DIR}, en el horario de atención.</li>
  <li><b>Instalación en el taller:</b> para productos que requieren instalación (pisaderas, defensas, barras, audio, alarmas y otros), agendamos la hora de instalación al confirmar el pedido.</li>
  <li><b>Despacho a domicilio en Santiago:</b> a todas las comunas de la Región Metropolitana.</li>
  <li><b>Despacho a regiones:</b> a todo Chile mediante empresa de transporte.</li>
</ul>
<h2>Costos y plazos</h2>
<p>El costo del despacho depende de la comuna o ciudad de destino y del tamaño del producto. <b>Siempre te informamos el costo y el plazo estimado antes de que pagues</b>, y el precio del producto no cambia. Los pedidos se despachan una vez confirmado el pago; si un producto debe pedirse al proveedor, te avisamos el plazo antes de confirmar.</p>
<h2>Seguimiento y recepción</h2>
<p>Cuando el pedido sale, te enviamos por WhatsApp el número de seguimiento de la empresa de transporte. Al recibir, revisa que el embalaje esté en buen estado; si el producto llega dañado o incompleto, avísanos dentro de las 48 horas siguientes con fotos para gestionar la solución.</p>
<p>Consulta también nuestra <a href="/cambios-y-devoluciones/">política de cambios y devoluciones</a>.</p>`,
  },
  {
    slug: 'cambios-y-devoluciones',
    nombre: 'Cambios y devoluciones',
    title: 'Cambios, devoluciones y garantía | Tienda Optimus Cars',
    desc: 'Cambios y devoluciones en Tienda Optimus Cars: derecho a retracto de 10 días y garantía legal de 6 meses según la Ley 19.496 del consumidor en Chile.',
    tipo: 'WebPage',
    html: `
<p>Nuestras condiciones se basan en la <b>Ley 19.496 sobre Protección de los Derechos de los Consumidores</b>.</p>
<h2>Derecho a retracto (10 días)</h2>
<p>En las compras a distancia puedes retractarte dentro de los <b>10 días</b> siguientes a la recepción del producto, siempre que esté <b>sin uso, sin instalar, con sus accesorios y en su embalaje original</b>. Escríbenos por WhatsApp indicando el número de pedido; te diremos cómo devolverlo (en el taller o por envío). Una vez recibido y revisado, reembolsamos el valor pagado por el producto por el mismo medio de pago o por transferencia.</p>
<h2>Garantía legal (6 meses)</h2>
<p>Si un producto nuevo presenta una falla de fabricación, tienes <b>6 meses</b> desde la recepción para elegir entre su <b>cambio, reparación o la devolución del dinero</b>, presentando la boleta o factura. La garantía no cubre daños por mal uso, accidentes o instalaciones hechas por terceros.</p>
<h2>Productos instalados en nuestro taller</h2>
<p>Si el producto fue instalado por Optimus Cars, revisamos en el taller cualquier problema de la instalación o del producto sin costo durante el período de garantía. Las láminas de seguridad instaladas tienen hasta 10 años de garantía, según el producto.</p>
<h2>Cómo solicitar un cambio o devolución</h2>
<ol>
  <li>Escríbenos por WhatsApp al <a href="${WA}" target="_blank" rel="noopener">${WA_TXT}</a> con tu número de pedido y fotos del producto.</li>
  <li>Te confirmamos si aplica retracto o garantía y coordinamos la entrega del producto.</li>
  <li>Revisamos el producto y realizamos el cambio, la reparación o el reembolso.</li>
</ol>`,
  },
  {
    slug: 'politica-de-privacidad',
    nombre: 'Política de privacidad',
    title: 'Política de privacidad | Tienda Optimus Cars',
    desc: 'Cómo Tienda Optimus Cars (Optimus Cars SPA) trata tus datos personales: qué datos usamos, para qué, con quién se comparten y cómo ejercer tus derechos.',
    tipo: 'WebPage',
    html: `
<p><b>Responsable:</b> Optimus Cars SPA, ${DIR}. Contacto: WhatsApp <a href="${WA}" target="_blank" rel="noopener">${WA_TXT}</a>. Tratamos tus datos conforme a la <b>Ley 19.628 sobre Protección de la Vida Privada</b> y la normativa chilena vigente.</p>
<h2>Qué datos usamos</h2>
<ul>
  <li><b>Datos que nos entregas</b> al pedir o consultar por WhatsApp: nombre, teléfono, dirección de despacho, datos de facturación y el detalle del pedido.</li>
  <li><b>Carrito de compras:</b> los productos que agregas se guardan solo en tu navegador (almacenamiento local) hasta que envías el pedido.</li>
  <li><b>Datos de navegación:</b> páginas visitadas, dispositivo y origen de la visita, mediante Google Tag Manager y Google Analytics (ver la <a href="/politica-de-cookies/">política de cookies</a>).</li>
  <li><b>Asesor virtual:</b> los mensajes que escribes al asistente de la tienda se procesan para responder tus consultas.</li>
</ul>
<h2>Para qué los usamos</h2>
<p>Para responder consultas, procesar y despachar pedidos, emitir boletas o facturas, gestionar cambios y garantías, y mejorar la tienda con estadísticas de uso. No vendemos ni arrendamos tus datos.</p>
<h2>Con quién se comparten</h2>
<p>Solo con quienes son necesarios para atenderte: empresas de transporte (para el despacho), WhatsApp (canal de atención), Google (estadísticas) y Cloudflare (alojamiento del sitio). También cuando lo exija la ley o una autoridad competente.</p>
<h2>Tus derechos</h2>
<p>Puedes pedir en cualquier momento el <b>acceso, rectificación, cancelación u oposición</b> al uso de tus datos escribiéndonos por WhatsApp. Respondemos a la brevedad y sin costo.</p>
<h2>Seguridad y conservación</h2>
<p>El sitio funciona con conexión cifrada (HTTPS). Conservamos los datos de pedidos el tiempo necesario para atenderte y cumplir obligaciones tributarias.</p>`,
  },
  {
    slug: 'politica-de-cookies',
    nombre: 'Política de cookies',
    title: 'Política de cookies | Tienda Optimus Cars',
    desc: 'Qué cookies y almacenamiento local usa Tienda Optimus Cars (carrito, Google Tag Manager y Google Analytics) y cómo puedes desactivarlos en tu navegador.',
    tipo: 'WebPage',
    html: `
<p>Las cookies son pequeños archivos que el sitio guarda en tu navegador. En Tienda Optimus Cars usamos:</p>
<ul>
  <li><b>Almacenamiento local de la tienda (necesario):</b> guarda tu carrito de compras para que no lo pierdas al cambiar de página. No sale de tu dispositivo.</li>
  <li><b>Google Tag Manager y Google Analytics (estadísticas):</b> cookies como <code>_ga</code> y <code>_ga_*</code> que nos dicen cuántas personas visitan la tienda y qué páginas usan, de forma agregada.</li>
  <li><b>Servicios integrados:</b> el asesor virtual y los enlaces a WhatsApp, Instagram y Google Maps pueden usar sus propias cookies cuando los abres.</li>
</ul>
<h2>Cómo desactivarlas</h2>
<p>Puedes borrar o bloquear las cookies desde la configuración de tu navegador (Chrome, Safari, Firefox o Edge). Si bloqueas el almacenamiento local, el carrito no se guardará entre páginas. Para no ser medido por Google Analytics puedes usar el complemento oficial de inhabilitación de Google Analytics.</p>
<p>Más información en nuestra <a href="/politica-de-privacidad/">política de privacidad</a>.</p>`,
  },
];
