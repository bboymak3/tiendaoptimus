/**
 * set-bot-prompt.mjs — Aplica shop/tools/bot-prompt-optimus-store.txt como
 * custom_prompt del tenant (default slug: optimus-cars) en la D1 del bot.
 * Requiere env CLOUDFLARE_API_TOKEN. Uso: node tools/set-bot-prompt.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || '6fc12c9a89723c0039cf189380c0b02f';
const DB_ID = process.env.CLOUDFLARE_D1_ID || '678b4adc-232d-43db-86ec-230828268161';
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const SLUG = (process.env.TENANT_SLUG || 'optimus-cars').trim().toLowerCase();
if (!TOKEN) { console.error('Falta CLOUDFLARE_API_TOKEN'); process.exit(1); }

const API = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/d1/database/${DB_ID}/query`;
const d1 = async (sql, params = []) => {
  const r = await fetch(API, {
    method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params })
  });
  const j = await r.json();
  if (!j.success) throw new Error('D1: ' + JSON.stringify(j.errors));
  return j.result[0]?.results || [];
};

const base = fs.readFileSync(path.join(__dirname, 'bot-prompt-optimus-store.txt'), 'utf8');
const t = await d1('SELECT id, business_name FROM tenants WHERE slug = ?', [SLUG]);
if (!t.length) { console.error(`Tenant slug="${SLUG}" no existe. Ejecuta primero sync-bot-tenant.mjs --execute`); process.exit(1); }
const tenantId = t[0].id;

/* El catálogo ya no va en el prompt: el worker del bot (sgc-tienda) lo lee de D1 en cada
   conversación, así los productos del panel /admin se ven al instante. */
const prompt = base.trim();

await d1(
  `INSERT INTO sgc_tie_Config (tenant_id, clave, valor) VALUES (?, 'custom_prompt', ?)
   ON CONFLICT(tenant_id, clave) DO UPDATE SET valor = excluded.valor`,
  [tenantId, prompt]
);
const chk = await d1(`SELECT LENGTH(valor) AS len FROM sgc_tie_Config WHERE tenant_id=? AND clave='custom_prompt'`, [tenantId]);
console.log(`[ok] custom_prompt aplicado a tenant ${tenantId} ("${t[0].business_name}") — ${chk[0]?.len} caracteres`);
console.log(`Chat: https://botproducto.makeseo.app/chat?t=${tenantId}`);
