import { AlertTriangle, Check, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Sneaker } from '../types/store';
import { formatCOP } from '../utils/formatters';
import { copyProductPhotosToStorage, countExternalImages } from '../utils/productImageMigration';
import {
  buildProductCsvTemplate,
  parseProductCsv,
  PRODUCT_CSV_COLUMNS,
  ProductCsvResult,
} from '../utils/productCsv';

interface ProductImportDialogProps {
  products: Sneaker[];
  onImport: (
    products: Sneaker[],
    onProgress?: (saved: number, total: number) => void
  ) => Promise<void>;
  onClose: () => void;
}

export function ProductImportDialog({ products, onImport, onClose }: ProductImportDialogProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [result, setResult] = useState<ProductCsvResult | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ saved: number; total: number } | null>(null);
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [copyPhotos, setCopyPhotos] = useState(true);
  const [photoProgress, setPhotoProgress] = useState<{ done: number; total: number } | null>(null);
  const [photoFailures, setPhotoFailures] = useState<{ url: string; error: string }[]>([]);

  const externalPhotos = useMemo(
    () => (result ? countExternalImages(result.valid) : 0),
    [result]
  );

  const summary = useMemo(() => {
    if (!result) return null;
    const invalid = result.rows.filter((r) => !r.product);
    const updates = result.rows.filter((r) => r.product && r.isUpdate).length;
    const withWarnings = result.rows.filter((r) => r.warnings.length > 0);
    return {
      total: result.rows.length,
      valid: result.valid.length,
      updates,
      creates: result.valid.length - updates,
      invalid,
      withWarnings,
    };
  }, [result]);

  const downloadTemplate = () => {
    const blob = new Blob([buildProductCsvTemplate()], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plantilla-productos-worldtenniscali.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setReadError(null);
    setDone(null);
    setImportError(null);
    setProgress(null);
    setPhotoProgress(null);
    setPhotoFailures([]);
    if (/\.xlsx?$/i.test(file.name)) {
      setResult(null);
      setFileName(file.name);
      setReadError(
        'Ese es un archivo de Excel. En Excel usa Archivo → Guardar como → "CSV UTF-8 (delimitado por comas)" y sube ese .csv.'
      );
      return;
    }
    try {
      const text = await file.text();
      setFileName(file.name);
      setResult(parseProductCsv(text, products));
    } catch (err) {
      setResult(null);
      setReadError(`No se pudo leer el archivo: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const runImport = async () => {
    if (!result || result.valid.length === 0) return;
    setImporting(true);
    setImportError(null);
    setPhotoFailures([]);
    try {
      let toSave = result.valid;
      let photoNote = '';
      if (copyPhotos && externalPhotos > 0) {
        const copy = await copyProductPhotosToStorage(result.valid, (d, t) =>
          setPhotoProgress({ done: d, total: t })
        );
        toSave = copy.products;
        setPhotoFailures(copy.failed);
        photoNote = ` ${copy.copied} fotos copiadas a Firebase Storage${
          copy.failed.length ? `, ${copy.failed.length} quedaron enlazadas al sitio original` : ''
        }.`;
      }
      setProgress({ saved: 0, total: toSave.length });
      await onImport(toSave, (saved, total) => setProgress({ saved, total }));
      setDone(`${toSave.length} productos guardados en Firebase.${photoNote}`);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setImportError(
        raw.includes('permission') || raw.includes('insufficient')
          ? 'Firebase rechazó la escritura. Inicia sesión como administrador (Google o correo verificado).'
          : `Se detuvo la importación: ${raw}`
      );
    } finally {
      setImporting(false);
    }
  };

  const pct = progress && progress.total > 0 ? Math.round((progress.saved / progress.total) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Importar productos"
      onClick={() => !importing && onClose()}
    >
      <div
        className="w-full max-w-3xl bg-white border-[1.5px] border-black rounded-xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-black flex items-center justify-between shrink-0">
          <h2 className="font-display text-lg font-bold uppercase tracking-[-0.02em] inline-flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5" />
            Importar Productos (CSV / Excel)
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            aria-label="Cerrar importador"
            className="h-9 w-9 rounded border border-black flex items-center justify-center hover:bg-[#00FF00] cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto text-xs">
          {/* Paso 1 */}
          <section className="space-y-2">
            <h3 className="font-bold uppercase tracking-[0.06em]">1. Descarga la plantilla y llénala</h3>
            <p className="text-[#5E5E5E] leading-relaxed">
              Una fila por producto. Obligatorios: <b>sku</b>, <b>nombre</b> y <b>precio</b>. Si un SKU ya
              existe en el catálogo, esa fila lo <b>actualiza</b>. Fotos: hasta 3 enlaces por producto
              (<b>foto1</b> es la principal). Tallas: tallas EUR disponibles (36 a 44) separadas por coma, p. ej.{' '}
              <code className="font-mono">38,39,40,41.5</code> (vacío = todas disponibles).
            </p>
            <p className="text-[10px] font-mono text-[#707070] break-words">
              Columnas: {PRODUCT_CSV_COLUMNS.join(' · ')}
            </p>
            <button
              type="button"
              onClick={downloadTemplate}
              className="h-9 px-3 rounded-lg border border-black bg-white text-black font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F5F5F5]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar plantilla .csv</span>
            </button>
          </section>

          {/* Paso 2 */}
          <section className="space-y-2">
            <h3 className="font-bold uppercase tracking-[0.06em]">2. Sube el archivo</h3>
            <p className="text-[#5E5E5E]">
              Desde Excel: Archivo → Guardar como → <b>CSV UTF-8</b>. Puedes subir 500, 1.000 o más filas.
            </p>
            <label className="h-9 px-3 rounded-lg border border-black bg-[#00FF00] text-black font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer hover:bg-black hover:text-[#00FF00] transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>{fileName ? 'Cambiar archivo' : 'Elegir archivo .csv'}</span>
              <input
                type="file"
                accept=".csv,text/csv,.txt,.xlsx,.xls"
                className="sr-only"
                disabled={importing}
                onChange={(e) => {
                  void handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {fileName && <span className="ml-2 font-mono text-[11px]">{fileName}</span>}
            {readError && (
              <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded p-2.5 text-[#ba1a1a] font-medium">
                {readError}
              </div>
            )}
            {result && result.missingColumns.length > 0 && (
              <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded p-2.5 text-[#ba1a1a] font-medium">
                Faltan columnas obligatorias: {result.missingColumns.join(', ')}. Usa la plantilla.
              </div>
            )}
          </section>

          {/* Paso 3 */}
          {summary && result && result.missingColumns.length === 0 && (
            <section className="space-y-3">
              <h3 className="font-bold uppercase tracking-[0.06em]">3. Revisa e importa</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { label: 'Filas', value: summary.total },
                  { label: 'Nuevos', value: summary.creates },
                  { label: 'Actualizan', value: summary.updates },
                  { label: 'Con errores', value: summary.invalid.length },
                ].map((k) => (
                  <div key={k.label} className="border border-[#E5E5E5] rounded-lg p-3">
                    <div className="text-[10px] font-bold uppercase text-[#707070]">{k.label}</div>
                    <div className="font-display text-xl font-bold">{k.value}</div>
                  </div>
                ))}
              </div>

              {summary.invalid.length > 0 && (
                <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded p-3 space-y-1 max-h-40 overflow-y-auto">
                  <div className="font-bold text-[#ba1a1a] inline-flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Estas filas no se importarán:
                  </div>
                  {summary.invalid.slice(0, 50).map((r) => (
                    <div key={r.rowNumber} className="text-[#ba1a1a]">
                      Fila {r.rowNumber}: {r.errors.join(' · ')}
                    </div>
                  ))}
                  {summary.invalid.length > 50 && (
                    <div className="text-[#ba1a1a]">…y {summary.invalid.length - 50} filas más.</div>
                  )}
                </div>
              )}

              {summary.withWarnings.length > 0 && (
                <div className="bg-[#FFF4CC] border border-[#C9A400] rounded p-3 space-y-1 max-h-32 overflow-y-auto">
                  <div className="font-bold">Avisos (sí se importan):</div>
                  {summary.withWarnings.slice(0, 30).map((r) => (
                    <div key={r.rowNumber}>
                      Fila {r.rowNumber}: {r.warnings.join(' · ')}
                    </div>
                  ))}
                  {summary.withWarnings.length > 30 && (
                    <div>…y {summary.withWarnings.length - 30} filas más.</div>
                  )}
                </div>
              )}

              {result.valid.length > 0 && (
                <div className="border border-[#E5E5E5] rounded-lg overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-[#F5F5F5] text-[10px] uppercase">
                      <tr>
                        <th className="p-2">Fotos</th>
                        <th className="p-2">SKU</th>
                        <th className="p-2">Nombre</th>
                        <th className="p-2">Categoría</th>
                        <th className="p-2">Precio</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.valid.slice(0, 8).map((p) => (
                        <tr key={p.id} className="border-t border-[#E5E5E5]">
                          <td className="p-2 font-mono">{p.images?.length ?? 1}</td>
                          <td className="p-2 font-mono">{p.sku}</td>
                          <td className="p-2 font-semibold">{p.name}</td>
                          <td className="p-2">{p.category}</td>
                          <td className="p-2 font-mono">{formatCOP(p.priceCop)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {result.valid.length > 8 && (
                    <div className="p-2 text-[10px] text-[#707070] border-t border-[#E5E5E5]">
                      Vista previa de 8 de {result.valid.length} productos.
                    </div>
                  )}
                </div>
              )}

              {externalPhotos > 0 && (
                <label className="flex items-start gap-2.5 border border-black rounded-lg p-3 bg-[#F5F5F5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={copyPhotos}
                    disabled={importing || Boolean(done)}
                    onChange={(e) => setCopyPhotos(e.target.checked)}
                    className="h-4 w-4 mt-0.5 accent-black"
                  />
                  <span>
                    <b>Copiar las {externalPhotos} fotos a Firebase Storage</b>
                    <span className="block text-[#5E5E5E]">
                      Las descarga del sitio original (p. ej. tu WordPress), las comprime y las guarda en
                      tu Storage, así no dependen de ese sitio. Sin marcar, quedan enlazadas.
                    </span>
                  </span>
                </label>
              )}

              {photoProgress && (
                <div className="space-y-1">
                  <div className="flex justify-between font-mono font-bold">
                    <span>Copiando fotos a Firebase Storage…</span>
                    <span>
                      {photoProgress.done}/{photoProgress.total}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-white border border-black rounded overflow-hidden">
                    <div
                      className="h-full bg-[#00FF00] transition-all"
                      style={{
                        width: `${photoProgress.total ? Math.round((photoProgress.done / photoProgress.total) * 100) : 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {photoFailures.length > 0 && (
                <div className="bg-[#FFF4CC] border border-[#C9A400] rounded p-3 space-y-1 max-h-32 overflow-y-auto">
                  <div className="font-bold">
                    {photoFailures.length} fotos no se pudieron copiar (quedaron enlazadas):
                  </div>
                  {photoFailures.slice(0, 20).map((f) => (
                    <div key={f.url} className="break-all">
                      {f.url} — {f.error}
                    </div>
                  ))}
                </div>
              )}

              {progress && (
                <div className="space-y-1">
                  <div className="flex justify-between font-mono font-bold">
                    <span>Guardando en Firebase por lotes…</span>
                    <span>
                      {progress.saved}/{progress.total} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-white border border-black rounded overflow-hidden">
                    <div className="h-full bg-[#00FF00] transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )}

              {done && (
                <div className="bg-[#00FF00]/20 border border-[#026e00] rounded px-3 py-2 font-semibold text-[#026e00] inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" /> {done}
                </div>
              )}
              {importError && (
                <div className="bg-[#ba1a1a]/10 border border-[#ba1a1a] rounded p-2.5 text-[#ba1a1a] font-medium">
                  {importError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={importing}
                  className="h-10 px-4 rounded-lg border border-[#E5E5E5] font-semibold cursor-pointer disabled:opacity-40"
                >
                  {done ? 'Cerrar' : 'Cancelar'}
                </button>
                {!done && (
                  <button
                    type="button"
                    onClick={() => void runImport()}
                    disabled={importing || result.valid.length === 0}
                    className="h-10 px-4 rounded-lg border border-black bg-black text-[#00FF00] font-display text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {importing ? 'Importando…' : `Importar ${result.valid.length} productos`}
                    </span>
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
