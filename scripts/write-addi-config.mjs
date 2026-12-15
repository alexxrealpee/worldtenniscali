// Se ejecuta después de "vite build" (también en Hostinger).
// Crea dist/api/addi/config.php con las variables de entorno de Hostinger,
// así las credenciales de Addi nunca se guardan en GitHub.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Clave interna nueva en cada despliegue: la usan el servidor Node y el PHP de correos
// para que nadie más pueda pedir que se envíen correos de contraseña.
{
  const destino = path.resolve('dist/api/notify/clave-interna.php');
  if (fs.existsSync(path.dirname(destino))) {
    const clave = crypto.randomBytes(32).toString('base64url');
    fs.writeFileSync(destino, `<?php\n// Generado en el despliegue. No editar.\nreturn '${clave}';\n`, { mode: 0o640 });
    console.log('[correo] clave interna creada.');
  }
}

const env = (...names) => {
  for (const n of names) {
    const v = (process.env[n] || '').trim();
    if (v) return v;
  }
  return '';
};

const clientId = env('ADDI_CLIENT_ID');
const clientSecret = env('ADDI_CLIENT_SECRET', 'DDI_CLIENT_SECRET');
const target = path.resolve('dist/api/addi/config.php');

if (!clientId || !clientSecret) {
  console.log('[addi] Sin ADDI_CLIENT_ID / ADDI_CLIENT_SECRET en el entorno: no se crea config.php.');
  process.exit(0);
}
if (!fs.existsSync(path.dirname(target))) {
  console.log('[addi] No existe dist/api/addi: nada que hacer.');
  process.exit(0);
}

// Texto PHP entre comillas simples, escapado
const php = (v) => `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const cfg = {
  environment: env('ADDI_ENVIRONMENT') || 'production',
  client_id: clientId,
  client_secret: clientSecret,
  notify_user: env('ADDI_NOTIFY_USER'),
  notify_pass: env('ADDI_NOTIFY_PASS'),
  ally_slug: env('ADDI_ALLY_SLUG') || 'worldtennis13-ecommerce',
  store_url: 'https://worldtenniscali.com',
  logo_url: 'https://worldtenniscali.com/og-image.jpg',
  firebase_project: 'worldtenniscali-551d9',
};
const body =
  "<?php\n// Generado automáticamente en el despliegue desde las variables de entorno. No editar.\nreturn [\n" +
  Object.entries(cfg)
    .map(([k, v]) => `    '${k}' => ${php(v)},`)
    .join('\n') +
  '\n];\n';
fs.writeFileSync(target, body, { mode: 0o640 });
console.log('[addi] config.php creado desde las variables de entorno.');
