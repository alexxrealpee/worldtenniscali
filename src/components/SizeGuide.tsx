import { useState } from 'react';
import { X } from 'lucide-react';

/** Guía de tallas oficial de WORLDTENNISCALI (Colombia / US / EUR / CM). */
export interface SizeGuideRow {
  co: string;
  us: string;
  eur: string;
  cm: string;
}

export const SIZE_GUIDE_DAMA: SizeGuideRow[] = [
  { co: '35', us: '5 / 5.5', eur: '36', cm: '22.5' },
  { co: '36', us: '6', eur: '37', cm: '23.5' },
  { co: '37', us: '6.5 / 7', eur: '38', cm: '24' },
  { co: '38', us: '7.5 / 8', eur: '39', cm: '25' },
];

export const SIZE_GUIDE_CABALLERO: SizeGuideRow[] = [
  { co: '37', us: '7', eur: '40', cm: '25' },
  { co: '38', us: '8', eur: '41', cm: '26' },
  { co: '39 / 40', us: '8.5 / 9', eur: '42', cm: '26.5' },
  { co: '41', us: '9.5', eur: '43', cm: '27' },
  { co: '42', us: '10', eur: '44', cm: '28' },
];

export type SizeGuideTab = 'dama' | 'caballero';

export function defaultSizeGuideTab(gender?: string): SizeGuideTab {
  return gender === 'Mujer' ? 'dama' : 'caballero';
}

function SizeTable({ rows, dark }: { rows: SizeGuideRow[]; dark: boolean }) {
  return (
    <table
      className={`w-full text-center text-sm font-mono tabular-nums rounded-lg overflow-hidden ${
        dark ? 'bg-black text-white' : 'bg-white text-black border border-[#E5E5E5]'
      }`}
    >
      <thead>
        <tr className={`text-[11px] uppercase font-display font-bold tracking-[0.06em] ${dark ? 'text-[#00FF00]' : 'text-[#026e00]'}`}>
          <th className="py-2.5 px-2">CO</th>
          <th className="py-2.5 px-2">US</th>
          <th className="py-2.5 px-2">EUR</th>
          <th className="py-2.5 px-2">CM</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr
            key={r.co}
            className={
              dark
                ? i % 2 === 0 ? 'bg-white/[0.06]' : ''
                : i % 2 === 0 ? 'bg-[#F5F5F5]' : ''
            }
          >
            <td className="py-2.5 px-2 font-bold">{r.co}</td>
            <td className="py-2.5 px-2">{r.us}</td>
            <td className="py-2.5 px-2">{r.eur}</td>
            <td className="py-2.5 px-2">{r.cm}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Pestañas Dama / Caballero con la tabla de equivalencias. */
export function SizeGuideTables({ initialTab = 'caballero' }: { initialTab?: SizeGuideTab }) {
  const [tab, setTab] = useState<SizeGuideTab>(initialTab);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Tipo de talla">
        {(['dama', 'caballero'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`h-10 rounded-lg border-[1.5px] border-black font-display text-xs font-bold uppercase tracking-[0.06em] cursor-pointer transition-colors ${
              tab === t ? 'bg-black text-[#00FF00]' : 'bg-white text-black hover:bg-[#F5F5F5]'
            }`}
          >
            Tallas {t === 'dama' ? 'Dama' : 'Caballero'}
          </button>
        ))}
      </div>
      <SizeTable rows={tab === 'dama' ? SIZE_GUIDE_DAMA : SIZE_GUIDE_CABALLERO} dark={tab === 'caballero'} />
      <p className="text-[11px] text-[#707070] leading-relaxed">
        Mide tu pie desde el talón hasta el dedo más largo y busca ese valor en la columna CM. Si quedas entre
        dos tallas, elige la mayor.
      </p>
    </div>
  );
}

/** Ventana emergente con la guía de tallas. */
export function SizeGuideModal({
  open,
  onClose,
  initialTab,
}: {
  open: boolean;
  onClose: () => void;
  initialTab?: SizeGuideTab;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Guía de tallas"
      onClick={onClose}
    >
      <div
        className="bg-white border-[1.5px] border-black rounded-lg w-full max-w-md p-5 sm:p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-black mb-4">
          <h3 className="font-display text-lg font-bold uppercase tracking-[-0.02em]">Guía de tallas</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía de tallas"
            className="h-9 w-9 flex items-center justify-center rounded border-[1.5px] border-black hover:bg-[#00FF00] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <SizeGuideTables initialTab={initialTab} />
      </div>
    </div>
  );
}
