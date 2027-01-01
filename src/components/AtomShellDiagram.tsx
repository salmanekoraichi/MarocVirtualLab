import { useMemo } from 'react';
import { getElectronShells, PeriodicElement, SHELL_NAMES } from '../data/periodicTableData';
import { Lang } from '../types/lab';

export interface AtomShellDiagramProps {
  element: PeriodicElement;
  lang: Lang;
  /** Writes K, L, M… on the shells (needs a large enough drawing to stay readable). */
  showLabels?: boolean;
  className?: string;
}

const CENTER = 160;
const INNER_RADIUS = 60;
const OUTER_RADIUS = 146;

/** Bohr-style atom: nucleus (+Z), one ring per electron shell, outer shell highlighted. */
export function AtomShellDiagram({
  element,
  lang,
  showLabels = false,
  className = '',
}: AtomShellDiagramProps) {
  const isAr = lang === 'ar';
  const shells = useMemo(() => getElectronShells(element), [element]);
  const outerIndex = shells.length - 1;
  const step = shells.length > 1 ? Math.min(43, (OUTER_RADIUS - INNER_RADIUS) / outerIndex) : 0;
  const electronRadius = shells.length <= 3 ? 7 : shells.length === 4 ? 5.5 : 4;

  const summary = shells.map((count, i) => `${SHELL_NAMES[i]} ${count}`).join(', ');

  return (
    <svg
      viewBox="0 0 320 320"
      role="img"
      aria-label={
        isAr
          ? `نموذج ذرة ${element.name.ar}: ${summary}`
          : `Modèle de l’atome ${element.name.fr} : ${summary}`
      }
      className={`atom-diagram ${className}`}
    >
      {shells.map((count, i) => {
        const radius = INNER_RADIUS + i * step;
        const isOuter = i === outerIndex;
        return (
          <g key={SHELL_NAMES[i]}>
            <circle
              cx={CENTER}
              cy={CENTER}
              r={radius}
              fill="none"
              strokeWidth={isOuter ? 2.5 : 1.5}
              className={
                isOuter
                  ? 'stroke-amber-500 dark:stroke-amber-400'
                  : 'stroke-slate-300 dark:stroke-slate-600'
              }
            />
            <g
              className="atom-shell-spin"
              style={{
                animationDuration: `${40 + i * 12}s`,
                animationDirection: i % 2 ? 'reverse' : 'normal',
              }}
            >
              {Array.from({ length: count }, (_, k) => {
                const angle = (2 * Math.PI * k) / count - Math.PI / 2;
                return (
                  <circle
                    key={k}
                    data-electron={SHELL_NAMES[i]}
                    cx={CENTER + radius * Math.cos(angle)}
                    cy={CENTER + radius * Math.sin(angle)}
                    r={isOuter ? electronRadius + 1 : electronRadius}
                    className={
                      isOuter
                        ? 'fill-amber-500 dark:fill-amber-400'
                        : 'fill-sky-600 dark:fill-sky-400'
                    }
                  />
                );
              })}
            </g>
          </g>
        );
      })}

      <circle cx={CENTER} cy={CENTER} r={34} className="fill-rose-600 dark:fill-rose-500" />
      <text
        x={CENTER}
        y={CENTER + 3}
        textAnchor="middle"
        className="fill-white"
        style={{ fontSize: 24, fontWeight: 800 }}
      >
        {element.symbol}
      </text>
      <text
        x={CENTER}
        y={CENTER + 20}
        textAnchor="middle"
        className="fill-white"
        style={{ fontSize: 13, fontWeight: 700 }}
      >
        +{element.z}
      </text>

      {showLabels &&
        shells.map((_, i) => {
          // Diagonal placement keeps neighbouring letters apart on heavy atoms
          const offset = (INNER_RADIUS + i * step) * Math.SQRT1_2;
          const isOuter = i === outerIndex;
          return (
            <text
              key={SHELL_NAMES[i]}
              x={CENTER + offset}
              y={CENTER - offset + 4}
              textAnchor="middle"
              strokeWidth={5}
              strokeLinejoin="round"
              className={`stroke-white dark:stroke-slate-950 ${
                isOuter ? 'fill-amber-700 dark:fill-amber-300' : 'fill-slate-600 dark:fill-slate-300'
              }`}
              style={{ fontSize: shells.length > 4 ? 11 : 13, fontWeight: 800, paintOrder: 'stroke' }}
            >
              {SHELL_NAMES[i]}
            </text>
          );
        })}
    </svg>
  );
}

/** "K 2 · L 8 · M 1" chips with the outer shell highlighted, plus its electron count. */
export function ElectronShellSummary({ element, lang }: { element: PeriodicElement; lang: Lang }) {
  const isAr = lang === 'ar';
  const shells = getElectronShells(element);
  const outerIndex = shells.length - 1;
  const outerCount = shells[outerIndex];

  return (
    <div>
      <div className="flex flex-wrap gap-1" dir="ltr">
        {shells.map((count, i) => (
          <span
            key={SHELL_NAMES[i]}
            className={`rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-bold ${
              i === outerIndex
                ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-200'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {SHELL_NAMES[i]} {count}
          </span>
        ))}
      </div>
      <p className="mt-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
        {isAr
          ? `الطبقة الخارجية ${SHELL_NAMES[outerIndex]} — عدد الإلكترونات: ${outerCount}`
          : `Couche externe ${SHELL_NAMES[outerIndex]} : ${outerCount} électron${outerCount > 1 ? 's' : ''}`}
      </p>
    </div>
  );
}
