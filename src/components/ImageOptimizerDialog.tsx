import { AlertTriangle, Check, ImageDown, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatFileSize, isStorageUrl } from '../lib/firebase';
import { Order, Sneaker } from '../types/store';
import {
  deleteObsoleteImages,
  optimizeProductImages,
  OptimizeProgress,
  OptimizeResult,
  StorageCorsError,
} from '../utils/imageOptimizer';
import { getProductImages } from '../utils/productImages';

interface ImageOptimizerDialogProps {
  products: Sneaker[];
  orders: Order[];
  onSaveProducts: (
    products: Sneaker[],
    onProgress?: (saved: number, total: number) => void
  ) => Promise<void>;
  onClose: () => void;
}

type Phase = 'idle' | 'optimizing' | 'saving' | 'deleting' | 'done' | 'error';

const THRESHOLDS = [
  { label: 'Más de 60 KB (máximo ahorro)', bytes: 60 * 1024 },
  { label: 'Más de 100 KB (recomendado)', bytes: 100 * 1024 },
  { label: 'Más de 200 KB (solo las más pesadas)', bytes: 200 * 1024 },
];

export function ImageOptimizerDialog({ products, orders, onSaveProducts, onClose }: ImageOptimizerDialogProps) {
  const [threshold, setThreshold] = useState(THRESHOLDS[1].bytes);
  const [makeThumbnails, setMakeThumbnails] = useState(true);
  const [deleteOld, setDeleteOld] = useState(true);
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState<OptimizeProgress | null>(null);
  const [stepProgress, setStepProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [deletedInfo, setDeletedInfo] = useState<{ deleted: number; kept: number; failed: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [corsMissing, setCorsMissing] = useState(false);

  const stats = useMemo(() => {
    const urls = new Set<string>();
    let withoutThumb = 0;
    products.forEach((p) => {
      getProductImages(p).forEach((u) => isStorageUrl(u) && urls.add(u));
      if (!p.thumbnail && isStorageUrl(getProductImages(p)[0] ?? '')) withoutThumb++;
    });
    return { storagePhotos: urls.size, withoutThumb };
  }, [products]);

  const busy = phase === 'optimizing' || phase === 'saving' || phase === 'deleting';

  const run = async () => {
    setError(null);
    setCorsMissing(false);
    setResult(null);
    setDeletedInfo(null);
    setPhase('optimizing');
    try {
      const res = await optimizeProductImages(
        products,
        { recompressAboveBytes: threshold, makeThumbnails },
        setProgress
      );
      setResult(res);

      if (res.changed.length > 0) {
        setPhase('saving');
        setStepProgress({ done: 0, total: res.changed.length });
        await onSaveProducts(res.changed, (done, total) => setStepProgress({ done, total }));
      }

      if (deleteOld && res.obsoletePaths.length > 0) {
        setPhase('deleting');
        setStepProgress({ done: 0, total: res.obsoletePaths.length });
        setDeletedInfo(
          await deleteObsoleteImages(res.obsoletePaths, orders, (done, total) =>
            setStepProgress({ done, total })
          )
        );
      }
      setPhase('done');
    } catch (err) {
      if (err instanceof StorageCorsError) setCorsMissing(true);
      setError(err instanceof Error ? err.message : String(err));
      setPhase('error');
    }
  };

  const saved = result ? Math.max(0, result.beforeBytes - result.afterBytes) : 0;
  const pct = (d: number, t: number) => (t > 0 ? Math.round((d / t) * 100) : 100);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Optimizar imágenes"
      onClick={() => !busy && onClose()}
    >
      <div
        className="w-full max-w-xl bg-white border-[1.5px] border-black rounded-xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-black flex items-center justify-between shrink-0">
          <h2 className="font-display text-lg font-bold uppercase tracking-[-0.02em] inline-flex items-center gap-2">
            <ImageDown className="w-5 h-5" />
            Optimizar Imágenes
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Cerrar"
            className="h-9 w-9 rounded border border-black flex items-center justify-center hover:bg-[#00FF00] cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto text-xs">
          <p className="text-[#5E5E5E] leading-relaxed">
            Recomprime en WebP las fotos de Firebase Storage que pesan de más (máx. 1200 px) y crea una
            miniatura de 480 px para las tarjetas del catálogo. Así la tienda carga más rápido, gasta
            menos datos y ocupas menos espacio en la nube.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <div className="border border-[#E5E5E5] rounded-lg p-3">
              <div className="text-[10px] font-bold uppercase text-[#707070]">Fotos en Storage</div>
              <div className="font-display text-xl font-bold">{stats.storagePhotos}</div>
            </div>
            <div className="border border-[#E5E5E5] rounded-lg p-3">
              <div className="text-[10px] font-bold uppercase text-[#707070]">Productos sin miniatura</div>
              <div className="font-display text-xl font-bold">{stats.withoutThumb}</div>
            </div>
          </div>

          <fieldset className="space-y-2" disabled={busy || phase === 'done'}>
            <label className="block font-bold uppercase tracking-[0.06em]">Recomprimir fotos que pesen</label>
            <select
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="h-9 px-2 rounded border border-black bg-white w-full"
            >
              {THRESHOLDS.map((t) => (
                <option key={t.bytes} value={t.bytes}>
                  {t.label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={makeThumbnails} onChange={(e) => setMakeThumbnails(e.target.checked)} className="h-4 w-4 accent-black" />
              Crear miniaturas para el catálogo
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={deleteOld} onChange={(e) => setDeleteOld(e.target.checked)} className="h-4 w-4 accent-black" />
              Borrar las fotos viejas de Storage después de guardar (libera espacio)
            </label>
            <p className="text-[10px] text-[#707070]">
              Las fotos viejas solo se borran cuando los productos ya quedaron guardados, y nunca las que
              aparecen en pedidos.
            </p>
          </fieldset>

          {progress && (
            <div className="space-y-1">
              <div className="flex justify-between font-mono font-bold">
                <span>Optimizando fotos…</span>
                <span>
                  {progress.done}/{progress.total}
                </span>
              </div>
              <div className="h-2 w-full bg-white border border-black rounded overflow-hidden">
                <div className="h-full bg-[#00FF00] transition-all" style={{ width: `${pct(progress.done, progress.total)}%` }} />
              </div>
              <div className="font-mono text-[#5E5E5E]">
                {formatFileSize(progress.beforeBytes)} → {formatFileSize(progress.afterBytes)}
              </div>
            </div>
          )}

          {stepProgress && (phase === 'saving' || phase === 'deleting') && (
            <div className="space-y-1">
              <div className="flex justify-between font-mono font-bold">
                <span>{phase === 'saving' ? 'Guardando productos…' : 'Borrando fotos viejas…'}</span>
                <span>
                  {stepProgress.done}/{stepProgress.total}
                </span>
              </div>
              <div className="h-2 w-full bg-white border border-black rounded overflow-hidden">
                <div className="h-full bg-[#00FF00] transition-all" style={{ width: `${pct(stepProgress.done, stepProgress.total)}%` }} />
              </div>
            </div>
          )}

          {phase === 'done' && result && (
            <div className="bg-[#00FF00]/20 border border-[#026e00] rounded p-3 space-y-1 text-[#026e00] font-semibold">
              <div className="inline-flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" /> Listo
              </div>
              <div>
                {result.recompressed} fotos recomprimidas · {result.thumbnails} miniaturas creadas ·{' '}
                {result.changed.length} productos actualizados
              </div>
              <div>
                Peso revisado: {formatFileSize(result.beforeBytes)} → {formatFileSize(result.afterBytes)} (ahorro{' '}
                {formatFileSize(saved)})
              </div>
              {deletedInfo && (
                <div>
                  {deletedInfo.deleted} fotos viejas borradas
                  {deletedInfo.kept ? ` · ${deletedInfo.kept} se conservan por estar en pedidos` : ''}
                  {deletedInfo.failed ? ` · ${deletedInfo.failed} no se pudieron borrar` : ''}
                </div>
              )}
            </div>
          )}

          {result && result.failures.length > 0 && (
            <div className="bg-[#FFF4CC] border border-[#C9A400] rounded p-3 space-y-1 max-h-28 overflow-y-auto">
              <div className="font-bold">{result.failures.length} fotos no se pudieron procesar (quedan igual):</div>
              {result.failures.slice(0, 15).map((f) => (
                <div key={f.url} className="break-all">
                  {f.error}
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded p-3 text-[#ba1a1a] font-medium space-y-1">
              <div className="inline-flex items-center gap-1.5 font-bold">
                <AlertTriangle className="w-3.5 h-3.5" /> {error}
              </div>
              {corsMissing && (
                <div>
                  Hay que permitir descargas desde el navegador en el bucket de Storage (configuración CORS),
                  una sola vez. No se cambió ningún producto.
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-10 px-4 rounded-lg border border-[#E5E5E5] font-semibold cursor-pointer disabled:opacity-40"
            >
              {phase === 'done' ? 'Cerrar' : 'Cancelar'}
            </button>
            {phase !== 'done' && (
              <button
                type="button"
                onClick={() => void run()}
                disabled={busy || stats.storagePhotos === 0}
                className="h-10 px-4 rounded-lg border border-black bg-black text-[#00FF00] font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <ImageDown className="w-3.5 h-3.5" />
                <span>{busy ? 'Trabajando…' : 'Optimizar ahora'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
