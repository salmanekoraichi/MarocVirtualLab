import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldAlert, X } from 'lucide-react';
import type { Lang } from '../types/lab';
import { Liquid, LiquidId, getLiquid } from '../data/liquidLab';

const number = (value: number, digits: number) =>
  value.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

function facts(liquid: Liquid, lang: Lang): [string, string, string][] {
  const isAr = lang === 'ar';
  const solid = liquid.unit === 'g';
  const d = liquid.density;
  const float =
    solid || d > 1.05
      ? isAr ? 'ينزل تحت الماء' : 'coule sous l’eau'
      : d < 0.97
        ? isAr ? 'أخف من الماء' : 'plus léger que l’eau'
        : isAr ? 'مثل الماء' : 'comme l’eau';
  const rows: [string, string, string][] = [
    [isAr ? 'الكتلة الحجمية' : 'Masse volumique', `${number(d, 2)} g/mL`, float],
  ];
  if (!solid) {
    const times = Math.round(liquid.viscosity);
    rows.push([
      isAr ? 'اللزوجة' : 'Viscosité',
      `${number(liquid.viscosity, liquid.viscosity % 1 ? 1 : 0)} mPa·s`,
      times <= 1
        ? isAr ? 'يسيل مثل الماء' : 'coule comme l’eau'
        : isAr ? `ألزج بـ ${times} مرة من الماء` : `${number(times, 0)} fois plus visqueux que l’eau`,
    ]);
  }
  return rows;
}

interface LiquidHintProps {
  id: LiquidId | 'mystery';
  lang: Lang;
  /** Button the pop-up belongs to */
  anchor: HTMLElement;
  onClose: () => void;
}

/** Small pop-up introducing one liquid, kept next to its button and inside the screen */
export function LiquidHint({ id, lang, anchor, onClose }: LiquidHintProps) {
  const isAr = lang === 'ar';
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const card = ref.current;
    if (!card) return;
    const from = anchor.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = card;
    const beside = isAr ? from.left - w - 8 : from.right + 8;
    const fits = beside >= 8 && beside + w <= window.innerWidth - 8;
    const left = fits ? beside : Math.min(window.innerWidth - w - 8, Math.max(8, from.left + from.width / 2 - w / 2));
    const wanted = fits ? from.top + from.height / 2 - h / 2 : from.top - h - 8 >= 8 ? from.top - h - 8 : from.bottom + 8;
    setPlace({ left, top: Math.min(window.innerHeight - h - 8, Math.max(8, wanted)) });
  }, [anchor, id, isAr]);

  useEffect(() => {
    const card = ref.current;
    card?.focus({ preventScroll: true });
    const outside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!card?.contains(target) && !anchor.contains(target)) onClose();
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      anchor.focus();
      onClose();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', keys, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', keys, true);
    };
  }, [anchor, onClose]);

  const liquid = id === 'mystery' ? null : getLiquid(id);
  const title = liquid ? liquid.name[lang] : isAr ? 'القارورة المجهولة' : 'Flacon mystère';

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={title}
      tabIndex={-1}
      dir={isAr ? 'rtl' : 'ltr'}
      data-liquid-hint={id}
      style={{ left: place?.left ?? 0, top: place?.top ?? 0, visibility: place ? 'visible' : 'hidden' }}
      className="fixed z-[70] w-72 max-w-[calc(100vw-1rem)] rounded-xl border border-slate-200 bg-white p-3.5 text-start shadow-xl outline-none dark:border-slate-700 dark:bg-[#111a2e]"
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className="mt-0.5 h-8 w-8 shrink-0 rounded-lg border border-slate-300 dark:border-slate-600"
          style={{ backgroundColor: liquid?.colorHex ?? '#cbd5e1' }}
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
          {liquid && (
            <p dir="ltr" className={`font-mono text-[11px] text-slate-500 dark:text-slate-400 ${isAr ? 'text-right' : ''}`}>
              {liquid.formula}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? 'إغلاق' : 'Fermer'}
          className="-me-1 -mt-1 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2 text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">
        {liquid
          ? liquid.hint[lang]
          : isAr
            ? 'سائل شفاف لا نعرفه. لاحظ سرعة انسيابه وقيمة pH وكتلته الحجمية، ثم اختبره بالكواشف.'
            : 'Un liquide incolore inconnu. Observez sa façon de couler, son pH et sa masse volumique, puis testez-le avec les réactifs.'}
      </p>

      {liquid && (
        <>
          <dl className="mt-2.5 space-y-1.5 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-700">
            {facts(liquid, lang).map(([name, value, meaning]) => (
              <div key={name} className="flex flex-wrap items-baseline justify-between gap-x-2">
                <dt className="text-slate-500 dark:text-slate-400">{name}</dt>
                <dd className="font-semibold text-slate-800 dark:text-slate-100">
                  <span dir="ltr">{value}</span>
                </dd>
                <dd className="w-full text-slate-600 dark:text-slate-300">{meaning}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2.5 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
            <ShieldAlert className="mt-px h-3.5 w-3.5 shrink-0" />
            {liquid.care[lang]}
          </p>
        </>
      )}
    </div>,
    document.body
  );
}
