import { Check, Copy, Download, ExternalLink, Facebook, RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { META_PIXEL_ID, STORE_PUBLIC_URL } from '../config/meta';
import { fetchMetaIntegration, saveMetaIntegration } from '../lib/firebase';
import { applyMetaDomainVerification, getMetaPixelStatus, initMetaPixel, metaEvents } from '../lib/metaPixel';
import { Sneaker } from '../types/store';
import { downloadMetaCatalogCsv } from '../utils/metaCatalog';

const FEED_URL = `${STORE_PUBLIC_URL}/api/meta/catalog.php`;

const TRACKED_EVENTS: { name: string; when: string }[] = [
  { name: 'PageView', when: 'Cada página o sección visitada' },
  { name: 'ViewContent', when: 'Al abrir un producto' },
  { name: 'Search', when: 'Al buscar en la tienda' },
  { name: 'AddToWishlist', when: 'Al guardar en favoritos' },
  { name: 'AddToCart', when: 'Al agregar al carrito' },
  { name: 'InitiateCheckout', when: 'Al empezar a pagar' },
  { name: 'Purchase', when: 'Al confirmar un pedido (con valor en COP)' },
  { name: 'Contact', when: 'Al tocar el botón de WhatsApp' },
];

function Card({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-[#E5E5E5] rounded-xl p-5 sm:p-6 space-y-4 min-w-0">
      <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-[0.04em] text-black">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-stretch gap-2 min-w-0">
      <code className="flex-1 min-w-0 truncate bg-[#F5F5F5] border border-[#E5E5E5] rounded-lg px-3 py-2 text-xs">
        {value}
      </code>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard?.writeText(value).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          });
        }}
        className="shrink-0 inline-flex items-center gap-1 px-3 rounded-lg border border-[#E5E5E5] text-xs font-semibold hover:bg-[#F5F5F5]"
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        {copied ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  );
}

export function MetaIntegrationPanel({ products }: { products: Sneaker[] }) {
  const [loading, setLoading] = useState(true);
  const [pixelId, setPixelId] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [domainVerification, setDomainVerification] = useState('');
  const [updatedInfo, setUpdatedInfo] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [status, setStatus] = useState(getMetaPixelStatus());

  useEffect(() => {
    let cancelled = false;
    fetchMetaIntegration().then((meta) => {
      if (cancelled) return;
      setPixelId(meta?.pixelId || META_PIXEL_ID || '');
      setEnabled(meta ? meta.enabled : true);
      setDomainVerification(meta?.domainVerification || '');
      if (meta?.updatedAt) {
        const when = new Date(meta.updatedAt);
        setUpdatedInfo(
          `Última actualización: ${isNaN(when.getTime()) ? meta.updatedAt : when.toLocaleString('es-CO')}${
            meta.updatedBy ? ` · ${meta.updatedBy}` : ''
          }`,
        );
      }
      setLoading(false);
    });
    const timer = window.setInterval(() => setStatus(getMetaPixelStatus()), 1500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const cleanPixel = pixelId.replace(/\D/g, '');
  const pixelValid = cleanPixel.length >= 10 && cleanPixel.length <= 20;
  const cleanDomain = domainVerification.trim();
  const domainValid = cleanDomain === '' || /^[A-Za-z0-9_-]{1,64}$/.test(cleanDomain);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (cleanPixel && !pixelValid) {
      setNotice({ kind: 'error', text: 'El ID del Pixel debe tener entre 10 y 20 números.' });
      return;
    }
    if (!domainValid) {
      setNotice({ kind: 'error', text: 'El código de verificación solo puede tener letras, números, - y _.' });
      return;
    }
    setSaving(true);
    try {
      await saveMetaIntegration({ pixelId: cleanPixel, enabled, domainVerification: cleanDomain });
      if (cleanDomain) applyMetaDomainVerification(cleanDomain);
      if (enabled && cleanPixel) initMetaPixel(cleanPixel);
      setStatus(getMetaPixelStatus());
      setUpdatedInfo(`Última actualización: ${new Date().toLocaleString('es-CO')}`);
      setNotice({
        kind: 'ok',
        text: 'Configuración guardada. Ya aplica en la tienda para todos los visitantes.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setNotice({
        kind: 'error',
        text: /permission/i.test(msg)
          ? 'Sin permiso para guardar. Revisa que tu correo sea administrador y que las reglas estén publicadas.'
          : `No se pudo guardar: ${msg}`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = () => {
    if (!pixelValid) {
      setNotice({ kind: 'error', text: 'Primero escribe un ID de Pixel válido.' });
      return;
    }
    initMetaPixel(cleanPixel);
    metaEvents.test();
    setStatus(getMetaPixelStatus());
    setNotice({
      kind: 'ok',
      text: 'Evento de prueba enviado. Revísalo en Administrador de eventos → Probar eventos (puede tardar unos segundos).',
    });
  };

  const statusLabel = !status.initialized
    ? { text: 'Inactivo en esta sesión', cls: 'bg-[#F5F5F5] text-[#707070]' }
    : status.scriptStatus === 'blocked'
      ? { text: 'Bloqueado por el navegador (adblock)', cls: 'bg-amber-100 text-amber-800' }
      : status.scriptStatus === 'loaded'
        ? { text: `Activo · ${status.pixelId}`, cls: 'bg-emerald-100 text-emerald-800' }
        : { text: 'Cargando…', cls: 'bg-sky-100 text-sky-800' };

  const inputCls =
    'w-full border border-[#E5E5E5] rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:border-black disabled:bg-[#F5F5F5]';

  return (
    <div className="space-y-6 max-w-3xl min-w-0">
      {/* 1. Pixel */}
      <Card title="Pixel de Meta (Facebook e Instagram)" icon={<Facebook className="w-4 h-4" />}>
        <p className="text-sm text-[#555]">
          El Pixel mide visitas, productos vistos, carritos y compras para optimizar tus anuncios y crear públicos de
          remarketing. Pega aquí el ID y guarda: no hace falta volver a subir la página.
        </p>
        <form onSubmit={handleSave} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#333]">ID del Pixel / Conjunto de datos</span>
            <input
              inputMode="numeric"
              placeholder="Ej: 1234567890123456"
              value={pixelId}
              disabled={loading}
              onChange={(e) => setPixelId(e.target.value.replace(/[^\d]/g, '').slice(0, 20))}
              className={inputCls}
            />
            <span className="block text-[11px] text-[#707070]">
              Lo encuentras en Administrador de eventos → tu conjunto de datos → Configuración → "Identificador".
            </span>
          </label>

          <label className="flex items-center justify-between gap-3 border border-[#E5E5E5] rounded-lg px-3 py-2.5 cursor-pointer">
            <span className="text-sm font-medium">Pixel activo en la tienda</span>
            <input
              type="checkbox"
              checked={enabled}
              disabled={loading}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-5 h-5 accent-black"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-[#333]">
              Código de verificación de dominio (opcional)
            </span>
            <input
              placeholder="Ej: abc123def456ghi789"
              value={domainVerification}
              disabled={loading}
              onChange={(e) => setDomainVerification(e.target.value.trim().slice(0, 64))}
              className={inputCls}
            />
            <span className="block text-[11px] text-[#707070]">
              En Meta Business → Seguridad de la marca → Dominios → Agregar → "Etiqueta meta", copia solo el valor de{' '}
              <code>content</code>.
            </span>
          </label>

          {notice && (
            <p
              className={`text-sm rounded-lg px-3 py-2 ${
                notice.kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
              }`}
            >
              {notice.text}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="submit"
              disabled={saving || loading}
              className="inline-flex items-center justify-center gap-2 bg-black text-white rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Guardar
            </button>
            <button
              type="button"
              onClick={handleTest}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 border border-[#E5E5E5] rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-[#F5F5F5]"
            >
              <Zap className="w-4 h-4" />
              Probar Pixel
            </button>
            <a
              href="https://business.facebook.com/events_manager2"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 border border-[#E5E5E5] rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-[#F5F5F5]"
            >
              <ExternalLink className="w-4 h-4" />
              Eventos
            </a>
          </div>
        </form>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`px-2.5 py-1 rounded-full font-semibold ${statusLabel.cls}`}>{statusLabel.text}</span>
          {updatedInfo && <span className="text-[#707070]">{updatedInfo}</span>}
        </div>
      </Card>

      {/* 2. Eventos */}
      <Card title="Eventos que se envían" icon={<Zap className="w-4 h-4" />}>
        <ul className="divide-y divide-[#F0F0F0] text-sm">
          {TRACKED_EVENTS.map((ev) => (
            <li key={ev.name} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 py-2">
              <code className="font-semibold text-black">{ev.name}</code>
              <span className="text-[#555] text-xs sm:text-sm">{ev.when}</span>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-[#707070]">
          Purchase usa el número de pedido como ID de evento para evitar compras duplicadas. Los productos se envían
          con su SKU para que coincidan con el catálogo.
        </p>
      </Card>

      {/* 3. Catálogo */}
      <Card title="Catálogo para Facebook e Instagram Shopping" icon={<Download className="w-4 h-4" />}>
        <p className="text-sm text-[#555]">
          Usa el feed automático para que Meta actualice precios, fotos y disponibilidad todos los días. Incluye el
          precio normal tachado y el precio de promoción.
        </p>
        <div className="space-y-1.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#333]">URL del feed (recomendado)</span>
          <CopyField value={FEED_URL} />
        </div>
        <ol className="list-decimal pl-5 space-y-1 text-sm text-[#333]">
          <li>Abre Commerce Manager → Catálogo → Orígenes de datos → Agregar artículos.</li>
          <li>Elige "Feed de datos" → "Feed programado" y pega la URL de arriba.</li>
          <li>Frecuencia: diaria · Moneda: COP. Conecta el catálogo con tu Pixel.</li>
        </ol>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => downloadMetaCatalogCsv(products)}
            className="inline-flex items-center justify-center gap-2 border border-[#E5E5E5] rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-[#F5F5F5]"
          >
            <Download className="w-4 h-4" />
            Descargar CSV ({products.length})
          </button>
          <a
            href="https://business.facebook.com/commerce"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 border border-[#E5E5E5] rounded-lg px-4 py-2.5 text-sm font-semibold hover:bg-[#F5F5F5]"
          >
            <ExternalLink className="w-4 h-4" />
            Commerce Manager
          </a>
        </div>
      </Card>

      {/* 4. Pasos */}
      <Card title="Lista de configuración" icon={<ShieldCheck className="w-4 h-4" />}>
        <ol className="list-decimal pl-5 space-y-2 text-sm text-[#333]">
          <li>
            <strong>Crear el Pixel:</strong> Administrador de eventos → Conectar orígenes de datos → Web → nombre
            "WORLDTENNISCALI". Copia el ID y guárdalo arriba.
          </li>
          <li>
            <strong>Verificar el dominio</strong> <code>worldtenniscali.com</code>: lo más estable es por DNS. En
            Hostinger → Dominios → DNS, agrega el registro TXT que da Meta. (También sirve el código de arriba.)
          </li>
          <li>
            <strong>Eventos de conversión:</strong> en Administrador de eventos → Medición agregada de eventos, prioriza
            Purchase, InitiateCheckout y AddToCart.
          </li>
          <li>
            <strong>Catálogo:</strong> crea el catálogo con el feed y vincúlalo al Pixel para anuncios dinámicos.
          </li>
          <li>
            <strong>Tienda en Facebook/Instagram:</strong> Commerce Manager → Crear tienda → finalizar compra en el
            sitio web.
          </li>
          <li>
            <strong>Probar:</strong> usa "Probar Pixel" o la extensión Meta Pixel Helper en Chrome.
          </li>
        </ol>
      </Card>
    </div>
  );
}
