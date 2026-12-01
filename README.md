# Tienda Optimus Cars

Tienda en línea de [Optimus Cars SPA](https://optimuscars.cl): **https://tienda.optimuscars.cl**
(Cloudflare Pages). Se publica sola desde GitHub: cada push a `main` despliega la carpeta `site/`
en el proyecto **`tienda-optimuscars`** (`tienda-optimuscars.pages.dev`, sin paso de build).
El proyecto antiguo `tiendaoptimus` (subida manual con wrangler) queda solo como respaldo.

## Dominios

| Dominio | Qué es |
|---|---|
| `optimuscars.cl` | Sitio principal (servicios del taller), repo `optimus-cars-spa` |
| `tienda.optimuscars.cl` | Esta tienda (166 productos, una ficha por producto en `/producto/<id>/`) |
| `fotos.optimuscars.cl` | Fotos de los productos (bucket R2 `optimus`, dominio propio) |
| `botproducto.makeseo.app/chat?t=37` | Asistente OptimusBot (repo `sgc-tienda`, tenant 37) |

## Panel admin — https://tienda.optimuscars.cl/admin

Agregar, editar, ocultar y eliminar productos y subir fotos (desde el celular). Las fotos se
reducen a 1200 px WebP y se guardan en R2 (`fotos.optimuscars.cl`).

- **Un solo catálogo para la tienda y el bot:** el panel guarda en la base D1 `citas`, tabla
  `sgc_tie_Productos`, tenant 37 — la misma que lee OptimusBot. Lo que se cambia en el panel se ve
  en la tienda (fichas, sitemap, carrito) y en el bot en menos de un minuto.
- Código del panel: `site/admin/` (página) y `functions/_middleware.js` (API).
- Sesión: cookie firmada (12 h, HttpOnly, SameSite=Strict); las escrituras exigen el header del
  panel y el mismo origen.
- Configuración en Cloudflare Pages → `tienda-optimuscars` → Settings (producción):
  D1 `DB` = `citas`, R2 `FOTOS` = `optimus`, variable `TENANT_ID` = 37 y los secretos
  `ADMIN_PASSWORD` (contraseña del panel) y `SESSION_SECRET`. Para cambiar la contraseña, edita
  `ADMIN_PASSWORD` ahí y vuelve a desplegar (Deployments → Retry).

### Funciones del panel

- **Resumen:** total de productos, visibles, ocultos y sin precio.
- **Buscar y filtrar:** por nombre o código, por categoría, por estado (visibles, ocultos, sin precio, destacados) y
  ordenar por orden de la tienda, nombre o precio.
- **Edición rápida en la lista:** cambiar el precio (Enter para guardar; vacío = "a consultar") y el interruptor de
  visible/oculto, sin abrir el producto (`POST /api/admin/productos/<id>/rapido`).
- **Ajustar precios (masivo):** sube o baja un porcentaje (-50 a 100) en toda la tienda o en una categoría, con redondeo
  al $1.000 (al subir, al $1.000 superior), al $100, terminado en $990 o sin redondear. Muestra la **vista previa**
  (antes/después y suma total) antes de aplicar, pide confirmación y deja **Deshacer** y **Descargar respaldo** (CSV con
  precios anteriores y nuevos) mientras el panel siga abierto (`POST /api/admin/precios`, `/api/admin/precios/restaurar`).
  Los productos sin precio no cambian.
- **Duplicar producto** desde el editor (crea una copia para modelos parecidos), además de crear, editar y eliminar.

Los precios se ven al instante en la tienda, en el bot y en el feed de Google Merchant Center (el prompt del
bot no lleva precios: no hay que tocarlo después de un ajuste). Después de un ajuste
masivo, regenerar los respaldos y el PDF: `node tools/build-seo.mjs`, luego en optimus-cars-spa
`node scripts/catalogo-tienda.mjs <ruta a site/catalogo-optimuscars.json>` y `node scripts/catalogo-pdf.mjs`, y copiar
el PDF a `site/`. Revisar también los precios fijos de Pisos 5D en optimus-cars-spa (`productosTienda.ts`,
`productos.astro`, `ProductosModal.astro`, `index.astro`, `llms.txt`).

### Historial de precios

- **22-11-2026:** +5% a los 128 productos con precio, redondeo al $1.000 superior (ej. Pisos 5D $143.000 → $151.000 y
  $169.000 → $178.000). Precios anteriores en `tools/respaldos/precios-2026-11-22-antes-aumento-5.json`.
- **30-11-2026:** el prompt del bot todavía tenía escritos los precios viejos ($143.000 / $169.000) y la IA
  empezó a listar productos en texto, sin fotos. Se quitaron los precios fijos del prompt (exige una
  `[FOTO:]` por producto) y el asesor detecta productos en listas de texto.

## Blog de guías — https://tienda.optimuscars.cl/blog/

12 guías, una por grupo de productos (pisos 5D, protección de tolva, barras, pisaderas, defensas,
iluminación, audio, cámaras, seguridad, carga y remolque, llantas, mantención). Cada guía tiene un
texto introductorio, un glosario ("qué es cada cosa"), la definición, el precio y el link a la ficha de
cada producto, y links a los servicios de optimuscars.cl. Schema Article + DefinedTermSet + Breadcrumb.

- Contenido y reglas de agrupación: `lib/guias.mjs` (`GUIAS` y `GLOSARIO`). Cada producto va a la
  primera guía que lo acepta; un producto nuevo del panel aparece solo en su guía.
- Definición de cada producto: su descripción del panel o, si no tiene, la del glosario.
- Plantillas: `blogIndexPage` y `blogGuidePage` en `lib/render.mjs` (en vivo por las Functions y
  como respaldo estático en `site/blog/`).

## Google Merchant Center (Google Shopping)

Feed de productos en **https://tienda.optimuscars.cl/merchant-feed.xml** (RSS 2.0 con atributos `g:`), armado en vivo
desde el panel (D1) por `functions/_middleware.js` con `merchantFeed()` de `lib/render.mjs`; respaldo estático en
`site/merchant-feed.xml` (lo regenera `tools/build-seo.mjs`).

- Incluye solo productos físicos **con precio y foto**; excluye los "precio a consultar" y los servicios (`enFeed`).
- Título, precio y enlace son los mismos de la ficha `/producto/<id>/` (Google exige que coincidan).
- En Merchant Center: Productos → Añadir fuente de productos → "Añadir productos desde un archivo" → enlace a la URL
  del feed, con descarga diaria. Envío y devoluciones se configuran en la cuenta de Merchant Center.

## Inventario local (Merchant Center)

Feed en **https://tienda.optimuscars.cl/local-inventory.xml** (`localInventoryFeed()` en `lib/render.mjs`, en vivo desde D1;
respaldo estático en `site/local-inventory.xml`). Mismos productos e IDs que `merchant-feed.xml`, con `g:store_code`,
`g:availability` (`in_stock`) y `g:price`.

- **Código de tienda:** `OPTIMUS-STGO` (`STORE_CODE` en `lib/render.mjs`; se puede cambiar con la variable de entorno
  `STORE_CODE` en Cloudflare Pages). Debe ser **idéntico** al "Código de tienda" del Perfil de Empresa de Google del taller
  (Eduardo Matte 1998), y el Perfil debe estar vinculado a Merchant Center.
- En Merchant Center: Productos → Añadir inventario local → "Introduce un enlace a tu archivo" → la URL de arriba.

## Reseñas de productos

Cada ficha `/producto/<id>/` tiene la sección **Reseñas de clientes** (`#resenas`): estrellas 1–5, nombre, comuna y
comentario. Tabla D1 `sgc_tie_Resenas` (tenant 37).

- **Moderación:** toda reseña entra como `pendiente` y solo se publica cuando se aprueba en el panel admin → pestaña
  **Reseñas** (publicar, rechazar, eliminar, marcar "compra verificada" y responder públicamente).
- **Solo reseñas reales.** Google prohíbe reseñas inventadas o pagadas; no se crean reseñas desde el panel. Para
  conseguirlas: en el editor de cada producto, el botón **Pedir reseña** copia un mensaje de WhatsApp con el enlace
  directo al formulario para enviarlo al cliente después de la venta o instalación.
- **Anti-spam** (`POST /api/resenas`, `limpiarResena` en `functions/_lib/catalogo.js`): campo trampa oculto, mínimo
  4 s en la página, sin enlaces, texto de 10 a 1000 caracteres, mismo origen, máximo 60 reseñas por día y sin duplicados.
- **SEO:** las reseñas aprobadas agregan `aggregateRating` y `review` al schema `Product` de la ficha.
- **Merchant Center:** feed oficial *Product Reviews 2.3* en **https://tienda.optimuscars.cl/product-reviews.xml**
  (`reviewsFeed()` en `lib/render.mjs`). Se registra en Merchant Center → Calificaciones de productos cuando haya
  reseñas suficientes (Google pide del orden de 50 reseñas en total para mostrar estrellas en Shopping).

## Páginas institucionales y legales

Requisito de Google Merchant Center. Textos en `lib/legales.mjs` (`PAGINAS_LEGALES` y `ACTUALIZADO`); la plantilla es
`legalPage()` en `lib/render.mjs` y `node tools/paginas-legales.mjs` las genera en `site/<slug>/index.html`
(también lo hace `tools/build-seo.mjs`). Están en el sitemap y enlazadas desde el pie de todas las páginas (`.footer-legal`).

| Página | URL |
|---|---|
| Quiénes somos | `/quienes-somos/` |
| Contacto | `/contacto/` |
| Política de envíos | `/politica-de-envios/` |
| Cambios y devoluciones | `/cambios-y-devoluciones/` (retracto 10 días y garantía legal 6 meses, Ley 19.496) |
| Política de privacidad | `/politica-de-privacidad/` (Ley 19.628) |
| Política de cookies | `/politica-de-cookies/` |

Para cambiar un texto: editar `lib/legales.mjs`, actualizar `ACTUALIZADO` (fecha que se muestra), correr
`node tools/paginas-legales.mjs` y subir a `main`.

**Pendiente de confirmar con Optimus Cars** (se redactaron como supuestos razonables):
- Retiro en el taller sin costo.
- Aviso de producto dañado dentro de 48 horas, con fotos.
- Envío del número de seguimiento por WhatsApp.
- Reembolso por el mismo medio de pago o por transferencia.
- Emisión de boleta o factura electrónica.
- Agregar correo de contacto y RUT de la empresa en `/contacto/` cuando se tengan (Google los valora).

**Política de información engañosa (Merchant Center, 22-11-2026):** se quitó "10 años de garantía" del inicio
(es de las láminas del taller, no de los accesorios), "precios referenciales" del banner del PDF, y se agregó: enlace
verificable a las 74 reseñas de Google, sección "Cómo comprar" (pedido por WhatsApp, pago, despacho, devoluciones e
identidad del vendedor), identidad de Optimus Cars SPA en el pie de todas las páginas, enlaces a envío y devoluciones en
cada ficha, y en el schema: dirección completa, `contactPoint`, `legalName`, perfiles en `sameAs` y
`hasMerchantReturnPolicy` (10 días) en cada oferta. Pendiente: RUT y correo de contacto.

**Configurar en Merchant Center:** envío (Chile, costo según destino) y política de devoluciones (10 días), y verificar
`tienda.optimuscars.cl` (con Google Tag Manager `GTM-TBMD5CW6` o Search Console). Los productos sin precio no entran al
feed: si se les pone precio en el panel, entran solos en la siguiente descarga diaria.

## Cómo funciona la tienda

- `functions/_middleware.js` arma en vivo desde D1: `/api/productos` (carrito), `/producto/<id>/`
  (ficha con SEO y schema), `/sitemap.xml`, `/catalogo-optimuscars.json` y el JSON-LD del inicio.
  Plantillas en `lib/render.mjs`.
- Si la base no responde, se sirven los archivos estáticos de respaldo que genera
  `tools/build-seo.mjs` desde `site/products.json` (mismas plantillas).
- **Fotos en WhatsApp:** WhatsApp no deja adjuntar fotos desde un link, así que cada mensaje lleva el
  link de la ficha y WhatsApp muestra la foto como vista previa. Cada foto tiene una versión
  `<nombre>.og.jpg` (1200×630) para esa vista previa: el panel la crea al subir la foto y
  `tools/og-images.mjs` la crea para fotos antiguas.
- Cada producto muestra su **código** (SKU). El pedido por WhatsApp lleva el código y el link de la
  ficha de cada producto: WhatsApp muestra la foto como vista previa.

## Publicar cambios

Los productos se administran en `/admin`. Para cambios de diseño o código basta con subir a
`main`. Las páginas de respaldo se regeneran con:

```bash
node tools/build-seo.mjs                       # fichas, sitemap, robots, JSON-LD, catálogo para optimuscars.cl
git push origin main                           # Cloudflare publica solo
node tools/set-bot-prompt.mjs                  # prompt del bot (el catálogo lo lee el bot de D1)
```

`build-seo.mjs` genera:

- `site/producto/<id>/index.html`: título, meta description, canonical, Open Graph y Schema.org `Product` + `Offer` + `BreadcrumbList`.
- Bloque JSON-LD del inicio (`OnlineStore`, `WebSite`, `ItemList`) entre los marcadores `<!-- SEO:JSONLD -->`.
- `site/sitemap.xml` (con fotos) y `site/robots.txt`.
- `site/catalogo-optimuscars.json`: catálogo liviano (foto, precio y URL de cada ficha, y la lista de guías del blog) que usa optimuscars.cl.
- Reescribe las fotos `pub-….r2.dev` a `fotos.optimuscars.cl` (`tools/r2-base.json` → `publicBase`).

Enlaces directos: `/?p=<id>` abre el producto en el catálogo y `/?cat=<categoría>` filtra.

## Inicio por secciones y catálogo PDF

- **Secciones por categoría:** sin búsqueda ni filtro, el inicio muestra TODOS los productos agrupados por categoría
  (cada producto una sola vez, en su sección más específica según el orden de `SECCIONES` en `site/app.js`).
  Cada categoría tiene su **H2 y una descripción de 300 caracteres o más, centrados**, y muestra **10 productos**:
  el botón "Ver más productos (N más)" abre los 10 siguientes en la misma página (`POR_PAGINA`). Al buscar,
  filtrar u ordenar se muestra la parrilla, con el botón "← Todas las secciones" para volver. Una categoría nueva
  del panel aparece al final con su nombre (agregarle su texto en `SECCIONES`).
- **Botón "Flotas" en el encabezado** (todas las páginas): verde con líneas blancas, lleva a la landing B2B
  https://optimuscars.cl/flotas-y-mineria/. En pantallas angostas se ocultan "Catálogo" (bajo 600 px), el nombre junto
  al logo (bajo 760 px) y "Guías" (bajo 350 px) para que el encabezado no se salga.
- **H1 del inicio:** "Tienda en línea de accesorios Optimuscars.cl SHOP".
- **Productos relacionados:** el modal de cada producto muestra hasta 8 productos de su misma
  categoría (primero la que se está viendo) y un acceso a esa sección.
- **Versión de CSS/JS:** al cambiar `style.css`, `app.js` u otros archivos, sube el `?v=` en `site/index.html`
  y `lib/render.mjs` (y regenera las páginas de respaldo) para que los celulares no usen la versión guardada.
- **Instagram y Perfil de Google:** `site/perfiles-modal.js` crea dos botones redondos de 42 px apilados
  **justo debajo del botón del carrito** (Instagram arriba, Google abajo), alineados con él y fijos al hacer
  scroll; en páginas sin carrito van bajo la esquina derecha de la barra (`ubicarFlotantes`). Cada uno abre un modal en la misma página (fotos de trabajos y
  @optimuscars.cl, o reseñas, dirección y horario con "Abierto ahora") con su botón "Ir a Instagram" /
  "Ir a perfil de Google". Es el mismo archivo que `optimus-cars/public/perfiles-modal.js` de optimuscars.cl:
  si se cambia uno, copiarlo al otro. Las miniaturas vienen de optimuscars.cl (permitido en la CSP de `_headers`).
- **Catálogo PDF:** `site/productos-optimuscars-santiago-los-mejores-del-mercado.pdf` (16 páginas A4),
  con un banner de descarga sobre el catálogo y un link en el pie. Se descarga directo (`_headers`) y
  envía el evento `descarga_catalogo_pdf` al dataLayer de GTM. El PDF se genera en el repo
  `optimus-cars-spa` (`optimus-cars/scripts/catalogo-pdf.mjs`); al regenerarlo, copiarlo aquí.

## Asesor virtual · Optimus AI

Chat propio de la tienda (`site/asesor.js` + `site/asesor.css`), en el inicio, las fichas y el blog.
Conversa con la IA de OptimusBot (`botproducto.makeseo.app/api/chat?t=37`, repo `sgc-tienda`).

- Al abrir solo saluda, con botones rápidos (Pisos 5D, Protector de cabina, Barras y pisaderas,
  Defensas, Radios y audio, Alarmas y GPS, Hablar con una persona).
- Tarjetas con foto, categoría y precio, "Ver fotos y ficha", "+ Añadir" y WhatsApp (hasta 4 por respuesta).
  Salen de `[FOTO:nombre]`, de productos nombrados en **listas de texto** (línea con viñeta o precio; gana
  el nombre del catálogo más largo, función `productoEnLinea`) y, con `[LISTA]` o nombres que no calzan,
  de una búsqueda según lo que escribió el cliente (nunca productos al azar). Si la respuesta no nombra
  productos concretos, no hay tarjetas.
- `botBubble` procesa la respuesta línea por línea: los ítems cortos de lista se quitan del texto (la
  tarjeta ya los muestra) y queda intro arriba, tarjetas juntas y cierre abajo.
- "+ Añadir" usa el mismo carrito de la tienda (`localStorage` `to_cart`) en cualquier página; un solo
  aviso con el resumen del carrito y botón de carrito con contador en la cabecera.
- WhatsApp: nombre, código, precio y link de la ficha de cada producto (la vista previa muestra la foto).
- Si el bot aún responde, el texto escrito no se borra; límite de 30 s por respuesta.
- La conversación se guarda en `sessionStorage` (`asesor_optimus_v2`).
- Al cambiar `asesor.js`, subir su `?v=` en `site/index.html` y `lib/render.mjs` para que los celulares
  bajen la versión nueva.

### Prompt del bot (solo Optimus, tenant 37)

`tools/bot-prompt-optimus-store.txt`, aplicado con `node tools/set-bot-prompt.mjs` (solo escribe
`custom_prompt` del tenant con slug `optimus-cars`).

- **Sin precios fijos:** el bot lee nombre, precio y categoría de D1 en cada conversación, así que un
  cambio de precios en el panel no requiere tocar el prompt.
- **Fotos:** por cada producto recomendado, una `[FOTO:nombre exacto]` en su propia línea (máx. 4), en vez
  de listas de texto.
- **Regla:** los cambios propios de Optimus van en este repo o en el prompt del tenant 37, **nunca** en el
  worker compartido `sgc-tienda` (lo usan también JAPA, tenant 41, y ALIANZA58, tenant 1). Pacheco
  (tenant 42) corre en sgc-saas y sgc-flujos, que no se tocan desde aquí.

## Google Tag Manager

`GTM-TBMD5CW6` en el `<head>` del inicio, las fichas, el blog y la página de producto no encontrado,
más el `<noscript>` en el `<body>`. El código inline del snippet está en `site/gtm-init.js` (la CSP no
permite scripts inline) e incluye el evento `gtm.js`. No se carga en `/admin`.

## Seguridad

`site/_headers`: CSP (scripts propios y de Google Tag Manager/Analytics, fotos de `fotos.optimuscars.cl`, asistente solo hacia `botproducto.makeseo.app`, iframe solo en optimuscars.cl), nosniff, Referrer-Policy, Permissions-Policy y HSTS. Si en GTM se agregan etiquetas de otras empresas (ej. Meta Pixel), hay que sumar sus dominios a la CSP. Los tokens de Cloudflare se pasan por variable de entorno, nunca en archivos.
