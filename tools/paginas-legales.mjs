// Genera las páginas institucionales y legales en site/<slug>/index.html (quiénes somos, contacto,
// envíos, cambios y devoluciones, privacidad, cookies). Textos en lib/legales.mjs.
// Uso: node tools/paginas-legales.mjs   (también lo llama tools/build-seo.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGINAS_LEGALES, legalPage } from '../lib/render.mjs';
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
for (const pg of PAGINAS_LEGALES) {
  const dir = path.join(SITE, pg.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), legalPage(pg));
}
console.log(`[ok] ${PAGINAS_LEGALES.length} páginas legales e institucionales`);
