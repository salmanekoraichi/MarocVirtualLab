import { Suspense, lazy, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Check,
  Droplets,
  Flame,
  FlaskConical,
  Info,
  Layers,
  Lightbulb,
  Lock,
  Plus,
  RotateCw,
  SearchCheck,
  Share2,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Lang } from '../types/lab';
import {
  ACCIDENTS,
  BenchMode,
  Challenge,
  DISCOVERIES,
  DROP_OBJECTS,
  LIQUIDS,
  LiquidId,
  MAX_CHALLENGE_MISSIONS,
  MISSIONS,
  MYSTERY_LIQUIDS,
  MissionId,
  Parts,
  Phase,
  TOWER_LIQUIDS,
  benchReducer,
  benchVolume,
  challengeQuery,
  completedMissions,
  createBench,
  currentDiscoveries,
  getLiquid,
  getMission,
  getObject,
  layerLook,
  isBoiling,
  loadNotebook,
  parseChallenge,
  phaseDensity,
  phaseIor,
  phaseViscosity,
  phaseVolume,
  pourRate,
  restingPlace,
  saveNotebook,
  solveBench,
  towerSlabs,
} from '../data/liquidLab';
import { generateQrSvg } from '../utils/qrCodeSvg';
import { playClick, playError, playSuccess, playVictory } from '../utils/soundFx';
import type { SceneView } from './LiquidScene3D';
import {
  SheetHandle,
  SideLimits,
  SidePanelHandle,
  useBottomSheet,
  useMediaQuery,
  useSidePanel,
} from './InspectorSheet';
import { LiquidHint } from './LiquidHint';

const LiquidScene3D = lazy(() => import('./LiquidScene3D'));

type BottleId = LiquidId | 'mystery';
/** 'shelf' is a tab only in the sliding sheet; laptops show the shelf in its own column */
type PanelTab = 'shelf' | 'watch' | 'missions' | 'notebook';

/** Below Tailwind's `lg` */
const SHEET_SCREEN = '(max-width: 1023.98px)';

/** Above it, both sides can be narrowed or closed; the 3D always keeps about a third */
const SIDE_LIMITS = { min: 210, max: 460, close: 130, share: 0.34 };
const SHELF_LIMITS: SideLimits = { ...SIDE_LIMITS, storageKey: 'maroc-virtuallab-bench-shelf-width' };
const PANEL_LIMITS: SideLimits = { ...SIDE_LIMITS, storageKey: 'maroc-virtuallab-bench-panel-width' };

const MODES: { id: BenchMode; icon: typeof Layers; fr: string; ar: string }[] = [
  { id: 'mix', icon: FlaskConical, fr: 'Mélanger', ar: 'مزج' },
  { id: 'tower', icon: Layers, fr: 'Tour de densité', ar: 'برج الكثافة' },
  { id: 'mystery', icon: SearchCheck, fr: 'Liquide mystère', ar: 'السائل المجهول' },
];
const FIRST_BOTTLE: Record<BenchMode, BottleId> = { mix: 'h2o', tower: 'honey', mystery: 'mystery' };

const EXAMPLES: { label: string; mix: Parts }[] = [
  { label: 'Cu(OH)₂', mix: { cuso4: 20, naoh: 20 } },
  { label: 'Fe(OH)₃', mix: { fecl3: 20, naoh: 20 } },
  { label: 'AgCl', mix: { agno3: 15, nacl: 15 } },
  { label: 'CO₂', mix: { caco3: 5, hcl: 30 } },
  { label: 'HCl + NaOH + BBT', mix: { hcl: 20, naoh: 20, bbt: 2 } },
];

const pickMystery = (except?: LiquidId | null): LiquidId => {
  const choices = MYSTERY_LIQUIDS.filter((id) => id !== except);
  return choices[Math.floor(Math.random() * choices.length)];
};

/** Same layer, same mesh: lets the 3D scene grow or shrink it instead of swapping it */
function layerKey(phase: Phase): string {
  const ids = Object.keys(phase.parts) as LiquidId[];
  if (ids.length === 1 && ['oil', 'ethanol', 'glycerol', 'honey'].includes(ids[0])) return ids[0];
  return 'water';
}

const bottleLabel = (id: BottleId, lang: Lang) => {
  if (id === 'mystery') return '?';
  const liquid = getLiquid(id);
  return ['oil', 'honey', 'glycerol', 'ethanol', 'h2o'].includes(id)
    ? liquid.name[lang].replace(/\s*\(.*\)/, '')
    : liquid.formula.replace(/\s*\(.*\)/, '');
};

const fixed = (value: number, digits: number) =>
  value.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

const card = 'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/80';
const toolButton =
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45';
/** On phones the bench controls share one row, each label under its icon */
const benchButton = `${toolButton} max-sm:min-w-0 max-sm:flex-1 max-sm:flex-col max-sm:gap-0.5 max-sm:whitespace-nowrap max-sm:px-1 max-sm:py-1.5 max-sm:text-[11px]`;
const plainButton =
  'border-slate-200 bg-white text-slate-700 hover:border-sky-400 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300';

function Stars({ count }: { count: number }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${count} / 3`}>
      {[1, 2, 3].map((n) => (
        <Star
          key={n}
          className={`h-3.5 w-3.5 ${n <= count ? 'fill-amber-400 text-amber-500' : 'text-slate-300 dark:text-slate-600'}`}
        />
      ))}
    </span>
  );
}

export interface ChemistryBenchProps {
  lang: Lang;
  isTeacher?: boolean;
}

/** Free chemistry lab: pour by hand, build a density tower, unmask a mystery liquid, complete missions */
export function ChemistryBench({ lang, isTeacher = false }: ChemistryBenchProps) {
  const isAr = lang === 'ar';
  const [challenge, setChallenge] = useState<Challenge | null>(() =>
    typeof window === 'undefined' ? null : parseChallenge(window.location.search)
  );
  const [bench, dispatch] = useReducer(benchReducer, challenge, (c) => {
    const mode = c ? getMission(c.missions[0]).mode : 'mix';
    return createBench(mode, mode === 'mystery' ? c?.mysteryId ?? pickMystery() : null);
  });
  const [selected, setSelected] = useState<BottleId>(FIRST_BOTTLE[bench.mode]);
  const [pouring, setPouring] = useState(false);
  const [asked, setAsked] = useState(0);
  const [hint, setHint] = useState<{ id: BottleId; anchor: HTMLElement } | null>(null);
  const [tab, setTab] = useState<PanelTab>(challenge ? 'missions' : 'shelf');
  const hasSheet = useMediaQuery(SHEET_SCREEN);
  const [sheetOpen, setSheetOpen] = useState(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
  const shelfSide = useSidePanel({ lang, panelRef: shelfRef, side: 'start', limits: SHELF_LIMITS });
  const panelSide = useSidePanel({ lang, panelRef, side: 'end', limits: PANEL_LIMITS });
  const shownTab = !hasSheet && tab === 'shelf' ? 'watch' : tab;
  const [notebook, setNotebook] = useState(loadNotebook);
  const [openedHints, setOpenedHints] = useState<MissionId[]>([]);
  /** Done since the page was opened: a class challenge starts from zero */
  const [doneNow, setDoneNow] = useState<MissionId[]>([]);
  const [toast, setToast] = useState<MissionId | null>(null);
  const [hasPoured, setHasPoured] = useState(false);
  const liveRef = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [explained, setExplained] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const realId = selected === 'mystery' ? bench.mysteryId ?? 'h2o' : selected;
  const liquid = getLiquid(realId);
  const isMystery = selected === 'mystery';
  // The mystery bottle must not give itself away by its dose or its colour
  const dose = bench.mode === 'tower' ? 20 : isMystery ? 10 : liquid.dose;
  const chem = useMemo(() => solveBench(bench), [bench]);
  const volume = benchVolume(bench);
  const boiling = isBoiling(bench);

  // The bench can sit hidden behind another tab of a lesson: start the 3D only once it is seen
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || seen) return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setSeen(true));
    observer.observe(stage);
    return () => observer.disconnect();
  }, [seen]);

  // Heat, cooling and fading bubbles
  const alive = bench.heating || bench.fizz > 0 || bench.tempC !== 20;
  useEffect(() => {
    if (!alive) return;
    const timer = window.setInterval(() => dispatch({ type: 'tick', seconds: 0.2 }), 200);
    return () => window.clearInterval(timer);
  }, [alive]);

  // Missions and discoveries are read off the bench itself
  useEffect(() => {
    const fresh = completedMissions(bench).filter((id) => !doneNow.includes(id));
    if (fresh.length > 0) {
      setDoneNow((prev) => [...prev, ...fresh]);
      setToast(fresh[fresh.length - 1]);
      playVictory();
    }
    setNotebook((prev) => {
      const found = currentDiscoveries(bench).filter((id) => !prev.found.includes(id));
      const stars = { ...prev.stars };
      for (const id of fresh) stars[id] = Math.max(stars[id] ?? 0, openedHints.includes(id) ? 2 : 3);
      if (found.length === 0 && fresh.length === 0) return prev;
      const next = { stars, found: [...prev.found, ...found] };
      saveNotebook(next);
      return next;
    });
  }, [bench, doneNow, openedHints]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    setExplained(false);
    if (!bench.accident) return;
    playError();
    setPouring(false);
    // Let the accident be seen before its explanation covers the table
    const timer = window.setTimeout(() => setExplained(true), liveRef.current ? 1600 : 0);
    return () => window.clearTimeout(timer);
  }, [bench.accident]);

  // The button may lose the pointer without hearing about it
  useEffect(() => {
    if (!pouring) return;
    const stop = () => setPouring(false);
    window.addEventListener('pointerup', stop);
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('blur', stop);
    };
  }, [pouring]);

  const { mysteryId } = bench;
  const pour = useCallback(
    (amount: number, source: string) => {
      const fromMystery = source === 'mystery';
      dispatch({ type: 'pour', id: fromMystery ? mysteryId ?? 'h2o' : (source as LiquidId), amount, fromMystery });
      setHasPoured(true);
    },
    [mysteryId]
  );
  const pourDose = () => {
    playClick();
    if (liveRef.current) setAsked((prev) => prev + dose);
    else pour(dose, selected);
  };

  const changeMode = (mode: BenchMode, mysteryId?: LiquidId) => {
    playClick();
    dispatch({
      type: 'mode',
      mode,
      mysteryId: mode === 'mystery' ? mysteryId ?? challenge?.mysteryId ?? pickMystery(bench.mysteryId) : undefined,
    });
    setSelected(FIRST_BOTTLE[mode]);
  };
  const resetNotebook = () => {
    const blank = { stars: {}, found: [] };
    saveNotebook(blank);
    setNotebook(blank);
    setDoneNow([]);
    setOpenedHints([]);
    setConfirmReset(false);
    changeMode(bench.mode); // a fresh bench, or its contents would be noted again at once
  };
  const closeHint = useCallback(() => setHint(null), []);

  const view: SceneView = useMemo(() => {
    const solid = (colour: string) => {
      const i = chem?.precipitateColors.indexOf(colour) ?? -1;
      return { colorHex: colour, mmol: i >= 0 ? chem?.precipitateMmol[i] ?? 0 : 0 };
    };
    return {
      vessel: bench.mode === 'tower' ? 'cylinder' : 'beaker',
      layers: bench.phases.map((phase) => ({
        key: layerKey(phase),
        ...layerLook(phase, bench.mode, chem),
        ior: phaseIor(phase),
        viscosity: phaseViscosity(phase),
        density: phaseDensity(phase),
        volumeMl: phaseVolume(phase),
      })),
      sediments: [
        { colorHex: '#f1f5f9', mmol: (chem ? chem.chalkLeftG : bench.chalkG) * 0.6 },
        solid('#2563eb'),
        solid('#b45309'),
        solid('#f8fafc'),
      ],
      fizz: bench.fizz,
      boiling,
      heating: bench.heating,
      tempC: bench.tempC,
      bottle: {
        id: `${bench.mode}-${selected}-${bench.mysteryId ?? ''}-${lang}`,
        source: selected,
        bench: `${bench.mode}-${bench.mysteryId ?? ''}`,
        label: bottleLabel(selected, lang),
        colorHex: isMystery ? '#f1f5f9' : (bench.mode === 'tower' && liquid.towerColorHex) || liquid.colorHex,
        tint: isMystery ? 0.05 : bench.mode === 'tower' && liquid.towerColorHex ? 0.7 : liquid.tint,
        viscosity: liquid.viscosity,
        rate: pourRate(realId),
        solid: liquid.unit === 'g',
      },
      pouring,
      asked,
      stirs: bench.stirs,
      objects: bench.objects,
      accident: bench.accident,
    };
  }, [asked, bench, boiling, chem, isMystery, lang, liquid, pouring, realId, selected]);

  const shelf: BottleId[] =
    bench.mode === 'tower'
      ? TOWER_LIQUIDS
      : bench.mode === 'mystery'
        ? ['mystery', ...LIQUIDS.map((l) => l.id)]
        : LIQUIDS.map((l) => l.id);
  const amountOf = (id: BottleId) => {
    if (id === 'mystery') return bench.mysteryMl;
    if (id === 'caco3') return bench.chalkG;
    const inside = bench.phases.reduce((sum, p) => sum + (p.parts[id] ?? 0), 0);
    return id === bench.mysteryId ? Math.max(0, inside - bench.mysteryMl) : inside;
  };
  const bottleName = (id: BottleId) =>
    id === 'mystery' ? (isAr ? 'القارورة المجهولة' : 'Flacon mystère') : getLiquid(id).name[lang];

  const readings: { name: string; value: string }[] = [
    { name: 'V', value: `${fixed(volume, 0)} mL` },
    ...(bench.mode === 'tower'
      ? []
      : [
          { name: 'pH', value: chem ? fixed(chem.pH, 1) : '—' },
          { name: 'T', value: `${fixed(bench.tempC, bench.tempC > 30 ? 0 : 1)} °C` },
          {
            name: 'ρ',
            value: volume > 0
              ? `${fixed(bench.phases.reduce((m, p) => m + phaseDensity(p) * phaseVolume(p), 0) / volume, 2)} g/mL`
              : '—',
          },
        ]),
  ];

  // An accident lowers the sheet: what happened and the button to fix it stay in view
  const sheet = useBottomSheet({
    lang,
    panelRef,
    open: sheetOpen && !bench.accident,
    onOpenChange: setSheetOpen,
    max: 0.72,
  });

  const accident = bench.accident ? ACCIDENTS[bench.accident] : null;
  const challengeDone = challenge ? challenge.missions.filter((id) => doneNow.includes(id)).length : 0;

  const shelfContent = (
    <>
      <ul className="grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2 md:grid-cols-3 lg:min-h-0 lg:flex-1 lg:auto-rows-min lg:grid-cols-1 lg:overflow-y-auto">
        {shelf.map((id) => {
          const l = id === 'mystery' ? null : getLiquid(id);
          const amount = amountOf(id);
          const active = selected === id;
          return (
            <li
              key={id}
              className={`flex items-stretch rounded-lg border transition ${
                active
                  ? 'border-sky-500 bg-sky-50 dark:border-sky-400 dark:bg-sky-500/15'
                  : 'border-slate-200 bg-slate-50 hover:border-sky-300 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-sky-500/60'
              }`}
            >
              <button
                type="button"
                data-bottle={id}
                aria-pressed={active}
                onClick={() => {
                  playClick();
                  setSelected(id);
                }}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-start lg:pe-0 lg:ps-2"
              >
                <span
                  aria-hidden="true"
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-300 text-[11px] font-bold text-slate-700 dark:border-slate-500"
                  style={{ backgroundColor: (bench.mode === 'tower' && l?.towerColorHex) || l?.colorHex || '#e2e8f0' }}
                >
                  {l ? '' : '?'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-xs font-semibold leading-snug text-slate-900 dark:text-slate-100">{bottleName(id)}</span>
                  {amount > 0.05 && (
                    <span dir="ltr" className="block text-[11px] font-medium text-emerald-700 rtl:text-right dark:text-emerald-300">
                      {fixed(amount, amount < 10 ? 1 : 0)} {l?.unit ?? 'mL'}
                    </span>
                  )}
                </span>
              </button>
              <button
                type="button"
                data-bottle-hint={id}
                aria-label={isAr ? `معلومات عن ${bottleName(id)}` : `En savoir plus : ${bottleName(id)}`}
                aria-expanded={hint?.id === id}
                onClick={(e) => {
                  const anchor = e.currentTarget;
                  setHint((prev) => (prev?.id === id ? null : { id, anchor }));
                }}
                className="flex w-10 shrink-0 items-center justify-center rounded-e-lg lg:w-8 text-slate-500 hover:bg-sky-100 hover:text-sky-700 dark:text-slate-400 dark:hover:bg-sky-500/20 dark:hover:text-sky-200"
              >
                <Info className="h-4 w-4" />
              </button>
            </li>
          );
        })}
      </ul>
      {bench.mode === 'mix' && (
        <div className="mt-2.5 border-t border-slate-200 pt-2.5 dark:border-slate-800">
          <p className="mb-1.5 text-xs text-slate-600 dark:text-slate-300">
            {isAr ? 'أمثلة جاهزة (لا تُحتسب في المهام)' : 'Exemples tout prêts (hors missions)'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLES.map((e) => (
              <button
                key={e.label}
                type="button"
                dir="ltr"
                onClick={() => {
                  playSuccess();
                  dispatch({ type: 'example', mix: e.mix });
                }}
                className={`min-h-8 rounded-md border px-2 font-mono text-[11px] font-semibold ${plainButton}`}
              >
                {e.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="flex min-h-[440px] flex-1 flex-col gap-2.5 lg:min-h-[500px]">
      {challenge && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-indigo-300 bg-indigo-50 px-3.5 py-2.5 text-sm dark:border-indigo-500/40 dark:bg-indigo-500/10">
          <strong className="text-indigo-900 dark:text-indigo-100">
            {challengeDone === challenge.missions.length
              ? isAr ? 'أحسنت! أنجزت التحدي' : 'Défi réussi, bravo !'
              : isAr ? 'تحدي الأستاذ' : 'Défi du professeur'}
          </strong>
          <span className="text-indigo-800 dark:text-indigo-200">
            {isAr
              ? `${challengeDone} من ${challenge.missions.length}`
              : `${challengeDone} sur ${challenge.missions.length}`}
          </span>
          <button
            type="button"
            onClick={() => {
              setChallenge(null);
              window.history.replaceState(null, '', window.location.pathname);
            }}
            className="ms-auto rounded-md px-2 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:text-indigo-200 dark:hover:bg-indigo-500/20"
          >
            {isAr ? 'الخروج من التحدي' : 'Quitter le défi'}
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:gap-2.5">
        {/* ---- Bench ---- */}
        <div className={`${card} flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden max-lg:rounded-b-none max-lg:border-b-0 lg:order-2`}>
          <div className="flex shrink-0 flex-wrap gap-1 border-b border-slate-200 p-1.5 dark:border-slate-800" role="tablist">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={bench.mode === m.id}
                data-bench-mode={m.id}
                onClick={() => bench.mode !== m.id && changeMode(m.id)}
                className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-bold transition ${
                  bench.mode === m.id
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <m.icon className="hidden h-3.5 w-3.5 sm:block" />
                {isAr ? m.ar : m.fr}
              </button>
            ))}
          </div>

          <div ref={stageRef} className="relative min-h-0 flex-1 overflow-hidden bg-[#0b1121] lg:min-h-[320px]">
            {seen && (
              <Suspense fallback={null}>
                <LiquidScene3D
                  view={view}
                  onPour={pour}
                  liveRef={liveRef}
                  ariaLabel={isAr ? 'طاولة المختبر ثلاثية الأبعاد' : 'Paillasse de chimie en 3D'}
                  failedText={
                    isAr
                      ? 'العرض ثلاثي الأبعاد غير متاح على هذا الجهاز. الأزرار والقياسات تعمل بشكل عادي.'
                      : 'La 3D n’est pas disponible sur cet appareil. Les boutons et les mesures fonctionnent normalement.'
                  }
                />
              </Suspense>
            )}

            <dl dir="ltr" className="pointer-events-none absolute left-2 top-2 flex gap-1 font-mono text-[11px] sm:flex-col sm:text-xs">
              {readings.map((r) => (
                <div key={r.name} className="flex gap-1.5 whitespace-nowrap rounded-md bg-slate-950/75 px-1.5 py-1 text-slate-100 sm:gap-2 sm:px-2">
                  <dt className="text-slate-400 sm:w-4">{r.name}</dt>
                  <dd className="font-bold" data-reading={r.name}>{r.value}</dd>
                </div>
              ))}
            </dl>

            {!hasPoured && !accident && (
              <p className="pointer-events-none absolute inset-x-2 bottom-2 mx-auto w-fit rounded-lg bg-slate-950/80 px-3 py-1.5 text-center text-xs font-medium text-slate-100">
                {isAr ? 'اسحب القارورة نحو الإناء لتسكب' : 'Glissez le flacon vers le récipient pour verser'}
              </p>
            )}

            {toast && !accident && (
              <div
                role="status"
                className="absolute inset-x-2 top-10 mx-auto flex w-fit max-w-[75%] sm:top-2 items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 shadow-xl dark:bg-slate-800"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    {isAr ? 'مهمة منجزة!' : 'Mission réussie !'}
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-200">{getMission(toast).title[lang]}</p>
                </div>
                <Stars count={notebook.stars[toast] ?? 3} />
              </div>
            )}

            {accident && explained && (
              <div role="alertdialog" aria-label={accident.title[lang]} className="absolute inset-x-3 bottom-3 mx-auto max-w-md rounded-xl bg-white p-3.5 shadow-2xl dark:bg-slate-800">
                <p className="text-sm font-bold text-rose-700 dark:text-rose-300">{accident.title[lang]}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-slate-700 dark:text-slate-200">{accident.why[lang]}</p>
                <button
                  type="button"
                  autoFocus
                  onClick={() => {
                    playSuccess();
                    dispatch({ type: 'dismissAccident' });
                  }}
                  className="mt-2.5 min-h-10 rounded-lg bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700"
                >
                  {accident.fix[lang]}
                </button>
              </div>
            )}
          </div>

          {/* Controls */}
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-slate-200 p-2 dark:border-slate-800">
            <button
              type="button"
              data-bench-action="pour"
              aria-label={isAr ? 'اضغط مطولاً للسكب' : 'Maintenir pour verser'}
              onPointerDown={(e) => {
                e.preventDefault();
                if (liveRef.current) setPouring(true);
                else pour(dose, selected);
              }}
              onKeyDown={(e) => {
                if (e.key !== ' ' && e.key !== 'Enter') return;
                e.preventDefault();
                e.stopPropagation(); // Space is also the lab's play / pause shortcut
                if (e.repeat) return;
                if (liveRef.current) setPouring(true);
                else pour(dose, selected);
              }}
              onKeyUp={() => setPouring(false)}
              onContextMenu={(e) => e.preventDefault()}
              disabled={Boolean(accident)}
              className={`${benchButton} touch-none select-none border-sky-600 bg-sky-600 text-white hover:bg-sky-700 ${pouring ? 'bg-sky-800' : ''}`}
            >
              <Droplets className="h-4 w-4" />
              <span className="sm:hidden">{isAr ? 'اضغط' : 'Maintenir'}</span>
              <span className="max-sm:hidden">{isAr ? 'اضغط مطولاً للسكب' : 'Maintenir pour verser'}</span>
            </button>
            <button type="button" data-bench-action="dose" onClick={pourDose} disabled={Boolean(accident)} className={`${benchButton} ${plainButton}`}>
              <Plus className="h-3.5 w-3.5" />
              <span dir="ltr">
                {dose} {liquid.unit}
              </span>
            </button>
            <button
              type="button"
              data-bench-action="stir"
              onClick={() => {
                playClick();
                dispatch({ type: 'stir' });
              }}
              disabled={volume === 0 || Boolean(accident)}
              className={`${benchButton} ${plainButton}`}
            >
              <RotateCw className="h-3.5 w-3.5" />
              {isAr ? 'تحريك' : 'Remuer'}
            </button>
            {bench.mode !== 'tower' && (
              <button
                type="button"
                data-bench-action="heat"
                aria-pressed={bench.heating}
                onClick={() => {
                  playClick();
                  dispatch({ type: 'heat', on: !bench.heating });
                }}
                disabled={Boolean(accident)}
                className={`${benchButton} ${
                  bench.heating
                    ? 'border-orange-500 bg-orange-100 text-orange-900 dark:bg-orange-500/20 dark:text-orange-100'
                    : plainButton
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                {bench.heating ? (isAr ? 'إطفاء' : 'Éteindre') : isAr ? 'تسخين' : 'Chauffer'}
              </button>
            )}
            <button
              type="button"
              data-bench-action="empty"
              onClick={() => {
                playClick();
                dispatch({ type: 'empty' });
              }}
              disabled={Boolean(accident)}
              className={`${benchButton} ${plainButton} ms-auto`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {isAr ? 'إفراغ' : 'Vider'}
            </button>

            {bench.mode === 'tower' && (
              <div className="flex w-full items-center gap-1.5 overflow-x-auto border-t [scrollbar-width:none] sm:flex-wrap border-slate-200 pt-2 dark:border-slate-800">
                <span className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {isAr ? 'أسقط :' : 'Lâcher :'}
                </span>
                {DROP_OBJECTS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    data-drop-object={o.id}
                    onClick={() => {
                      playClick();
                      dispatch({ type: 'drop', object: o.id });
                    }}
                    disabled={bench.objects.includes(o.id)}
                    className={`min-h-9 shrink-0 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition disabled:opacity-45 ${plainButton}`}
                  >
                    {o.name[lang]}
                  </button>
                ))}
                {bench.objects.length > 0 && (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'takeOut' })}
                    className="min-h-9 shrink-0 whitespace-nowrap rounded-lg px-2 text-xs font-semibold text-slate-600 underline-offset-2 hover:underline dark:text-slate-300"
                  >
                    {isAr ? 'إخراج الأجسام' : 'Tout retirer'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ---- Shelf ---- */}
        {!hasSheet && (
          <div
            ref={shelfRef}
            data-bench-shelf
            style={shelfSide.style}
            className={`${card} order-1 flex min-h-0 shrink-0 overflow-hidden ${shelfSide.shown ? 'w-1/4' : 'w-9'}`}
          >
            <div className={`flex min-w-0 flex-1 flex-col p-2.5 ${shelfSide.shown ? '' : 'hidden'}`}>
              <h2 className="mb-2 text-sm font-bold text-slate-800 dark:text-slate-100">{isAr ? 'الرف' : 'Étagère'}</h2>
              {shelfContent}
            </div>
            <SidePanelHandle lang={lang} panel={shelfSide} openLabel={isAr ? 'فتح رف القوارير' : 'Ouvrir les flacons'} />
          </div>
        )}

        {/* ---- Observations, missions, notebook ---- */}
        <div
          ref={panelRef}
          data-bench-panel
          style={hasSheet ? sheet.style : panelSide.style}
          className={`${card} flex shrink-0 flex-col overflow-hidden max-lg:rounded-t-2xl max-lg:shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.35)] lg:order-3 lg:min-h-0 lg:flex-row ${
            panelSide.shown ? 'lg:w-1/4' : 'lg:w-9'
          }`}
        >
          {hasSheet ? (
            <SheetHandle sheet={sheet} className="shrink-0" />
          ) : (
            <SidePanelHandle lang={lang} panel={panelSide} openLabel={isAr ? 'فتح اللوحة' : 'Ouvrir le panneau'} />
          )}
          <div className={`flex min-h-0 min-w-0 flex-1 flex-col ${hasSheet || panelSide.shown ? '' : 'hidden'}`}>
            <div
              className={`flex shrink-0 border-b border-slate-200 p-1.5 dark:border-slate-800 ${hasSheet ? 'pt-0' : ''}`}
              role="tablist"
            >
              {(
                [
                  ...(hasSheet ? [['shelf', isAr ? 'الرف' : 'Étagère']] : []),
                  ['watch', isAr ? 'ملاحظات' : 'Observer'],
                  ['missions', isAr ? 'المهام' : 'Missions'],
                  ['notebook', isAr ? 'الدفتر' : 'Carnet'],
                ] as [PanelTab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={shownTab === id}
                  data-bench-tab={id}
                  onClick={() => {
                    setTab(id);
                    setSheetOpen(true);
                  }}
                  className={`min-h-9 flex-1 rounded-lg px-1 text-xs font-bold transition ${
                    shownTab === id
                      ? 'bg-slate-100 text-slate-900 dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {label}
                  {id === 'watch' && hasSheet && shownTab !== 'watch' && (chem?.reactions.length ?? 0) > 0 && (
                    <span
                      role="img"
                      aria-label={isAr ? 'ملاحظة جديدة' : 'Réaction à observer'}
                      className="ms-1 inline-block h-2 w-2 rounded-full bg-emerald-500"
                    />
                  )}
                </button>
              ))}
            </div>

            <div
              className={`min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 ${hasSheet && !sheet.raised ? 'hidden' : ''}`}
            >
              {shownTab === 'shelf' && shelfContent}

              {shownTab === 'watch' && (
                <>
                  {bench.mode === 'mystery' && (
                    <section>
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {isAr ? 'ما هذا السائل؟' : 'Quel est ce liquide ?'}
                      </h3>
                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        {MYSTERY_LIQUIDS.map((id) => (
                          <button
                            key={id}
                            type="button"
                            data-guess={id}
                            disabled={bench.guess === 'right' || bench.mysteryMl === 0}
                            onClick={() => {
                              if (id !== bench.mysteryId) playError();
                              dispatch({ type: 'guess', id });
                            }}
                            className={`min-h-10 rounded-lg border px-2 py-1 text-xs font-semibold disabled:opacity-45 ${
                              bench.guess === 'right' && id === bench.mysteryId
                                ? 'border-emerald-500 bg-emerald-100 text-emerald-900 disabled:opacity-100 dark:bg-emerald-500/25 dark:text-emerald-100'
                                : plainButton
                            }`}
                          >
                            {bottleLabel(id, lang)}
                          </button>
                        ))}
                      </div>
                      <p role="status" className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                        {bench.guess === 'right'
                          ? isAr ? `صحيح! إنه ${bottleName(bench.mysteryId ?? 'h2o')}.` : `Exact ! C’est bien : ${bottleName(bench.mysteryId ?? 'h2o')}.`
                          : bench.guess === 'wrong'
                            ? isAr ? 'ليس هو. قم باختبار آخر ثم أجب من جديد.' : 'Ce n’est pas lui. Faites un test de plus, puis répondez à nouveau.'
                            : bench.mysteryMl === 0
                              ? isAr ? 'اسكب قليلاً من القارورة المجهولة أولاً.' : 'Versez d’abord un peu du flacon mystère.'
                              : isAr ? 'لاحظ pH و ρ، ثم أضف كاشفاً.' : 'Lisez pH et ρ, puis ajoutez un réactif.'}
                      </p>
                      {bench.guess === 'right' && (
                        <button
                          type="button"
                          onClick={() => changeMode('mystery', pickMystery(bench.mysteryId))}
                          className={`mt-2 ${toolButton} ${plainButton}`}
                        >
                          {isAr ? 'قارورة أخرى' : 'Un autre flacon'}
                        </button>
                      )}
                    </section>
                  )}

                  {bench.phases.length > 0 && (bench.mode === 'tower' || bench.phases.length > 1) && (
                    <section>
                      <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {isAr ? 'الطبقات، من الأعلى إلى الأسفل' : 'Couches, de haut en bas'}
                      </h3>
                      <ol className="mt-2 space-y-1">
                        {[...bench.phases].reverse().map((p) => (
                          <li key={Object.keys(p.parts).join('+')} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                            <span
                              aria-hidden="true"
                              className="h-4 w-4 shrink-0 rounded border border-slate-300 dark:border-slate-600"
                              style={{ backgroundColor: layerLook(p, bench.mode, chem).colorHex }}
                            />
                            <span className="min-w-0 flex-1">
                              {bench.mode === 'mystery'
                                ? isAr ? 'طبقة' : 'Couche'
                                : (Object.keys(p.parts) as LiquidId[]).map((id) => bottleLabel(id, lang)).join(' + ')}
                            </span>
                            <span dir="ltr" className="shrink-0 font-mono font-semibold">{fixed(phaseDensity(p), 2)} g/mL</span>
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}

                  {bench.objects.length > 0 && volume > 0 && (
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-200">
                      {bench.objects.map((id) => {
                        const o = getObject(id);
                        const place = restingPlace(towerSlabs(bench), o);
                        const where = {
                          bottom: isAr ? 'ينزل إلى القعر' : 'tombe au fond',
                          between: isAr ? 'يتوقف بين الطبقات' : 's’arrête entre deux couches',
                          surface: isAr ? 'يطفو على السطح' : 'flotte à la surface',
                        }[place];
                        return (
                          <li key={id} className="flex flex-wrap justify-between gap-x-2">
                            <span>
                              <strong>{o.name[lang]}</strong> : {where}
                            </span>
                            <span dir="ltr" className="font-mono">{fixed(o.density, 2)} g/mL</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {chem && bench.mode !== 'tower' && (
                    <section>
                      <div className="flex items-baseline justify-between text-sm">
                        <h3 className="font-bold text-slate-800 dark:text-slate-100">
                          pH <span dir="ltr" className="font-mono">{fixed(chem.pH, 2)}</span>
                        </h3>
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{chem.pHLabel[lang]}</span>
                      </div>
                      <div dir="ltr" className="relative mt-2 h-2.5 rounded-full bg-gradient-to-r from-rose-500 via-emerald-500 to-blue-600">
                        <span
                          className="absolute top-1/2 h-4 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-slate-900"
                          style={{ left: `${(chem.pH / 14) * 100}%` }}
                        />
                      </div>
                    </section>
                  )}

                  {bench.mode !== 'tower' &&
                    chem?.reactions.map((r) => (
                      <section key={r.id} data-reaction={r.id} className="rounded-lg bg-emerald-50 p-2.5 dark:bg-emerald-500/10">
                        <p dir="ltr" className="font-mono text-xs font-bold text-emerald-900 dark:text-emerald-100">{r.equation}</p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">{r.observation[lang].replace(/ ([!?:;])/g, '\u00a0$1')}</p>
                      </section>
                    ))}

                  {bench.phases.length === 0 && bench.mode !== 'mystery' && (
                    <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {bench.mode === 'tower'
                        ? isAr
                          ? 'اسكب السوائل واحداً تلو الآخر: الأكثف ينزل والأخف يصعد. أضفنا ملوّناً غذائياً لتمييز السوائل الشفافة.'
                          : 'Versez les liquides l’un après l’autre : le plus dense descend, le plus léger monte. Un colorant alimentaire aide à distinguer les liquides clairs.'
                        : isAr
                          ? 'اختر قارورة من الرف ثم اسكبها. الملاحظات والمعادلات ستظهر هنا.'
                          : 'Choisissez un flacon sur l’étagère, puis versez-le. Les observations et les équations s’affichent ici.'}
                    </p>
                  )}
                </>
              )}

              {shownTab === 'missions' && (
                <MissionList
                  lang={lang}
                  only={challenge?.missions ?? null}
                  stars={notebook.stars}
                  doneNow={doneNow}
                  openedHints={openedHints}
                  onOpenHint={(id) => setOpenedHints((prev) => [...prev, id])}
                  onTry={(id) => {
                    const { mode } = getMission(id);
                    if (mode !== bench.mode) changeMode(mode);
                    setTab('shelf'); // the bottles are what comes next
                  }}
                  isTeacher={isTeacher && !challenge}
                />
              )}

              {shownTab === 'notebook' && (
                <>
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {isAr
                      ? `${notebook.found.length} اكتشافاً من ${DISCOVERIES.length}`
                      : `${notebook.found.length} découverte${notebook.found.length > 1 ? 's' : ''} sur ${DISCOVERIES.length}`}
                  </p>
                  <ul className="space-y-1.5">
                    {DISCOVERIES.map((d) => {
                      const known = notebook.found.includes(d.id);
                      return (
                        <li
                          key={d.id}
                          data-discovery={d.id}
                          data-known={known}
                          className={`rounded-lg px-2.5 py-2 text-xs ${
                            known ? 'bg-amber-50 dark:bg-amber-500/10' : 'bg-slate-100 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400'
                          }`}
                        >
                          {known ? (
                            <>
                              <p className="font-bold text-slate-900 dark:text-slate-100">{d.title[lang]}</p>
                              <p className="mt-0.5 leading-relaxed text-slate-700 dark:text-slate-200">{d.note[lang]}</p>
                            </>
                          ) : (
                            <p className="flex items-center gap-1.5">
                              <Lock className="h-3 w-3" />
                              {isAr ? 'لم يُكتشف بعد' : 'Pas encore découvert'}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                  {(notebook.found.length > 0 || Object.keys(notebook.stars).length > 0) && (
                    <div className="border-t border-slate-200 pt-2 dark:border-slate-700">
                      {confirmReset ? (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
                          <span className="w-full">
                            {isAr ? 'محو كل الاكتشافات والنجوم؟' : 'Effacer toutes les découvertes et les étoiles ?'}
                          </span>
                          <button
                            type="button"
                            data-notebook-reset="confirm"
                            onClick={resetNotebook}
                            className={`${toolButton} border-rose-600 bg-rose-600 text-white hover:bg-rose-700`}
                          >
                            {isAr ? 'محو' : 'Effacer'}
                          </button>
                          <button type="button" onClick={() => setConfirmReset(false)} className={`${toolButton} ${plainButton}`}>
                            {isAr ? 'إلغاء' : 'Annuler'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-notebook-reset="ask"
                          onClick={() => setConfirmReset(true)}
                          className="min-h-9 text-xs font-semibold text-slate-600 hover:underline dark:text-slate-300"
                        >
                          {isAr ? 'بدء دفتر جديد' : 'Commencer un nouveau carnet'}
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {hint && <LiquidHint id={hint.id} anchor={hint.anchor} lang={lang} onClose={closeHint} />}
    </div>
  );
}

// ============================================================================

interface MissionListProps {
  lang: Lang;
  /** Missions of the teacher's challenge, or null for all of them */
  only: MissionId[] | null;
  stars: Partial<Record<MissionId, number>>;
  doneNow: MissionId[];
  openedHints: MissionId[];
  onOpenHint: (id: MissionId) => void;
  onTry: (id: MissionId) => void;
  isTeacher: boolean;
}

function MissionList({ lang, only, stars, doneNow, openedHints, onOpenHint, onTry, isTeacher }: MissionListProps) {
  const isAr = lang === 'ar';
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<MissionId[]>([]);
  const [mysteryId, setMysteryId] = useState<LiquidId>(() => pickMystery());
  const [copied, setCopied] = useState(false);

  const missions = only ? only.map(getMission) : MISSIONS;
  const link =
    picked.length > 0
      ? `${window.location.origin}/labo-libre/chimie?${challengeQuery({ missions: picked, mysteryId })}`
      : '';

  return (
    <>
      {isTeacher && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-2.5 dark:border-indigo-500/40 dark:bg-indigo-500/10">
          <button
            type="button"
            data-challenge-toggle
            aria-expanded={picking}
            onClick={() => setPicking((v) => !v)}
            className="flex w-full items-center gap-2 text-start text-xs font-bold text-indigo-900 dark:text-indigo-100"
          >
            {picking ? <X className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            {picking ? (isAr ? 'إلغاء التحدي' : 'Annuler le défi') : isAr ? 'إنشاء تحدٍّ للقسم' : 'Créer un défi pour la classe'}
          </button>
          {picking && (
            <div className="mt-2 space-y-2 text-xs text-slate-700 dark:text-slate-200">
              <p>
                {isAr
                  ? `اختر من 1 إلى ${MAX_CHALLENGE_MISSIONS} مهام في القائمة، ثم أرسل الرابط.`
                  : `Cochez 1 à ${MAX_CHALLENGE_MISSIONS} missions dans la liste, puis envoyez le lien.`}
              </p>
              {picked.includes('detective') && (
                <label className="flex flex-wrap items-center gap-2">
                  {isAr ? 'السائل المجهول :' : 'Liquide mystère :'}
                  <select
                    value={mysteryId}
                    onChange={(e) => {
                      setMysteryId(e.target.value as LiquidId);
                      setCopied(false);
                    }}
                    className="min-h-9 rounded-md border border-slate-300 bg-white px-2 dark:border-slate-600 dark:bg-slate-800"
                  >
                    {MYSTERY_LIQUIDS.map((id) => (
                      <option key={id} value={id}>
                        {getLiquid(id).name[lang]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {link && (
                <>
                  <input
                    readOnly
                    dir="ltr"
                    value={link}
                    data-challenge-link
                    aria-label={isAr ? 'رابط التحدي' : 'Lien du défi'}
                    onFocus={(e) => e.target.select()}
                    className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-[11px] text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(link);
                          setCopied(true);
                        } catch {
                          // the link stays selectable in the field above
                        }
                      }}
                      className={`${toolButton} border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700`}
                    >
                      {copied ? (isAr ? 'تم النسخ' : 'Lien copié') : isAr ? 'نسخ الرابط' : 'Copier le lien'}
                    </button>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `${isAr ? 'تحدي الكيمياء' : 'Défi de chimie'} : ${link}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${toolButton} ${plainButton}`}
                    >
                      WhatsApp
                    </a>
                  </div>
                  <div
                    role="img"
                    aria-label={isAr ? 'رمز QR للتحدي' : 'QR code du défi'}
                    className="mx-auto w-fit rounded-lg bg-white p-2"
                    dangerouslySetInnerHTML={{ __html: generateQrSvg(link, 150) }}
                  />
                </>
              )}
            </div>
          )}
        </div>
      )}

      <ol className="space-y-2">
        {missions.map((m) => {
          const done = only ? doneNow.includes(m.id) : Boolean(stars[m.id]);
          const hinted = openedHints.includes(m.id);
          const checked = picked.includes(m.id);
          return (
            <li
              key={m.id}
              data-mission={m.id}
              data-done={done}
              className={`rounded-lg border p-2.5 ${
                done ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/10' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="flex items-start gap-2">
                {picking && (
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && picked.length >= MAX_CHALLENGE_MISSIONS}
                    onChange={() => {
                      setPicked((prev) => (checked ? prev.filter((id) => id !== m.id) : [...prev, m.id]));
                      setCopied(false);
                    }}
                    aria-label={m.title[lang]}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-indigo-600"
                  />
                )}
                <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-slate-900 dark:text-slate-100">{m.title[lang]}</p>
                {done && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars count={stars[m.id] ?? 0} />
                {!hinted && !done && (
                  <button
                    type="button"
                    onClick={() => onOpenHint(m.id)}
                    className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-amber-800 hover:underline dark:text-amber-200"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {isAr ? 'تلميح (نجمة أقل)' : 'Indice (−1 étoile)'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onTry(m.id)}
                  className="ms-auto min-h-8 text-xs font-bold text-sky-700 hover:underline dark:text-sky-300"
                >
                  {done ? (isAr ? 'إعادة' : 'Refaire') : isAr ? 'جرّب' : 'Essayer'}
                </button>
              </div>
              {hinted && <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">{m.hint[lang]}</p>}
            </li>
          );
        })}
      </ol>
    </>
  );
}
