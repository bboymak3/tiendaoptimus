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

## Publicar cambios

Los archivos generados se suben a GitHub (no hay build en Cloudflare), así que después de cambiar
`site/products.json` hay que correr `build-seo.mjs` y subir el resultado:

```bash
node tools/build-seo.mjs                       # fichas, sitemap, robots, JSON-LD, catálogo para optimuscars.cl
git push origin main                           # Cloudflare publica solo
node tools/sync-bot-tenant.mjs --execute       # productos -> bot (D1)
node tools/set-bot-prompt.mjs                  # prompt + catálogo -> bot (D1)
```

`build-seo.mjs` genera:

- `site/producto/<id>/index.html`: título, meta description, canonical, Open Graph y Schema.org `Product` + `Offer` + `BreadcrumbList`.
- Bloque JSON-LD del inicio (`OnlineStore`, `WebSite`, `ItemList`) entre los marcadores `<!-- SEO:JSONLD -->`.
- `site/sitemap.xml` (con fotos) y `site/robots.txt`.
- `site/catalogo-optimuscars.json`: catálogo liviano (foto, precio y URL de cada ficha) que usa optimuscars.cl.
- Reescribe las fotos `pub-….r2.dev` a `fotos.optimuscars.cl` (`tools/r2-base.json` → `publicBase`).

Enlaces directos: `/?p=<id>` abre el producto en el catálogo y `/?cat=<categoría>` filtra.

## Seguridad

`site/_headers`: CSP (scripts solo propios, fotos de `fotos.optimuscars.cl`, asistente solo desde `botproducto.makeseo.app`, iframe solo en optimuscars.cl), nosniff, Referrer-Policy, Permissions-Policy y HSTS. Los tokens de Cloudflare se pasan por variable de entorno, nunca en archivos.
