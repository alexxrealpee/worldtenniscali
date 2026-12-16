import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
// Todo en Hostinger: datos en MySQL, cuentas propias y fotos en img.linnk.pro (sin Firebase).
// Archivos .mjs para que Node los cargue tal cual.
import { ADMIN_EMAILS, crearTablas, db, dbConfigurada, rutasDatos } from './server/datos.mjs';
import { crearCuentas, crearTablasCuentas } from './server/cuentas.mjs';
import { crearTablasImagenes, rutasImagenes } from './server/imagenes.mjs';
import { addiConfigurado, crearTablasAddi, rutasAddi } from './server/addi.mjs';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
// Fotos antiguas que se guardaron en el propio servidor (se siguen sirviendo si existen)
const UPLOADS_ROOT = path.resolve(ROOT_DIR, 'public', 'uploads');

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(
    express.json({
      limit: '8mb',
      // Addi exige que su aviso se responda con el mismo cuerpo exacto
      verify: (req, _res, buf) => {
        if ((req as Request).originalUrl?.startsWith('/api/addi/notificacion')) (req as Request & { rawBody?: Buffer }).rawBody = Buffer.from(buf);
      },
    })
  );

  const cuentas = crearCuentas({ db, adminEmails: ADMIN_EMAILS });
  const sinDb = (_req: Request, res: Response, next: () => void) => {
    if (!dbConfigurada()) {
      res.status(503).json({ error: 'La base de datos MySQL no está configurada en el servidor' });
      return;
    }
    next();
  };

  // Pago en cuotas con Addi (las credenciales solo las ve Node)
  app.use('/api/addi', sinDb, rutasAddi());
  // Cuentas (correo y contraseña, invitados, recuperar contraseña)
  app.use('/api/cuenta', sinDb, cuentas.rutas(express));
  // Fotos y comprobantes (img.linnk.pro)
  app.use('/api', sinDb, rutasImagenes({ db, verificar: cuentas.verificar }));
  // Datos de la tienda (productos, pedidos, reservas, clientes, ajustes)
  app.use('/api', rutasDatos({ verificar: cuentas.verificar }));

  if (dbConfigurada()) {
    crearTablas()
      .then(() => crearTablasCuentas(db()))
      .then(() => crearTablasImagenes(db()))
      .then(() => crearTablasAddi(db()))
      .then(() => console.log(`[mysql] Tablas listas · Addi ${addiConfigurado() ? 'configurado' : 'SIN credenciales'}`))
      .catch((e) => console.error('[mysql] No se pudo preparar la base de datos:', e?.message));
  } else {
    console.warn('[mysql] Falta DB_NAME / DB_USER: la API responde 503 hasta configurarlas');
  }

  if (fs.existsSync(UPLOADS_ROOT)) {
    app.use(
      '/uploads',
      express.static(UPLOADS_ROOT, {
        maxAge: '7d',
        setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
      })
    );
  }

  const isDev =
    process.env.NODE_ENV === 'development' ||
    (!process.env.NODE_ENV && !fs.existsSync(path.resolve(ROOT_DIR, 'dist', 'index.html')));

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    // Los .php los ejecuta PHP; Node nunca debe entregar su código (tienen claves)
    app.use((req, res, next) => (/\.php(\?|$)/i.test(req.path) ? res.status(404).end() : next()));
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WORLDTENNISCALI Node server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
