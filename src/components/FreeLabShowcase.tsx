import { ReactNode } from 'react';
import { Lang } from '../types/lab';
import type { SandboxDiscipline } from './FreeSandbox';

interface FreeLabCard {
  id: SandboxDiscipline;
  title: { fr: string; ar: string };
  hint: { fr: string; ar: string };
  stageClass: string;
  drawing: ReactNode;
}

const CIRCUIT = (
  <svg viewBox="0 0 120 64" fill="none" aria-hidden="true" className="h-full w-full">
    <path d="M30 50V14h60v36H30Z" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="2.5" strokeLinejoin="round" />
    {/* Battery */}
    <rect x="48" y="44" width="24" height="12" rx="2.5" className="fill-white stroke-slate-700 dark:fill-slate-900 dark:stroke-slate-300" strokeWidth="2" />
    <path d="M54 50h5m-2.5-2.5v5M62.5 50h4" className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="1.6" strokeLinecap="round" />
    {/* Resistor */}
    <path d="M30 24h-5v16h10V24h-5Z" className="fill-white stroke-slate-700 dark:fill-slate-900 dark:stroke-slate-300" strokeWidth="2" />
    {/* Lit lamp */}
    <circle cx="60" cy="14" r="17" className="fill-amber-300/40" />
    <circle cx="60" cy="14" r="9" className="fill-amber-300 stroke-amber-600 dark:stroke-amber-300" strokeWidth="2" />
    <path d="m54.5 8.5 11 11m0-11-11 11" className="stroke-amber-700" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const LENS = (
  <svg viewBox="0 0 120 64" fill="none" aria-hidden="true" className="h-full w-full">
    <path d="M6 32h108" className="stroke-slate-400 dark:stroke-slate-500" strokeWidth="1.2" strokeDasharray="3 3" />
    {/* Rays meeting at F′, then the inverted image */}
    <path d="M18 14h40l42 32" className="stroke-rose-500" strokeWidth="2" strokeLinejoin="round" />
    <path d="M18 14l82 32" className="stroke-sky-500" strokeWidth="2" />
    <path d="M58 7c7 8 7 42 0 50-7-8-7-42 0-50Z" className="fill-sky-300/50 stroke-sky-700 dark:stroke-sky-300" strokeWidth="2" />
    <path d="M18 32V15m-4 4 4-5 4 5M100 32v13m-4-4 4 5 4-5" className="stroke-slate-800 dark:stroke-slate-100" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const BEAKER = (
  <svg viewBox="0 0 120 64" fill="none" aria-hidden="true" className="h-full w-full">
    <path d="M44 30h32v23a5 5 0 0 1-5 5H49a5 5 0 0 1-5-5V30Z" className="fill-emerald-400/70" />
    <path d="M44 30q8-4 16 0t16 0" className="stroke-emerald-600 dark:stroke-emerald-300" strokeWidth="2" />
    <path d="M40 12h40m-36 0v41a5 5 0 0 0 5 5h22a5 5 0 0 0 5-5V12M70 22h6M72 40h4" className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="2" strokeLinecap="round" />
    <circle cx="54" cy="46" r="2.5" className="fill-white/90" />
    <circle cx="62" cy="39" r="2" className="fill-white/90" />
    <circle cx="66" cy="50" r="3" className="fill-white/90" />
    {/* Falling drop */}
    <path d="M60 15c3 4 4 5.5 4 7.5a4 4 0 0 1-8 0c0-2 1-3.5 4-7.5Z" className="fill-violet-500" />
  </svg>
);

const CARDS: FreeLabCard[] = [
  {
    id: 'electricity',
    title: { fr: 'Électricité', ar: 'الكهرباء' },
    hint: { fr: 'Branchez lampes, résistances et condensateurs', ar: 'اربط المصابيح والموصلات والمكثفات' },
    stageClass: 'bg-amber-50 dark:bg-amber-500/10',
    drawing: CIRCUIT,
  },
  {
    id: 'optics',
    title: { fr: 'Optique', ar: 'البصريات' },
    hint: { fr: 'Déplacez la lentille et trouvez l’image nette', ar: 'حرّك العدسة وابحث عن الصورة الواضحة' },
    stageClass: 'bg-sky-50 dark:bg-sky-500/10',
    drawing: LENS,
  },
  {
    id: 'chemistry',
    title: { fr: 'Chimie', ar: 'الكيمياء' },
    hint: { fr: 'Mélangez les réactifs, observez pH et précipités', ar: 'امزج المتفاعلات ولاحظ pH والرواسب' },
    stageClass: 'bg-emerald-50 dark:bg-emerald-500/10',
    drawing: BEAKER,
  },
];

export interface FreeLabShowcaseProps {
  lang: Lang;
  onOpen: (discipline: SandboxDiscipline) => void;
  /** Semesters in which the current class studies each subject; those subjects come first. */
  programme?: Partial<Record<SandboxDiscipline, string>>;
  className?: string;
}

/** "Laboratoires libres" strip: one click opens the matching free bench. */
export function FreeLabShowcase({ lang, onOpen, programme, className = '' }: FreeLabShowcaseProps) {
  const isAr = lang === 'ar';
  const cards = programme
    ? [...CARDS].sort((a, b) => Number(Boolean(programme[b.id])) - Number(Boolean(programme[a.id])))
    : CARDS;

  return (
    <section aria-labelledby="free-labs-title" className={`w-full text-start ${className}`}>
      <h2 id="free-labs-title" className="text-base font-bold text-slate-900 dark:text-white">
        {isAr ? 'المختبرات الحرة' : 'Laboratoires libres'}
      </h2>
      <p className="text-xs text-slate-600 dark:text-slate-400">
        {isAr ? 'أنجز تجربتك الخاصة، بدون تعليمات.' : 'Montez votre propre expérience, sans consigne.'}
      </p>

      <div className="mt-2.5 grid grid-cols-3 gap-2 sm:gap-3">
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            data-free-lab={card.id}
            onClick={() => onOpen(card.id)}
            className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-start shadow-sm transition hover:border-sky-400 hover:shadow-md dark:border-slate-800 dark:bg-[#0d1426] dark:hover:border-sky-500/60"
          >
            <span className={`block h-16 w-full p-2 sm:h-20 ${card.stageClass}`}>{card.drawing}</span>
            <span className="block p-2.5 sm:p-3">
              <span className="block text-sm font-bold text-slate-900 group-hover:text-sky-700 dark:text-white dark:group-hover:text-sky-300">
                {card.title[lang]}
              </span>
              <span className="mt-0.5 hidden text-xs leading-snug text-slate-600 sm:block dark:text-slate-400">
                {card.hint[lang]}
              </span>
              {programme?.[card.id] && (
                <span className="mt-1 block text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {isAr ? 'في البرنامج' : 'Au programme'} <span dir="ltr">({programme[card.id]})</span>
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
