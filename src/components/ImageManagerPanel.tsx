import { AlertTriangle, Check, ExternalLink, ImageDown, RefreshCw, Search, Square, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  compressImageBlob,
  deleteStoredProductImage,
  downloadImageBlob,
  formatFileSize,
  getStorageFileInfo,
  IMAGE_PROFILES,
  listProductStoragePaths,
  overwriteStorageImage,
  publicStorageUrl,
  storagePathFromUrl,
} from '../lib/firebase';
import { Order, Sneaker } from '../types/store';
import { getProductImages } from '../utils/productImages';

/** Peso máximo de cada imagen: por encima de esto se marca como pesada y se optimiza. */
const MAX_IMAGE_BYTES = 80 * 1024;
const HEAVY_PHOTO_BYTES = MAX_IMAGE_BYTES;
const HEAVY_THUMB_BYTES = MAX_IMAGE_BYTES;
const PAGE_SIZE = 20;
const SIZE_CACHE_KEY = 'wtc_image_sizes_v1';

type Kind = 'photo' | 'thumb';

interface ImageUse {
  productId: string;
  productName: string;
  slot: string; // "Foto 1", "Miniatura"...
}

interface ImageEntry {
  path: string;
  url: string;
  kind: Kind;
  uses: ImageUse[];
}

type RowStatus =
  | { state: 'working' }
  | { state: 'done'; before: number; after: number }
  | { state: 'skipped'; message: string }
  | { state: 'error'; message: string };

interface Props {
  products: Sneaker[];
  orders: Order[];
}

function loadSizeCache(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(SIZE_CACHE_KEY) || '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

function saveSizeCache(sizes: Record<string, number>) {
  try {
    localStorage.setItem(SIZE_CACHE_KEY, JSON.stringify(sizes));
  } catch {
    // sin espacio: se vuelve a analizar la próxima vez
  }
}

const isHeavy = (kind: Kind, size: number) => size > (kind === 'thumb' ? HEAVY_THUMB_BYTES : HEAVY_PHOTO_BYTES);

export function ImageManagerPanel({ products, orders }: Props) {
  const [tab, setTab] = useState<'pesadas' | 'todas' | 'sinuso'>('pesadas');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sizes, setSizes] = useState<Record<string, number>>(() => loadSizeCache());
  const [scan, setScan] = useState<{ done: number; total: number } | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [status, setStatus] = useState<Record<string, RowStatus>>({});
  const [bust, setBust] = useState<Record<string, number>>({});
  const [bulk, setBulk] = useState<{ done: number; total: number; saved: number } | null>(null);
  const stopRef = useRef(false);
  const [orphans, setOrphans] = useState<string[] | null>(null);
  const [orphanLoading, setOrphanLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | 'all' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Todas las imágenes de Storage que usan los productos, agrupadas por archivo
  const { entries, externalCount } = useMemo(() => {
    const map = new Map<string, ImageEntry>();
    let external = 0;
    const add = (url: string | undefined, kind: Kind, use: ImageUse) => {
      if (!url) return;
      const path = storagePathFromUrl(url);
      if (!path) {
        external++;
        return;
      }
      const e = map.get(path) ?? { path, url, kind, uses: [] };
      if (kind === 'photo') e.kind = 'photo';
      e.uses.push(use);
      map.set(path, e);
    };
    products.forEach((p) => {
      getProductImages(p).forEach((u, i) => add(u, 'photo', { productId: p.id, productName: p.name, slot: `Foto ${i + 1}` }));
      add(p.thumbnail, 'thumb', { productId: p.id, productName: p.name, slot: 'Miniatura' });
    });
    return { entries: [...map.values()], externalCount: external };
  }, [products]);

  const usedPaths = useMemo(() => new Set(entries.map((e) => e.path)), [entries]);
  const orderPaths = useMemo(
    () => new Set(orders.flatMap((o) => o.items.map((i) => storagePathFromUrl(i.image) || '')).filter(Boolean)),
    [orders]
  );

  const analyzed = entries.filter((e) => sizes[e.path] !== undefined).length;
  const totalBytes = entries.reduce((n, e) => n + (sizes[e.path] ?? 0), 0);
  const heavyEntries = entries.filter((e) => sizes[e.path] !== undefined && isHeavy(e.kind, sizes[e.path]));
  const heavyBytes = heavyEntries.reduce((n, e) => n + sizes[e.path], 0);

  const runScan = async (paths: string[]) => {
    setScanError(null);
    const next = { ...sizes };
    let done = 0;
    let idx = 0;
    setScan({ done: 0, total: paths.length });
    const worker = async () => {
      while (idx < paths.length) {
        const path = paths[idx++];
        try {
          next[path] = (await getStorageFileInfo(path)).size;
        } catch {
          // archivo inexistente o sin permiso: se omite
        }
        done++;
        if (done % 25 === 0 || done === paths.length) {
          setScan({ done, total: paths.length });
          setSizes({ ...next });
        }
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(8, paths.length) }, worker));
      setSizes({ ...next });
      saveSizeCache(next);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : String(err));
    } finally {
      setScan(null);
    }
  };

  // Primera vez: analiza solo lo que falta
  useEffect(() => {
    const missing = entries.filter((e) => sizes[e.path] === undefined).map((e) => e.path);
    if (missing.length > 0 && !scan) void runScan(missing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries.length]);

  const optimizeOne = async (entry: ImageEntry): Promise<number> => {
    setStatus((s) => ({ ...s, [entry.path]: { state: 'working' } }));
    try {
      const original = await downloadImageBlob(publicStorageUrl(entry.path));
      const profile = entry.kind === 'thumb' ? IMAGE_PROFILES.thumbnail : IMAGE_PROFILES.photo;
      if (original.size <= MAX_IMAGE_BYTES) {
        setStatus((s) => ({ ...s, [entry.path]: { state: 'skipped', message: `Ya pesa ${formatFileSize(original.size)} (80 KB o menos)` } }));
        setSizes((prev) => {
          const next = { ...prev, [entry.path]: original.size };
          saveSizeCache(next);
          return next;
        });
        return 0;
      }
      // Objetivo: 80 KB o menos (baja calidad y, si hace falta, tamaño)
      const { blob } = await compressImageBlob(original, {
        ...profile,
        targetBytes: Math.min(profile.targetBytes, MAX_IMAGE_BYTES),
        minQuality: Math.min(profile.minQuality, 0.45),
      });
      if (blob === original || blob.size >= original.size) {
        setStatus((s) => ({ ...s, [entry.path]: { state: 'skipped', message: 'No se pudo reducir más' } }));
        setSizes((prev) => {
          const next = { ...prev, [entry.path]: original.size };
          saveSizeCache(next);
          return next;
        });
        return 0;
      }
      // Misma dirección: el enlace que ya tiene el producto (y los pedidos) sigue funcionando
      // y ahora entrega la versión liviana. No hace falta modificar ningún producto.
      await overwriteStorageImage(entry.path, blob);
      setSizes((prev) => {
        const next = { ...prev, [entry.path]: blob.size };
        saveSizeCache(next);
        return next;
      });
      setBust((b) => ({ ...b, [entry.path]: Date.now() }));
      setStatus((s) => ({ ...s, [entry.path]: { state: 'done', before: original.size, after: blob.size } }));
      return original.size - blob.size;
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      const message =
        err instanceof TypeError
          ? 'No se pudo descargar la foto. Funciona en worldtenniscali.com con la carpeta api/img subida.'
          : /unauthorized|permission/i.test(raw)
            ? 'Sin permiso para reemplazar (inicia sesión como administrador).'
            : raw;
      setStatus((s) => ({ ...s, [entry.path]: { state: 'error', message } }));
      return 0;
    }
  };

  const optimizeAllHeavy = async () => {
    // Todas las imágenes de más de 80 KB (y las que aún no tienen peso analizado)
    const list = entries
      .filter((e) => sizes[e.path] === undefined || sizes[e.path] > MAX_IMAGE_BYTES)
      .sort((a, b) => (sizes[b.path] ?? 0) - (sizes[a.path] ?? 0));
    stopRef.current = false;
    let saved = 0;
    setBulk({ done: 0, total: list.length, saved: 0 });
    for (let i = 0; i < list.length; i++) {
      if (stopRef.current) break;
      saved += await optimizeOne(list[i]);
      setBulk({ done: i + 1, total: list.length, saved });
    }
    setNotice(`Listo: ${formatFileSize(saved)} menos en total.`);
    setBulk(null);
  };

  const loadOrphans = async () => {
    setOrphanLoading(true);
    setScanError(null);
    try {
      const all = await listProductStoragePaths();
      const unused = all.filter((p) => !usedPaths.has(p));
      setOrphans(unused);
      await runScan(unused.filter((p) => sizes[p] === undefined));
    } catch (err) {
      setScanError(err instanceof Error ? err.message : String(err));
    } finally {
      setOrphanLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'sinuso' && orphans === null && !orphanLoading) void loadOrphans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const deleteOrphans = async (paths: string[]) => {
    const safe = paths.filter((p) => !orderPaths.has(p) && !usedPaths.has(p));
    const removed: string[] = [];
    let freed = 0;
    for (const p of safe) {
      try {
        await deleteStoredProductImage(p);
        removed.push(p);
        freed += sizes[p] ?? 0;
      } catch {
        // se deja en la lista
      }
    }
    const deleted = removed.length;
    setOrphans((prev) => (prev ?? []).filter((p) => !removed.includes(p)));
    setSizes((prev) => {
      const next = { ...prev };
      removed.forEach((p) => delete next[p]);
      saveSizeCache(next);
      return next;
    });
    setNotice(`${deleted} ${deleted === 1 ? 'archivo eliminado' : 'archivos eliminados'} · ${formatFileSize(freed)} liberados.`);
  };

  // Filas visibles
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (tab === 'sinuso') {
      return (orphans ?? [])
        .map((path) => ({ path, url: publicStorageUrl(path), kind: 'photo' as Kind, uses: [] as ImageUse[] }))
        .filter((e) => !q || e.path.toLowerCase().includes(q))
        .sort((a, b) => (sizes[b.path] ?? 0) - (sizes[a.path] ?? 0));
    }
    return entries
      .filter((e) => tab === 'todas' || (sizes[e.path] !== undefined && isHeavy(e.kind, sizes[e.path])) || status[e.path]?.state === 'done')
      .filter((e) => !q || e.uses.some((u) => u.productName.toLowerCase().includes(q)) || e.path.toLowerCase().includes(q))
      .sort((a, b) => (sizes[b.path] ?? -1) - (sizes[a.path] ?? -1));
  }, [tab, entries, orphans, sizes, search, status]);

  useEffect(() => setPage(1), [tab, search]);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const orphanBytes = (orphans ?? []).reduce((n, p) => n + (sizes[p] ?? 0), 0);
  const busy = Boolean(bulk) || Boolean(scan);

  const tabBtn = (id: typeof tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
        tab === id ? 'border-black bg-black text-[#00FF00]' : 'border-[#E5E5E5] bg-white hover:border-black'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-5 min-w-0">
      {/* Resumen */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Imágenes en uso', value: entries.length.toLocaleString('es-CO'), sub: `${analyzed} analizadas` },
          { label: 'Peso total', value: formatFileSize(totalBytes), sub: 'fotos + miniaturas' },
          { label: 'Pesadas', value: heavyEntries.length.toLocaleString('es-CO'), sub: formatFileSize(heavyBytes), warn: heavyEntries.length > 0 },
          {
            label: 'Sin usar',
            value: orphans === null ? '—' : orphans.length.toLocaleString('es-CO'),
            sub: orphans === null ? 'abre la pestaña' : formatFileSize(orphanBytes),
          },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-[#E5E5E5] rounded-xl p-4 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#707070] block mb-1">{k.label}</span>
            <div className={`font-display text-xl font-bold font-mono tabular-nums ${k.warn ? 'text-[#ba1a1a]' : 'text-black'}`}>
              {k.value}
            </div>
            <div className="text-xs text-[#5E5E5E] mt-0.5 font-mono tabular-nums">{k.sub}</div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-[#E5E5E5] rounded-xl p-5 space-y-4">
        <p className="text-xs text-[#555]">
          Al optimizar, la foto se comprime y se guarda <strong>en la misma dirección</strong>: el producto sigue
          mostrando la misma imagen, solo que más liviana, y la versión pesada desaparece. Cada imagen queda en{' '}
          <strong>80 KB o menos</strong>; las de más peso se marcan como pesadas.
          {externalCount > 0 && ` Hay ${externalCount} imágenes enlazadas de otras páginas que no se pueden optimizar aquí.`}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {tabBtn('pesadas', `Pesadas (${heavyEntries.length})`)}
          {tabBtn('todas', `Todas (${entries.length})`)}
          {tabBtn('sinuso', `Sin usar${orphans ? ` (${orphans.length})` : ''}`)}
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9a9a9a]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto o archivo…"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E5E5] text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tab !== 'sinuso' ? (
            <>
              {bulk ? (
                <button
                  type="button"
                  onClick={() => (stopRef.current = true)}
                  className="h-9 px-4 rounded-lg border border-black bg-white text-xs font-bold uppercase inline-flex items-center gap-2 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" /> Detener ({bulk.done}/{bulk.total} · -{formatFileSize(bulk.saved)})
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || heavyEntries.length === 0}
                  title="Comprime todas las imágenes de más de 80 KB y las guarda en la misma dirección"
                  onClick={() => void optimizeAllHeavy()}
                  className="h-9 px-4 rounded-lg border border-black bg-[#00FF00] text-black text-xs font-bold uppercase inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  <ImageDown className="w-3.5 h-3.5" /> Optimizar todas las imágenes a 80 KB ({heavyEntries.length})
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void runScan(entries.map((e) => e.path))}
                className="h-9 px-4 rounded-lg border border-[#E5E5E5] bg-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:border-black disabled:opacity-40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${scan ? 'animate-spin' : ''}`} />
                {scan ? `Analizando ${scan.done}/${scan.total}…` : 'Volver a analizar pesos'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={busy || orphanLoading || !orphans?.length}
                onClick={() => setConfirmDelete('all')}
                className="h-9 px-4 rounded-lg border border-[#ba1a1a] text-[#ba1a1a] bg-white text-xs font-bold uppercase inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" /> Eliminar todas las sin usar
              </button>
              <button
                type="button"
                disabled={busy || orphanLoading}
                onClick={() => void loadOrphans()}
                className="h-9 px-4 rounded-lg border border-[#E5E5E5] bg-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:border-black disabled:opacity-40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${orphanLoading || scan ? 'animate-spin' : ''}`} />
                {orphanLoading || scan ? 'Buscando…' : 'Buscar de nuevo'}
              </button>
            </>
          )}
        </div>

        {tab === 'sinuso' && (
          <p className="text-[11px] text-[#707070] flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
            Archivos que ningún producto usa (por ejemplo, versiones viejas). Pueden aparecer en pedidos antiguos: los de
            los pedidos cargados en el panel no se borran.
          </p>
        )}
        {scanError && <p className="text-xs text-red-700 bg-red-50 rounded-lg px-3 py-2">{scanError}</p>}
        {notice && (
          <p className="text-xs text-emerald-800 bg-emerald-50 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="font-bold cursor-pointer">
              ×
            </button>
          </p>
        )}

        {/* Lista */}
        {visible.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#707070]">
            {scan || orphanLoading
              ? 'Analizando imágenes…'
              : tab === 'pesadas'
                ? 'No hay imágenes pesadas. ¡Todo optimizado!'
                : 'No hay imágenes en esta vista.'}
          </p>
        ) : (
          <ul className="divide-y divide-[#F0F0F0]">
            {visible.map((e) => {
              const size = sizes[e.path];
              const st = status[e.path];
              const heavy = size !== undefined && isHeavy(e.kind, size);
              const preview = `${e.url}${e.url.includes('?') ? '&' : '?'}v=${bust[e.path] ?? 0}`;
              return (
                <li key={e.path} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={preview}
                      alt=""
                      loading="lazy"
                      className="w-14 h-14 rounded-lg object-cover bg-[#F5F5F5] border border-[#E5E5E5] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-black truncate">
                        {e.uses[0]?.productName ?? 'Sin producto'}
                        {e.uses.length > 1 && (
                          <span className="text-[#707070] font-normal"> · +{e.uses.length - 1} usos</span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#707070] truncate font-mono">
                        {e.uses.length ? e.uses.map((u) => u.slot).filter((v, i, a) => a.indexOf(v) === i).join(', ') + ' · ' : ''}
                        {e.path.replace('sneakers/', '')}
                      </div>
                      {st?.state === 'done' && (
                        <div className="text-[11px] text-emerald-700 font-semibold">
                          <Check className="w-3 h-3 inline -mt-0.5" /> {formatFileSize(st.before)} → {formatFileSize(st.after)} (-
                          {Math.round((1 - st.after / st.before) * 100)}%)
                        </div>
                      )}
                      {st?.state === 'skipped' && <div className="text-[11px] text-[#707070]">{st.message}</div>}
                      {st?.state === 'error' && <div className="text-[11px] text-red-700">{st.message}</div>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 sm:shrink-0">
                    <span
                      className={`px-2 py-1 rounded-full text-[11px] font-mono font-semibold tabular-nums ${
                        size === undefined
                          ? 'bg-[#F5F5F5] text-[#9a9a9a]'
                          : heavy
                            ? 'bg-red-100 text-red-800'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {size === undefined ? '…' : formatFileSize(size)}
                    </span>
                    <a
                      href={e.url}
                      target="_blank"
                      rel="noreferrer"
                      title="Ver imagen"
                      className="h-9 w-9 rounded-lg border border-[#E5E5E5] inline-flex items-center justify-center hover:border-black"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    {tab === 'sinuso' ? (
                      <button
                        type="button"
                        disabled={orderPaths.has(e.path)}
                        title={orderPaths.has(e.path) ? 'La usa un pedido' : 'Eliminar'}
                        onClick={() => setConfirmDelete(e.path)}
                        className="h-9 px-3 rounded-lg border border-[#ba1a1a] text-[#ba1a1a] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" /> Eliminar
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={st?.state === 'working' || Boolean(bulk)}
                        onClick={() => void optimizeOne(e)}
                        className="h-9 px-3 rounded-lg border border-black bg-white text-xs font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#00FF00] disabled:opacity-40"
                      >
                        {st?.state === 'working' ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <ImageDown className="w-4 h-4" />
                        )}
                        {st?.state === 'working' ? 'Optimizando' : 'Optimizar'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {rows.length > PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs">
            <button
              type="button"
              disabled={current <= 1}
              onClick={() => setPage(current - 1)}
              className="h-9 px-3 rounded-lg border border-[#E5E5E5] bg-white font-semibold cursor-pointer disabled:opacity-35"
            >
              ‹ Anterior
            </button>
            <span className="font-mono tabular-nums text-[#555]">
              Página {current} de {totalPages} · {rows.length} imágenes
            </span>
            <button
              type="button"
              disabled={current >= totalPages}
              onClick={() => setPage(current + 1)}
              className="h-9 px-3 rounded-lg border border-[#E5E5E5] bg-white font-semibold cursor-pointer disabled:opacity-35"
            >
              Siguiente ›
            </button>
          </div>
        )}
      </div>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDelete(null)}
        >
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4" onClick={(ev) => ev.stopPropagation()}>
            <h2 className="font-display text-lg font-bold uppercase">
              {confirmDelete === 'all' ? '¿Eliminar todas las imágenes sin usar?' : '¿Eliminar esta imagen?'}
            </h2>
            <p className="text-sm text-[#444]">
              {confirmDelete === 'all'
                ? `Se borrarán ${(orphans ?? []).filter((p) => !orderPaths.has(p)).length} archivos (${formatFileSize(orphanBytes)}) que ningún producto usa.`
                : 'Ningún producto usa este archivo.'}{' '}
              No se puede deshacer.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="h-11 rounded-lg border border-black bg-white text-xs font-bold uppercase cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmDelete;
                  setConfirmDelete(null);
                  void deleteOrphans(target === 'all' ? orphans ?? [] : [target]);
                }}
                className="h-11 rounded-lg bg-[#ba1a1a] text-white text-xs font-bold uppercase cursor-pointer"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
