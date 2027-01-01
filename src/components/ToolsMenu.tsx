import { KeyboardEvent as ReactKeyboardEvent, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Atom,
  BookOpen,
  ClipboardList,
  FlaskConical,
  Layers,
  LucideIcon,
  Share2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Lang } from '../types/lab';

export interface ToolsMenuProps {
  lang: Lang;
  completedCount: number;
  totalCount: number;
  soundOn: boolean;
  onClose: () => void;
  coursesLabel: string;
  /** Set when the user is away from the course list; phones have no back button in the bar */
  onBackToCourses?: () => void;
  onOpenFreeLab: () => void;
  onOpenPeriodic: () => void;
  onOpenFlashcards: () => void;
  onOpenFormulaire: () => void;
  onOpenAnnales: () => void;
  onOpenProgress: () => void;
  onToggleSound: () => void;
  onShare: () => void;
}

interface ToolEntry {
  id: string;
  icon: LucideIcon;
  iconClass: string;
  label: string;
  hint: string;
  onSelect: () => void;
}

/** Side drawer (left in FR, right in AR) grouping the revision tools of the top bar. */
export function ToolsMenu({
  lang,
  completedCount,
  totalCount,
  soundOn,
  onClose,
  coursesLabel,
  onBackToCourses,
  onOpenFreeLab,
  onOpenPeriodic,
  onOpenFlashcards,
  onOpenFormulaire,
  onOpenAnnales,
  onOpenProgress,
  onToggleSound,
  onShare,
}: ToolsMenuProps) {
  const isAr = lang === 'ar';
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  const handleKeyDown = (e: ReactKeyboardEvent) => {
    // The lab listens for Space / R / C on window: keep those keys inside the menu
    e.stopPropagation();
    if (e.key === 'Escape') {
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !panelRef.current) return;
    const buttons = [...panelRef.current.querySelectorAll<HTMLButtonElement>('button')].filter(
      (b) => b.offsetParent !== null
    );
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const tools: ToolEntry[] = [
    {
      id: 'freelab',
      icon: FlaskConical,
      iconClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200',
      label: isAr ? 'المختبرات الحرة' : 'Laboratoires libres',
      hint: isAr ? 'الكهرباء، البصريات، الكيمياء' : 'Électricité, optique, chimie',
      onSelect: onOpenFreeLab,
    },
    {
      id: 'periodic',
      icon: Atom,
      iconClass: 'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-200',
      label: isAr ? 'الجدول الدوري ومحوّل الوحدات' : 'Tableau périodique & unités SI',
      hint: isAr ? 'الذرات، الكتلة المولية، التحويلات' : 'Atomes, masse molaire, conversions',
      onSelect: onOpenPeriodic,
    },
    {
      id: 'flashcards',
      icon: Layers,
      iconClass: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200',
      label: isAr ? 'بطاقات المراجعة' : 'Flashcards',
      hint: isAr ? '60 بطاقة للمراجعة' : '60 cartes de révision',
      onSelect: onOpenFlashcards,
    },
    {
      id: 'formulaire',
      icon: ClipboardList,
      iconClass: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200',
      label: isAr ? 'القوانين والمعجم BIOF' : 'Formulaire & glossaire BIOF',
      hint: isAr ? 'القوانين والمصطلحات فرنسي ↔ عربي' : 'Formules et termes FR ↔ AR',
      onSelect: onOpenFormulaire,
    },
    {
      id: 'annales',
      icon: BookOpen,
      iconClass: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-200',
      label: isAr ? 'حوليات الامتحانات الرسمية' : 'Annales officielles',
      hint: isAr ? '38 امتحاناً: 3AC، TC، 1BAC، 2BAC' : '38 examens : 3AC, TC, 1BAC, 2BAC',
      onSelect: onOpenAnnales,
    },
    {
      id: 'progress',
      icon: Trophy,
      iconClass: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-200',
      label: isAr ? 'مساري والشهادة' : 'Mon parcours & attestation',
      hint: isAr
        ? `${completedCount} / ${totalCount} تجربة منجزة`
        : `${completedCount} / ${totalCount} TP réussis`,
      onSelect: onOpenProgress,
    },
  ];

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex bg-slate-950/50 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={panelRef}
        id="tools-menu"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'قائمة الأدوات' : 'Menu des outils'}
        className="flex h-full w-80 outline-none max-w-[86vw] flex-col border-e border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-[#0d1426] dark:text-slate-100"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <h2 className="text-sm font-bold">{isAr ? 'الأدوات' : 'Outils'}</h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق القائمة' : 'Fermer le menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-2">
          {onBackToCourses && (
            <button
              type="button"
              data-tool="courses"
              onClick={() => {
                onClose();
                onBackToCourses();
              }}
              className="flex w-full items-center gap-3 rounded-xl p-2.5 text-start transition hover:bg-slate-100 sm:hidden dark:hover:bg-slate-800/70"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <ArrowLeft className={`h-5 w-5 ${isAr ? 'rotate-180' : ''}`} />
              </span>
              <span className="text-sm font-semibold">{coursesLabel}</span>
            </button>
          )}
          {tools.map(({ id, icon: Icon, iconClass, label, hint, onSelect }) => (
            <button
              key={id}
              type="button"
              data-tool={id}
              onClick={() => {
                onClose();
                onSelect();
              }}
              className="flex w-full items-center gap-3 rounded-xl p-2.5 text-start transition hover:bg-slate-100 dark:hover:bg-slate-800/70"
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="block text-xs text-slate-500 dark:text-slate-400">{hint}</span>
              </span>
            </button>
          ))}
        </nav>

        {/* Phones only: larger screens have these as icons in the top bar */}
        <div className="space-y-1 border-t border-slate-200 p-2 sm:hidden dark:border-slate-800">
          <button
            type="button"
            data-tool="sound"
            onClick={onToggleSound}
            aria-pressed={soundOn}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-start text-sm font-medium transition hover:bg-slate-100 dark:hover:bg-slate-800/70"
          >
            {soundOn ? (
              <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400" />
            )}
            <span className="flex-1">{isAr ? 'الأصوات' : 'Sons'}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {soundOn ? (isAr ? 'مفعّلة' : 'Activés') : isAr ? 'مكتومة' : 'Coupés'}
            </span>
          </button>
          <button
            type="button"
            data-tool="share"
            onClick={() => {
              onClose();
              onShare();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-start text-sm font-medium transition hover:bg-slate-100 dark:hover:bg-slate-800/70"
          >
            <Share2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {isAr ? 'مشاركة المختبر' : 'Partager le laboratoire'}
          </button>
        </div>
      </aside>
    </div>
  );
}
