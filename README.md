# Tienda Optimus Cars — tienda.optimuscars.cl

Tienda en línea de **Optimus Cars SPA** (Eduardo Matte 1998, Santiago Centro): accesorios para autos y
camionetas, Pisos Calce Perfecto 5D, pisaderas, defensas, audio, seguridad e iluminación, con
instalación en el taller y despacho a todo Chile. Los pedidos se cierran por WhatsApp.

- **Tienda:** https://tienda.optimuscars.cl
- **Panel administrador:** https://tienda.optimuscars.cl/admin
- **Fotos de productos:** https://fotos.optimuscars.cl (bucket R2 `optimus`)
- **Sitio del taller (otro proyecto):** https://optimuscars.cl, en el repositorio `optimus-cars-spa`

> **Son dos proyectos distintos.** Esta tienda vende productos y vive en este repositorio
> (`tiendaoptimus`). El sitio de servicios del taller (`optimuscars.cl`, SEO de malla local por comunas)
> vive en `optimus-cars-spa`. Comparten la marca, el bucket de fotos y enlaces entre ellos, pero cada uno
> tiene su propio código, despliegue y README.

---

## Índice

1. [Caracterización del proyecto](#1-caracterización-del-proyecto)
2. [Acceso al panel administrador](#2-acceso-al-panel-administrador)
3. [Cifras](#3-cifras)
4. [Infraestructura en Cloudflare (serverless)](#4-infraestructura-en-cloudflare-serverless)
5. [Estructura de carpetas](#5-estructura-de-carpetas)
6. [Mapa del sitio y sitemap](#6-mapa-del-sitio-y-sitemap) · [Estructura interna de cada página](#6b-estructura-interna-de-cada-página)
7. [SEO, página por página](#7-seo-página-por-página)
8. [Flujo de compra](#8-flujo-de-compra)
9. [Historial de versiones](#9-historial-de-versiones)
10. [Detalle técnico](#detalle-técnico) (panel, blog, Merchant Center, reseñas, legales, asesor, GTM y seguridad)

---

## 1. Caracterización del proyecto

| Aspecto | Descripción |
|---|---|
| **Qué es** | Tienda en línea (catálogo + carrito + pedido por WhatsApp) de Optimus Cars SPA. |
| **Qué vende** | 166 productos en 15 categorías: Pisos Calce Perfecto 5D, protectores de cabina, sistemas de seguridad, equipamiento, audio, iluminación, accesorios, video, cubre pick-up, defensas, minero, pisaderas, tapas plegables, tapa retráctil y otros. |
| **Cómo se compra** | El cliente arma el carrito y lo envía por WhatsApp con el código, precio y enlace de cada producto. El pago y el despacho se coordinan por ese canal. |
| **Quién la administra** | El dueño, desde el panel `/admin` (también desde el celular): productos, precios, fotos y reseñas. |
| **Hosting** | Cloudflare Pages, proyecto `tienda-optimuscars`, con Pages Functions, base de datos D1 y almacenamiento R2. Arquitectura serverless. |
| **Código** | HTML, CSS y JavaScript sin framework (`site/`), Functions en JavaScript (`functions/`), plantillas y generadores en JavaScript/Node (`lib/`, `tools/`), datos en D1 (SQLite). |
| **Desarrollo** | Hecho con **Claude Code** (asistente de programación de Anthropic). Cada cambio va en un PR en GitHub y se publica al fusionar en `main`. |
| **Integraciones** | Google Merchant Center (productos, inventario local y reseñas), Google Tag Manager / GA4, Perfil de Empresa de Google, Instagram, asistente OptimusBot (IA) y el sitio optimuscars.cl. |

---

## 2. Acceso al panel administrador

| Dato | Valor |
|---|---|
| **Link del panel** | https://tienda.optimuscars.cl/admin |
| **Usuario** | No tiene: el panel pide **solo una contraseña**. |
| **Contraseña** | Secreto `ADMIN_PASSWORD` del proyecto Pages `tienda-optimuscars`. **No se escribe en este repositorio.** El dueño la entrega al auditor por un canal privado (WhatsApp o en persona). |

**Por qué la contraseña no va en el README:** cualquier persona con acceso al repositorio, o a una copia,
podría entrar al panel y cambiar precios o borrar productos. Cloudflare guarda la contraseña cifrada y no
permite leerla, solo reemplazarla.

**Cómo cambiarla (por ejemplo, una clave temporal para la auditoría):**

1. Entrar a Cloudflare → Workers & Pages → `tienda-optimuscars` → Settings → Variables and Secrets (Production).
2. Editar `ADMIN_PASSWORD` y escribir la nueva contraseña.
3. Ir a Deployments → último despliegue → **Retry deployment** para que tome el cambio.
4. Al terminar la auditoría, repetir los pasos con una contraseña nueva.

**Cómo protege el acceso:** la sesión es una cookie firmada con `SESSION_SECRET` (12 h, HttpOnly,
SameSite=Strict). Las escrituras exigen el header del panel y el mismo origen. `robots.txt` bloquea
`/admin` y `/api/`, y `/admin` no carga Google Tag Manager.

**Qué se puede hacer en el panel:** ver el resumen (total, visibles, ocultos, sin precio), buscar y
filtrar, crear, editar, duplicar, ocultar y eliminar productos, subir fotos (se guardan en R2 como WebP
de 1200 px), editar precios rápido o en masa con vista previa y deshacer, y moderar reseñas. El detalle
está en [Panel admin](#panel-admin--httpstiendaoptimuscarscladmin).

---

## 3. Cifras

Cifras tomadas de `site/sitemap.xml` y del catálogo el 19-12-2026.

| Qué | Cantidad |
|---|---|
| Productos | **166** (cada uno con ficha propia `/producto/<id>/`) |
| Categorías | 15 |
| Guías del blog | 12 (+ índice `/blog/`) |
| Páginas institucionales y legales | 6 |
| URLs en el sitemap | **186** (1 inicio + 166 productos + 13 blog + 6 legales) |
| Fotos en el sitemap (`<image:image>`) | 223 |
| Calificación en Google | 4,9 ★ (102 reseñas) |
| Commits en `main` | 54 (desde el 13-11-2026) |

---

## 4. Infraestructura en Cloudflare (serverless)

```
 Cliente ──► Cloudflare (DNS, CDN, HTTPS)
              │
              └─ tienda.optimuscars.cl ─► Pages "tienda-optimuscars" (rama main, carpeta site/)
                    │
                    ├─ Archivos estáticos: site/ (inicio, CSS, JS, fotos de marca, respaldos HTML)
                    ├─ Pages Functions: functions/_middleware.js
                    │     ├─ /producto/<id>/, /sitemap.xml, /blog/*, feeds de Merchant Center (en vivo)
                    │     ├─ /api/productos (carrito), /api/resenas (reseñas)
                    │     └─ /api/admin/* (panel: login, productos, fotos, precios, reseñas)
                    ├─ D1  "citas"   (binding DB)    → tablas sgc_tie_Productos y sgc_tie_Resenas, tenant 37
                    └─ R2  "optimus" (binding FOTOS) → fotos de productos, público en fotos.optimuscars.cl
```

| Servicio de Cloudflare | Nombre | Para qué se usa |
|---|---|---|
| **Pages** | `tienda-optimuscars` | Hospeda la tienda. Cada push a `main` publica la carpeta `site/` (sin paso de build) y las Functions. Dominios: `tienda.optimuscars.cl` y `tienda-optimuscars.pages.dev`. |
| **Pages Functions** | `functions/_middleware.js` | Arma en vivo las fichas, el sitemap, el blog, el catálogo JSON y los feeds desde D1. También es la API del carrito, las reseñas y el panel. Las rutas que pasan por Functions están en `site/_routes.json`. |
| **D1** (SQL serverless) | `citas` (`678b4adc-232d-43db-86ec-230828268161`), binding `DB` | Catálogo (`sgc_tie_Productos`) y reseñas (`sgc_tie_Resenas`) del tenant **37** (Optimus). La misma base la lee OptimusBot: un cambio en el panel se ve en la tienda y en el bot. |
| **R2** (archivos) | bucket `optimus`, binding `FOTOS` | Fotos de los productos y sus versiones `.og.jpg` para WhatsApp. Se sirven en `fotos.optimuscars.cl`. |
| **KV** | — | No se usa. |
| **Variables** | `TENANT_ID` = 37 (texto); `ADMIN_PASSWORD` y `SESSION_SECRET` (secretos) | Configuración del panel. `STORE_CODE` es opcional (por defecto `OPTIMUS-STGO`). |

**Respaldo:** si D1 no responde, se sirven las páginas estáticas que genera `tools/build-seo.mjs` en
`site/` (mismas plantillas), así la tienda nunca queda en blanco.

**Proyecto antiguo:** `tiendaoptimus` en Pages (subida manual con wrangler) queda solo como respaldo.

> **No tocar `sgc-tienda`:** el asistente OptimusBot corre en el worker compartido `sgc-tienda`, que
> usan también otros clientes. Los cambios propios de Optimus van en este repo o en el prompt del tenant 37.

---

## 5. Estructura de carpetas

```
tiendaoptimus/
├── README.md
├── package.json              ← dependencias de las herramientas (sharp, wrangler)
├── functions/                ← Cloudflare Pages Functions (servidor)
│   ├── _middleware.js        ← rutas en vivo, API del carrito, reseñas y panel admin
│   └── _lib/catalogo.js      ← lectura del catálogo y validación de reseñas
├── lib/                      ← código compartido entre Functions y herramientas
│   ├── render.mjs            ← plantillas HTML: fichas, blog, legales, sitemap, feeds, JSON-LD
│   ├── guias.mjs             ← contenido de las 12 guías y glosario
│   └── legales.mjs           ← textos de las páginas legales
├── site/                     ← lo que se publica (raíz del sitio)
│   ├── index.html · app.js · data.js · style.css     ← inicio, catálogo y carrito
│   ├── producto.css · producto.js                    ← estilo y script de las fichas
│   ├── asesor.js · asesor.css                        ← chat Optimus AI
│   ├── perfiles-modal.js · gtm-init.js               ← Instagram/Google y Google Tag Manager
│   ├── admin/ (index.html, admin.js, admin.css)      ← panel administrador
│   ├── producto/<id>/index.html                      ← 166 fichas de respaldo
│   ├── blog/<guía>/index.html                        ← 12 guías de respaldo + índice
│   ├── quienes-somos/ · contacto/ · politica-de-*/ · cambios-y-devoluciones/  ← legales
│   ├── img/                                          ← fotos de marca y respaldos de productos
│   ├── sitemap.xml · robots.txt · merchant-feed.xml · local-inventory.xml   ← respaldos SEO
│   ├── products.json · catalogo-optimuscars.json     ← catálogo de respaldo y catálogo para optimuscars.cl
│   ├── productos-optimuscars-santiago-los-mejores-del-mercado.pdf  ← catálogo PDF
│   ├── _headers                                      ← seguridad (CSP, HSTS…) y descargas
│   └── _routes.json                                  ← rutas que atiende Functions
└── tools/                    ← scripts de mantenimiento (Node)
    ├── build-seo.mjs         ← regenera fichas, sitemap, robots, JSON-LD, feeds y catálogo
    ├── paginas-legales.mjs · og-images.mjs · optimize-images.mjs · brand-images.mjs
    ├── upload-r2.mjs · rewrite-catalog-urls.mjs · r2-base.json
    ├── set-bot-prompt.mjs · bot-prompt-optimus-store.txt · sync-bot-tenant.mjs  ← prompt del bot (tenant 37)
    ├── extract-products.mjs · migrate-optimuscars.mjs · products-raw.json       ← migración inicial
    └── respaldos/            ← respaldos de precios antes de cambios masivos
```

---

## 6. Mapa del sitio y sitemap

```
tienda.optimuscars.cl/
├── /                                   Inicio: catálogo por categoría (10 productos por sección + "Ver más")
│     ├── /?cat=<categoría>             filtro por categoría (ej. ?cat=pisaderas)
│     └── /?p=<id>                      abre un producto en el catálogo
├── /producto/<id>/                     166 fichas (ej. /producto/cp-27/)
├── /blog/                              índice de guías
│     └── /blog/<guía>/                 12 guías: pisos-calce-perfecto-5d, proteccion-de-tolva,
│                                       barras-antivuelco-y-safari, pisaderas, defensas-y-carroceria,
│                                       iluminacion-led, audio-y-multimedia, camaras-y-sensores,
│                                       seguridad-y-antirrobo, carga-y-remolque, llantas-y-neumaticos,
│                                       mantencion-y-climatizacion
├── /quienes-somos/  /contacto/  /politica-de-envios/  /cambios-y-devoluciones/
│   /politica-de-privacidad/  /politica-de-cookies/
├── /admin                              panel (bloqueado en robots.txt, no indexable)
├── /sitemap.xml                        186 URLs con fotos
├── /merchant-feed.xml                  feed de productos (Google Shopping)
├── /local-inventory.xml                inventario local (tienda OPTIMUS-STGO)
├── /product-reviews.xml                reseñas (Product Reviews 2.3)
├── /catalogo-optimuscars.json          catálogo liviano que usa optimuscars.cl
└── /productos-optimuscars-santiago-los-mejores-del-mercado.pdf   catálogo PDF
```

**Sitemap (`/sitemap.xml`):** lo arma en vivo la Function desde D1; el respaldo estático está en
`site/sitemap.xml`. Incluye el inicio, cada ficha con sus fotos (`<image:image>`), el blog y las páginas
legales. Un producto nuevo del panel entra solo. `robots.txt` declara este sitemap y el de optimuscars.cl,
que también lista las URLs de la tienda (envío entre hosts, permitido por sitemaps.org).

---

## 6b. Estructura interna de cada página

Todas las páginas públicas comparten **encabezado** (`header.topbar`: logo, link a optimuscars.cl, Catálogo,
Guías, botón Flotas y carrito con contador) y **pie** (`footer`: identidad de Optimus Cars SPA, dirección,
WhatsApp, link al PDF y `nav.footer-legal` con las 6 páginas legales). Además llevan los botones flotantes
de Instagram y Google bajo el carrito y el asistente Optimus AI.

**Inicio `/`** (`site/index.html` + `app.js`)

1. `header.topbar`
2. `section.hero`: H1 "Tienda en línea de accesorios Optimuscars.cl SHOP", subtítulo, chips de categorías destacadas, botones "Ver catálogo" y WhatsApp, y la calificación de Google (4,9 ★).
3. `nav.cats`: chips de categorías (filtran con `?cat=`).
4. `aside.pdf-banner`: descarga del catálogo PDF.
5. `main.grid`: una sección por categoría, con H2, una descripción de 300 caracteres o más y 10 productos con "Ver más". Al buscar o filtrar se muestra la parrilla.
6. `section.como-comprar`: H2 "Cómo comprar en Tienda Optimus Cars" (pedido, pago, despacho, devoluciones, vendedor).
7. `footer` + `nav.footer-legal`.
8. Modal de producto (fotos, precio, código, relacionados) y `aside.drawer` (carrito y envío por WhatsApp).

**Ficha de producto `/producto/<id>/`** (`productPage` en `lib/render.mjs`)

1. `header.topbar`
2. `nav.pp-crumbs`: migas Inicio › Categoría › Producto.
3. `section.pp-gallery`: fotos del producto.
4. `section.pp-info`: H1 con el nombre, código (SKU), precio, "Agregar al carrito", WhatsApp y enlaces a envíos y devoluciones.
5. `section.pp-desc`: H2 "Descripción".
6. `section.pp-resenas`: H2 "Reseñas de clientes" (aprobadas y formulario).
7. `section.pp-related`: H2 "Más en <categoría>" (productos de la misma categoría).
8. `footer`.

**Índice del blog `/blog/`:** encabezado, H1 "Guías de productos", una tarjeta por guía y pie.

**Guía `/blog/<guía>/`** (`blogGuidePage` en `lib/render.mjs`)

1. `header.topbar` y `nav.pp-crumbs`.
2. `header.bl-hero`: H1 con el tema y el texto introductorio.
3. `aside.bl-servicios`: enlaces a los servicios del taller en optimuscars.cl.
4. `section.bl-glosario`: H2 "Glosario: qué es cada cosa".
5. `section.bl-productos`: H2 "N productos: definición y precio", con el enlace a cada ficha.
6. `section.bl-cta`: H2 "¿Necesitas instalación o asesoría?" (WhatsApp).
7. `nav.bl-otras`: H2 "Otras guías".
8. `footer`.

**Páginas legales:** encabezado, migas, H1 con el nombre de la página, texto (`lib/legales.mjs`), fecha
de actualización y pie.

**Panel `/admin`** (no público): login con contraseña. Luego vienen el resumen, el buscador y los filtros,
la lista de productos con edición rápida, el editor de producto (fotos, precio, SKU, categoría, orden,
visible, destacado), el ajuste masivo de precios y la pestaña Reseñas.

---

## 7. SEO, página por página

| Página | Title | Meta description | H1 | Schema (JSON-LD) |
|---|---|---|---|---|
| **Inicio** `/` | "Tienda Optimus Cars — Pisos Calce Perfecto 5D y accesorios 4x4 en Santiago" | Productos principales, instalación en Santiago y despacho a todo Chile | "Tienda en línea de accesorios Optimuscars.cl SHOP" | `AutomotiveBusiness` (dirección, `ContactPoint`, área Chile), `WebSite` e `ItemList` con los 166 productos |
| **Ficha** `/producto/<id>/` | "<Producto> \| Tienda Optimus Cars" | "<Producto> en Tienda Optimus Cars. Precio $X. Instalación en Santiago y despacho a todo Chile." | Nombre del producto | `Product` + `Brand` + `Offer` (precio CLP, disponibilidad, `MerchantReturnPolicy` 10 días) + `BreadcrumbList`; con reseñas aprobadas suma `aggregateRating` y `review`. Sin precio, no lleva `Product` (regla de Google) |
| **Blog** `/blog/` | "Guías de productos para tu auto y camioneta \| Tienda Optimus Cars" | Qué es cada accesorio, para qué sirve y cuánto cuesta | "Guías de productos" | `Blog` con 12 `BlogPosting` + `BreadcrumbList` |
| **Guía** `/blog/<guía>/` | "<Tema>: tipos y precios \| Tienda Optimus Cars" | Tipos, cuál elegir y precios | Tema de la guía | `Article` + `DefinedTermSet` (glosario, un `DefinedTerm` por concepto) + `BreadcrumbList` + `Organization` |
| **Legales** | "<Página> \| Tienda Optimus Cars · Optimus Cars SPA" | Qué contiene la página | Nombre de la página | `AboutPage` (quiénes somos), `ContactPage` (contacto) o `WebPage` (políticas) + `BreadcrumbList` |

**En todas las páginas públicas:**

- **URL canónica** con barra final (`/producto/cp-27/`) y Open Graph con foto (versión `.og.jpg` de 1200×630, que también usa la vista previa de WhatsApp).
- **Etiqueta de verificación de Google** (`google-site-verification`) y **Google Tag Manager** `GTM-TBMD5CW6`.
- **Fotos** desde `fotos.optimuscars.cl` con `alt` = nombre del producto.
- **Datos del vendedor iguales a los de optimuscars.cl y el Perfil de Google:** Optimus Cars SPA, Eduardo Matte 1998, Santiago, +56 9 4539 8710, y enlaces a envío y devoluciones en el pie de página.
- **Fragmentos enriquecidos esperados:** precio y disponibilidad en las fichas, estrellas cuando haya reseñas aprobadas, migas de pan y ficha de comercio.
- **Google Merchant Center:** `merchant-feed.xml` (solo productos con precio y foto; título, precio y enlace iguales a la ficha), `local-inventory.xml` y `product-reviews.xml`.
- **Enlaces con optimuscars.cl:** el encabezado lleva a optimuscars.cl y a la landing de Flotas. Las guías enlazan los servicios del taller. optimuscars.cl muestra productos de la tienda en su home, en `/productos` y en cada servicio.

---

## 8. Flujo de compra

1. El cliente entra al inicio, a una ficha o a una guía (desde Google, Shopping, optimuscars.cl o el asistente).
2. Agrega productos al carrito (`localStorage` `to_cart`). Funciona en todas las páginas, también desde el asistente.
3. Envía el pedido por WhatsApp: el mensaje lleva nombre, código, precio y enlace de cada ficha, y WhatsApp muestra la foto como vista previa.
4. Optimus Cars coordina por WhatsApp el pago, el despacho o la instalación en el taller.

Eventos que la tienda envía al `dataLayer` de GTM: `descarga_catalogo_pdf` (catálogo PDF), `resena_enviada` (reseña nueva), `click_instagram` y `abrir_modal_*` (modales de Instagram y Google). Las conversiones del carrito y de WhatsApp se configuran como etiquetas en GTM.

---

## 9. Historial de versiones

| Fecha | Cambios principales |
|---|---|
| **13-11-2026** | v1: catálogo de 137 productos, carrito y venta por WhatsApp. Luego se fusionó con el catálogo de Optimus Cars (166 productos en D1), con fotos SEO en R2, banner y el bot del tenant 37. |
| **19-11-2026** | Publicación desde GitHub (proyecto `tienda-optimuscars`), panel admin, catálogo en vivo desde D1, ficha propia por producto con schema y sitemap, WhatsApp con fotos, asesor Optimus AI y catálogo para optimuscars.cl. |
| **20/21-11-2026** | Blog de 12 guías, Google Tag Manager, inicio por secciones de categoría, productos relacionados, catálogo PDF, modales de Instagram y Google, botón Flotas y H1 "Optimuscars.cl SHOP". |
| **22-11-2026** | Merchant Center (feed de productos, inventario local, reseñas), páginas legales, verificación de Google, transparencia del vendedor, ajuste masivo de precios en el panel y +5 % de precios. |
| **30-11 / 01-12-2026** | El asistente vuelve a mostrar fotos aunque la IA liste productos en texto; prompt sin precios fijos; Instagram y Google bajo el carrito. |
| **08-12-2026** | Calificación de Google actualizada (4,9 con 102 reseñas). |
| **19-12-2026** | Este README completo para la auditoría. |

**Errores corregidos destacados:**

- El modal y el carrito quedaban abiertos porque el CSS anulaba el atributo `hidden`.
- Las fichas sin precio llevaban schema `Product`; ahora no lo llevan, como pide Google.
- Precios fijos en el prompt del bot: después del aumento del 5 % el bot mostraba precios viejos. Ahora el prompt no lleva precios y el bot los lee de D1.
- El asistente listaba productos en texto, sin foto. Ahora detecta los productos y muestra su tarjeta.
- El asistente apilaba avisos del carrito, bloqueaba la escritura y "+ Añadir" fallaba fuera del inicio.
- Merchant Center marcó "información engañosa": se quitaron promesas que no aplican y se agregó la identidad del vendedor, las políticas y las reseñas verificables.
- El encabezado se salía en pantallas angostas: los elementos secundarios se ocultan por ancho.
- Los celulares guardaban CSS/JS viejo: se versionan los archivos con `?v=`.

---

# Detalle técnico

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
