import {
  HTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  RefObject,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Lang } from '../types/lab';

/** Below Tailwind's `md`: the inspector is a bottom sheet instead of a side panel. */
const SMALL_SCREEN = '(max-width: 767.98px)';

export function useMediaQuery(media: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(media);
      query.addEventListener('change', notify);
      return () => query.removeEventListener('change', notify);
    },
    () => window.matchMedia(media).matches,
    () => false
  );
}

export const useSmallScreen = () => useMediaQuery(SMALL_SCREEN);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

// ---- Phones: height of the bottom sheet, as a share of the lab area
const DEFAULT_RATIO = 0.45;
const MIN_RATIO = 0.25;
const MAX_RATIO = 0.85;
/** Released lower than this, the sheet closes and only its tabs stay visible */
const CLOSE_RATIO = 0.18;
const RATIO_STEP = 0.1;

/** Where the sheet settles when the finger is lifted. */
export function settleSheet(ratio: number, max = MAX_RATIO): { open: boolean; ratio: number } {
  return ratio < CLOSE_RATIO
    ? { open: false, ratio: DEFAULT_RATIO }
    : { open: true, ratio: clamp(ratio, MIN_RATIO, max) };
}

// ---- Wide screens: width of a side panel, in pixels
export interface SideLimits {
  min: number;
  max: number;
  /** Released narrower than this, the panel closes */
  close: number;
  /** Largest share of the space it sits in */
  share: number;
  /** Where the width is remembered */
  storageKey: string;
}

const INSPECTOR_LIMITS: SideLimits = {
  min: 280,
  max: 640,
  close: 200,
  share: 0.6,
  storageKey: 'maroc-virtuallab-panel-width',
};
const WIDTH_STEP = 40;

/** Where a side panel settles; `width` is null when it closes (the last width is kept). */
export function settlePanel(
  width: number,
  containerWidth: number,
  limits: SideLimits = INSPECTOR_LIMITS
): { open: boolean; width: number | null } {
  if (width < limits.close) return { open: false, width: null };
  const max = Math.max(limits.min, Math.min(limits.max, containerWidth * limits.share));
  return { open: true, width: clamp(width, limits.min, max) };
}

function loadWidth({ storageKey, min, max }: SideLimits): number | null {
  try {
    const saved = Number(localStorage.getItem(storageKey));
    return saved >= min && saved <= max ? saved : null;
  } catch {
    return null;
  }
}

function saveWidth(width: number, { storageKey }: SideLimits) {
  try {
    localStorage.setItem(storageKey, String(Math.round(width)));
  } catch {
    // storage may be unavailable: the width just won't be remembered
  }
}

/** Pointer handlers for a handle that can be dragged along one axis, or simply tapped. */
function useDragHandle(
  axis: 'x' | 'y',
  handlers: {
    onStart: () => void;
    onMove: (delta: number) => void;
    onEnd: (delta: number) => void;
    onTap: () => void;
    onCancel: () => void;
  }
) {
  const dragRef = useRef<{ start: number; moved: boolean } | null>(null);
  const position = (e: ReactPointerEvent) => (axis === 'x' ? e.clientX : e.clientY);

  return {
    onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { start: position(e), moved: false };
      handlers.onStart();
    },
    onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      const delta = position(e) - drag.start;
      if (!drag.moved && Math.abs(delta) < 5) return;
      drag.moved = true;
      handlers.onMove(delta);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      if (drag.moved) handlers.onEnd(position(e) - drag.start);
      else handlers.onTap();
    },
    onPointerCancel: () => {
      dragRef.current = null;
      handlers.onCancel();
    },
  };
}

export interface BottomSheet {
  raised: boolean;
  /** Height of the raised sheet; lowered, it shrinks to its handle and tabs */
  style: { height: string } | undefined;
  handleProps: HTMLAttributes<HTMLDivElement>;
}

/** Height of a bottom sheet, set by dragging, tapping or arrow keys on its handle. */
export function useBottomSheet({
  lang,
  panelRef,
  open,
  onOpenChange,
  max = MAX_RATIO,
}: {
  lang: Lang;
  /** The sheet; its height is a share of its parent's */
  panelRef: RefObject<HTMLElement>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  max?: number;
}): BottomSheet {
  const startRef = useRef(0);
  const [ratio, setRatio] = useState(Math.min(DEFAULT_RATIO, max));
  const [dragRatio, setDragRatio] = useState<number | null>(null);
  const shownRatio = dragRatio ?? (open ? ratio : null);

  const parentHeight = () => panelRef.current?.parentElement?.clientHeight || 1;
  const settle = (value: number) => {
    const next = settleSheet(value, max);
    setRatio(next.ratio);
    onOpenChange(next.open);
  };
  const ratioAfter = (delta: number) => clamp(startRef.current - delta / parentHeight(), 0, max);

  const drag = useDragHandle('y', {
    onStart: () => {
      startRef.current = (panelRef.current?.offsetHeight ?? 0) / parentHeight();
    },
    onMove: (delta) => setDragRatio(ratioAfter(delta)),
    onEnd: (delta) => {
      settle(ratioAfter(delta));
      setDragRatio(null);
    },
    onTap: () => onOpenChange(!open),
    onCancel: () => setDragRatio(null),
  });

  const handleKeys = (e: ReactKeyboardEvent) => {
    if (e.key === 'ArrowUp') {
      settle(open ? ratio + RATIO_STEP : DEFAULT_RATIO);
    } else if (e.key === 'ArrowDown') {
      if (ratio <= MIN_RATIO) onOpenChange(false);
      else if (open) settle(Math.max(MIN_RATIO, ratio - RATIO_STEP));
    } else if (e.key === 'Enter' || e.key === ' ') {
      onOpenChange(!open);
    } else {
      return;
    }
    e.preventDefault();
    e.stopPropagation(); // Space is also the lab's play / pause shortcut
  };

  return {
    raised: shownRatio !== null,
    style: shownRatio !== null ? { height: `${shownRatio * 100}%` } : undefined,
    handleProps: {
      role: 'separator',
      'aria-orientation': 'horizontal',
      'aria-label':
        lang === 'ar' ? 'اسحب لتغيير ارتفاع اللوحة' : 'Glisser pour régler la hauteur du panneau',
      'aria-valuemin': 0,
      'aria-valuemax': 100,
      'aria-valuenow': Math.round((shownRatio ?? 0) * 100),
      tabIndex: 0,
      ...drag,
      onKeyDown: handleKeys,
    },
  };
}

export function SheetHandle({ sheet, className = '' }: { sheet: BottomSheet; className?: string }) {
  return (
    <div
      {...sheet.handleProps}
      className={`group flex h-6 cursor-row-resize touch-none items-center justify-center ${className}`}
    >
      <span className="h-1.5 w-12 rounded-full bg-slate-300 transition-colors group-hover:bg-sky-500 group-active:bg-sky-500 dark:bg-slate-600" />
    </div>
  );
}

export interface SidePanel {
  shown: boolean;
  /** Chosen width; undefined leaves the default width classes in charge */
  style: { width: number; maxWidth: string } | undefined;
  /** Dragging the handle to the right widens the panel */
  widensRight: boolean;
  handleProps: HTMLAttributes<HTMLDivElement>;
}

/** Width of a side panel, set by dragging, tapping or arrow keys on the handle along its inner edge. */
export function useSidePanel({
  lang,
  panelRef,
  side,
  limits = INSPECTOR_LIMITS,
}: {
  lang: Lang;
  panelRef: RefObject<HTMLElement>;
  /** 'start' is the left in French and the right in Arabic */
  side: 'start' | 'end';
  limits?: SideLimits;
}): SidePanel {
  const startRef = useRef(0);
  const [open, setOpen] = useState(true);
  const [width, setWidth] = useState<number | null>(() => loadWidth(limits));
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const shown = dragWidth !== null ? dragWidth >= limits.close : open;
  const shownWidth = dragWidth ?? width;
  const widensRight = (side === 'start') !== (lang === 'ar');

  const place = (value: number) =>
    settlePanel(value, panelRef.current?.parentElement?.clientWidth ?? 0, limits);
  const settle = (value: number) => {
    const next = place(value);
    setOpen(next.open);
    if (next.width !== null) {
      setWidth(next.width);
      saveWidth(next.width, limits);
    }
  };
  const widthAfter = (delta: number) => startRef.current + (widensRight ? delta : -delta);

  const drag = useDragHandle('x', {
    onStart: () => {
      startRef.current = panelRef.current?.offsetWidth ?? 0;
    },
    onMove: (delta) => setDragWidth(place(widthAfter(delta)).width ?? 0),
    onEnd: (delta) => {
      settle(widthAfter(delta));
      setDragWidth(null);
    },
    onTap: () => setOpen((v) => !v),
    onCancel: () => setDragWidth(null),
  });

  const handleKeys = (e: ReactKeyboardEvent) => {
    const current = panelRef.current?.offsetWidth ?? limits.min;
    if (e.key === (widensRight ? 'ArrowRight' : 'ArrowLeft')) {
      if (open) settle(current + WIDTH_STEP);
      else setOpen(true);
    } else if (e.key === (widensRight ? 'ArrowLeft' : 'ArrowRight')) {
      if (current <= limits.min) setOpen(false);
      else if (open) settle(Math.max(limits.min, current - WIDTH_STEP));
    } else if (e.key === 'Enter' || e.key === ' ') {
      setOpen((v) => !v);
    } else {
      return;
    }
    e.preventDefault();
    e.stopPropagation(); // Space is also the lab's play / pause shortcut
  };

  return {
    shown,
    style: shown && shownWidth !== null ? { width: shownWidth, maxWidth: `${limits.share * 100}%` } : undefined,
    widensRight,
    handleProps: {
      role: 'separator',
      'aria-orientation': 'vertical',
      'aria-valuemin': 0,
      'aria-valuemax': limits.max,
      'aria-valuenow': shown ? Math.round(shownWidth ?? limits.min) : 0,
      tabIndex: 0,
      ...drag,
      onKeyDown: handleKeys,
    },
  };
}

/** Full-length handle; once the panel is closed, the whole strip left is the handle. */
export function SidePanelHandle({
  lang,
  panel,
  openLabel,
  className = 'flex',
}: {
  lang: Lang;
  panel: SidePanel;
  /** Written on the closed strip */
  openLabel: string;
  className?: string;
}) {
  const label = !panel.shown
    ? openLabel
    : lang === 'ar'
      ? 'اسحب لتغيير العرض، أو انقر لإغلاق اللوحة'
      : 'Glisser pour régler la largeur, cliquer pour fermer le panneau';
  const Chevron = panel.shown === panel.widensRight ? ChevronLeft : ChevronRight;
  return (
    <div
      {...panel.handleProps}
      aria-label={label}
      title={label}
      className={`group shrink-0 touch-none select-none flex-col items-center justify-center gap-2 bg-slate-100 text-slate-500 transition-colors hover:bg-sky-100 hover:text-sky-700 dark:bg-[#0d1426] dark:text-slate-400 dark:hover:bg-sky-500/20 dark:hover:text-sky-200 ${
        panel.shown ? 'w-4 cursor-col-resize' : 'w-full cursor-pointer'
      } ${className}`}
    >
      <Chevron className="h-4 w-4" />
      {!panel.shown && <span className="text-xs font-semibold [writing-mode:vertical-rl]">{label}</span>}
    </div>
  );
}

export interface InspectorSheetProps {
  lang: Lang;
  /** Phones only: whether the bottom sheet is raised */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tabs: ReactNode;
  children: ReactNode;
  /** Default side-panel width classes from `md` up */
  className?: string;
}

/**
 * Manipuler / Cours / Cahier panel. On wide screens, a side panel resized or closed with the
 * handle along its edge; on phones, a bottom sheet showing only its tabs until it is raised.
 */
export function InspectorSheet({
  lang,
  open,
  onOpenChange,
  tabs,
  children,
  className = '',
}: InspectorSheetProps) {
  const isAr = lang === 'ar';
  const small = useSmallScreen();
  const panelRef = useRef<HTMLElement>(null);

  const sheet = useBottomSheet({ lang, panelRef, open, onOpenChange });

  const side = useSidePanel({ lang, panelRef, side: 'end' });

  return (
    <aside
      ref={panelRef}
      style={small ? sheet.style : side.style}
      className={`flex w-full min-w-0 shrink-0 flex-col overflow-hidden rounded-t-2xl border-t border-slate-200 bg-slate-50 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.35)] md:flex-row md:rounded-none md:border-s md:border-t-0 md:shadow-none dark:border-slate-800/80 dark:bg-[#11182c] ${
        side.shown ? className : 'md:w-9'
      }`}
    >
      <SidePanelHandle
        lang={lang}
        panel={side}
        openLabel={isAr ? 'فتح اللوحة' : 'Ouvrir le panneau'}
        className="hidden md:flex"
      />

      <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${side.shown ? '' : 'md:hidden'}`}>
        <div className="shrink-0 border-b border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#0d1426]">
          {/* Phones: handle on top of the sheet */}
          <SheetHandle sheet={sheet} className="md:hidden" />
          {tabs}
        </div>

        <div
          className={`min-h-0 flex-1 space-y-3.5 overflow-y-auto overflow-x-hidden overscroll-contain p-4 ${
            sheet.raised ? '' : 'hidden md:block'
          }`}
        >
          {children}
        </div>
      </div>
    </aside>
  );
}
