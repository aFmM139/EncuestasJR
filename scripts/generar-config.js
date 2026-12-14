const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..');
const nombres = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'];
const valores = {};

const env = path.join(raiz, '.env');
if (fs.existsSync(env)) {
  for (const linea of fs.readFileSync(env, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const partes = linea.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (partes) valores[partes[1]] = partes[2].replace(/^["']|["']$/g, '');
  }
}
for (const n of nombres) if (process.env[n]) valores[n] = process.env[n].trim();

function parar(mensaje) {
  console.error(mensaje);
  process.exit(1);
}

const faltan = nombres.filter(n => !valores[n]);
if (faltan.length) parar('Faltan en .env o en GitHub: ' + faltan.join(', '));

function esSecreta(clave) {
  if (clave.startsWith('sb_secret_')) return true;
  try {
    return JSON.parse(Buffer.from(clave.split('.')[1], 'base64url')).role === 'service_role';
  } catch {
    return false;
  }
}
if (esSecreta(valores.SUPABASE_PUBLISHABLE_KEY)) parar('PELIGRO: pusiste una clave SECRETA. Usa la clave publishable.');

const config = Object.fromEntries(nombres.map(n => [n, valores[n]]));
fs.writeFileSync(path.join(raiz, 'js', 'config.js'), 'window.CONFIG = ' + JSON.stringify(config, null, 2) + ';\n');
console.log('Listo: js/config.js creado');