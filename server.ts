import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
// Datos en MySQL de Hostinger (antes Firestore). Archivo .mjs para que Node lo cargue tal cual.
import { crearTablas, dbConfigurada, rutasDatos } from './server/datos.mjs';

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAILS = ['alexxrealpee@gmail.com', 'worldtenniscolombia@gmail.com', 'toroluis0423@gmail.com'];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const ROOT_DIR = process.cwd();
const UPLOADS_ROOT = path.resolve(ROOT_DIR, 'public', 'uploads');
const PRODUCTS_UPLOAD_DIR = path.resolve(UPLOADS_ROOT, 'products');

fs.mkdirSync(PRODUCTS_UPLOAD_DIR, { recursive: true });

interface FirebaseWebConfig {
  apiKey?: string;
  projectId?: string;
}

function loadFirebaseWebConfig(): FirebaseWebConfig {
  try {
    const configPath = path.resolve(ROOT_DIR, 'src', 'config', 'firebase.json');
    const raw = fs.readFileSync(configPath, 'utf-8');
    return JSON.parse(raw) as FirebaseWebConfig;
  } catch {
    return {};
  }
}

const firebaseWebConfig = loadFirebaseWebConfig();
const FIREBASE_API_KEY =
  process.env.VITE_FIREBASE_API_KEY || firebaseWebConfig.apiKey || '';

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/avif': '.avif',
};

function matchesImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimeType === 'image/avif') {
    const header = buf.subarray(4, 16).toString('ascii');
    return header.includes('ftypavif') || header.includes('ftypavis');
  }
  return false;
}

function sanitizeBaseName(filename: string): string {
  const base = path.basename(filename, path.extname(filename));
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean || 'sneaker';
}

interface VerifiedAdmin {
  uid: string;
  email: string;
}

async function verifyAdminRequest(req: Request): Promise<VerifiedAdmin | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || !FIREBASE_API_KEY) {
    return null;
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!resp.ok) {
      return null;
    }

    const payload = (await resp.json()) as {
      users?: { localId?: string; email?: string; disabled?: boolean }[];
    };
    const user = payload.users?.[0];
    if (!user || user.disabled || !user.localId || !user.email) {
      return null;
    }

    if (!ADMIN_EMAILS.includes(user.email.trim().toLowerCase())) {
      return null;
    }

    return { uid: user.localId, email: user.email };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // API de datos (productos, pedidos, reservas, clientes, ajustes) en MySQL
  app.use('/api', rutasDatos({ apiKey: FIREBASE_API_KEY }));
  if (dbConfigurada()) {
    crearTablas()
      .then(() => console.log('[mysql] Tablas listas'))
      .catch((e) => console.error('[mysql] No se pudo preparar la base de datos:', e?.message));
  } else {
    console.warn('[mysql] Falta DB_NAME / DB_USER: la API de datos responde 503 hasta configurarlas');
  }

  // Servir imágenes subidas localmente desde Node en /uploads
  app.use(
    '/uploads',
    express.static(UPLOADS_ROOT, {
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // Listar imágenes guardadas en el servidor Node (solo Admin)
  app.get('/api/uploads', async (req: Request, res: Response) => {
    const admin = await verifyAdminRequest(req);
    if (!admin) {
      res.status(401).json({ error: 'Acceso autorizado requerido (Admin Firebase)' });
      return;
    }

    try {
      const entries = fs.readdirSync(PRODUCTS_UPLOAD_DIR, { withFileTypes: true });
      const files = entries
        .filter((e) => e.isFile() && /\.(png|jpg|webp|avif)$/i.test(e.name))
        .map((e) => {
          const fullPath = path.resolve(PRODUCTS_UPLOAD_DIR, e.name);
          const stat = fs.statSync(fullPath);
          return {
            filename: e.name,
            url: `/uploads/products/${e.name}`,
            sizeBytes: stat.size,
            updatedAt: stat.mtime.toISOString(),
          };
        })
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));

      res.json({ files });
    } catch {
      res.status(500).json({ error: 'No se pudo leer la carpeta de imágenes' });
    }
  });

  // Subir una imagen al servidor Node y devolver la ruta local (/uploads/products/...)
  app.post('/api/uploads', async (req: Request, res: Response) => {
    const admin = await verifyAdminRequest(req);
    if (!admin) {
      res.status(401).json({ error: 'Inicia sesión como administrador para subir imágenes' });
      return;
    }

    const body = req.body as {
      filename?: unknown;
      mimeType?: unknown;
      dataBase64?: unknown;
    };

    if (
      typeof body?.filename !== 'string' ||
      typeof body?.mimeType !== 'string' ||
      typeof body?.dataBase64 !== 'string'
    ) {
      res.status(400).json({ error: 'Datos de imagen inválidos' });
      return;
    }

    const mimeType = body.mimeType.trim().toLowerCase();
    const ext = ALLOWED_MIME_TO_EXT[mimeType];
    if (!ext) {
      res.status(400).json({ error: 'Formato no permitido. Usa PNG, JPG, WebP o AVIF.' });
      return;
    }

    const base64Clean = body.dataBase64.includes(',')
      ? body.dataBase64.slice(body.dataBase64.indexOf(',') + 1)
      : body.dataBase64;

    const buffer = Buffer.from(base64Clean, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'La imagen debe pesar entre 1 byte y 5 MB.' });
      return;
    }

    if (!matchesImageMagicBytes(buffer, mimeType)) {
      res.status(400).json({ error: 'El archivo no coincide con una imagen válida.' });
      return;
    }

    const safeName = `${Date.now()}-${sanitizeBaseName(body.filename)}${ext}`;
    const targetPath = path.resolve(PRODUCTS_UPLOAD_DIR, safeName);
    if (!targetPath.startsWith(PRODUCTS_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Ruta de archivo inválida' });
      return;
    }

    try {
      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({
        filename: safeName,
        url: `/uploads/products/${safeName}`,
        sizeBytes: buffer.length,
      });
    } catch {
      res.status(500).json({ error: 'Error guardando la imagen en Node' });
    }
  });

  // Eliminar una imagen subida en Node (solo Admin)
  app.delete('/api/uploads/:filename', async (req: Request, res: Response) => {
    const admin = await verifyAdminRequest(req);
    if (!admin) {
      res.status(401).json({ error: 'Acceso autorizado requerido' });
      return;
    }

    const rawFilename = String(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(png|jpg|webp|avif)$/.test(rawFilename)) {
      res.status(400).json({ error: 'Nombre de archivo inválido' });
      return;
    }

    const targetPath = path.resolve(PRODUCTS_UPLOAD_DIR, rawFilename);
    if (!targetPath.startsWith(PRODUCTS_UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Ruta inválida' });
      return;
    }

    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }

    res.json({ deleted: true, filename: rawFilename });
  });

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
