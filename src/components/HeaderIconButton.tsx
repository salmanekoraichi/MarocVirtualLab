import { ReactNode } from 'react';

export interface HeaderIconButtonProps {
  label: string;
  onClick: () => void;
  children: ReactNode;
  pressed?: boolean;
  className?: string;
}

/** Square icon-only button of the top bar; `label` feeds the tooltip and screen readers. */
export function HeaderIconButton({
  label,
  onClick,
  children,
  pressed,
  className = 'inline-flex',
}: HeaderIconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      className={`${className} h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition active:scale-95 ${
        pressed
          ? 'border-amber-400 bg-amber-100 dark:border-amber-500/60 dark:bg-amber-500/20'
          : 'border-slate-200 bg-slate-100/80 hover:border-sky-400 hover:bg-sky-50 dark:border-slate-700/80 dark:bg-slate-800/40 dark:hover:border-sky-500/60 dark:hover:bg-slate-800'
      }`}
    >
      {children}
    </button>
  );
}
