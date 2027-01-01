import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Atom,
  Calculator,
  CheckCircle2,
  FlaskConical,
  Lightbulb,
  Plus,
  Scale,
  Sparkles,
  X,
  AlertCircle,
} from 'lucide-react';
import {
  computeMolarMass,
  convertSiUnit,
  ELEMENT_CATEGORY_LABELS,
  ElementCategory,
  formatSiValue,
  MOLAR_MASS_PRESETS,
  PERIODIC_ELEMENTS,
  PeriodicElement,
  SI_CONVERSION_CATEGORIES,
  SiCategoryId,
} from '../data/periodicTableData';
import { ELEMENT_CATEGORY_INFO } from '../data/elementCategoryInfo';
import { Lang } from '../types/lab';
import { playClick } from '../utils/soundFx';
import { AtomShellDiagram, ElectronShellSummary } from './AtomShellDiagram';

export interface PeriodicConverterModalProps {
  lang: Lang;
  onClose: () => void;
}

type ModalTab = 'periodic' | 'converter';

const CATEGORY_TILE_STYLES: Record<ElementCategory, string> = {
  nonmetal:
    'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500/45 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25',
  'noble-gas':
    'border-violet-300 bg-violet-50 text-violet-900 hover:bg-violet-100 dark:border-violet-500/45 dark:bg-violet-500/15 dark:text-violet-200 dark:hover:bg-violet-500/25',
  alkali:
    'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100 dark:border-rose-500/45 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25',
  'alkaline-earth':
    'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-500/45 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25',
  metalloid:
    'border-teal-300 bg-teal-50 text-teal-900 hover:bg-teal-100 dark:border-teal-500/45 dark:bg-teal-500/15 dark:text-teal-200 dark:hover:bg-teal-500/25',
  halogen:
    'border-cyan-300 bg-cyan-50 text-cyan-900 hover:bg-cyan-100 dark:border-cyan-500/45 dark:bg-cyan-500/15 dark:text-cyan-200 dark:hover:bg-cyan-500/25',
  transition:
    'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100 dark:border-sky-500/45 dark:bg-sky-500/15 dark:text-sky-200 dark:hover:bg-sky-500/25',
  'post-transition':
    'border-indigo-300 bg-indigo-50 text-indigo-900 hover:bg-indigo-100 dark:border-indigo-500/45 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25',
  actinide:
    'border-fuchsia-300 bg-fuchsia-50 text-fuchsia-900 hover:bg-fuchsia-100 dark:border-fuchsia-500/45 dark:bg-fuchsia-500/15 dark:text-fuchsia-200 dark:hover:bg-fuchsia-500/25',
};

const CATEGORY_DOT_STYLES: Record<ElementCategory, string> = {
  nonmetal: 'bg-emerald-500',
  'noble-gas': 'bg-violet-500',
  alkali: 'bg-rose-500',
  'alkaline-earth': 'bg-amber-500',
  metalloid: 'bg-teal-500',
  halogen: 'bg-cyan-500',
  transition: 'bg-sky-500',
  'post-transition': 'bg-indigo-500',
  actinide: 'bg-fuchsia-500',
};

const ALL_CATEGORIES: ElementCategory[] = [
  'alkali',
  'alkaline-earth',
  'transition',
  'post-transition',
  'metalloid',
  'nonmetal',
  'halogen',
  'noble-gas',
  'actinide',
];

export function PeriodicConverterModal({
  lang,
  onClose,
}: PeriodicConverterModalProps) {
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = useState<ModalTab>('periodic');

  // Periodic table & molar mass state
  const [selectedElement, setSelectedElement] = useState<PeriodicElement>(
    PERIODIC_ELEMENTS.find((e) => e.symbol === 'C') ?? PERIODIC_ELEMENTS[0]
  );
  const [categoryFilter, setCategoryFilter] = useState<ElementCategory | 'ALL'>('ALL');
  const [formulaInput, setFormulaInput] = useState<string>('H2SO4');

  // SI Converter state
  const [siCategoryId, setSiCategoryId] = useState<SiCategoryId>('energy');
  const [siValueStr, setSiValueStr] = useState<string>('1');
  const [fromUnit, setFromUnit] = useState<string>('MeV');
  const [toUnit, setToUnit] = useState<string>('J');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const mainGridElements = useMemo(
    () => PERIODIC_ELEMENTS.filter((el) => el.period <= 4),
    []
  );
  const extendedElements = useMemo(
    () => PERIODIC_ELEMENTS.filter((el) => el.period >= 5),
    []
  );

  const mainGridMap = useMemo(() => {
    const map = new Map<string, PeriodicElement>();
    for (const el of mainGridElements) {
      map.set(`${el.period}-${el.group}`, el);
    }
    return map;
  }, [mainGridElements]);

  const molarResult = useMemo(() => computeMolarMass(formulaInput), [formulaInput]);

  const activeSiCategory = useMemo(
    () =>
      SI_CONVERSION_CATEGORIES.find((c) => c.id === siCategoryId) ??
      SI_CONVERSION_CATEGORIES[0],
    [siCategoryId]
  );

  const numericSiValue = useMemo(() => {
    const normalized = siValueStr.trim().replace(',', '.');
    if (!normalized) return Number.NaN;
    return Number(normalized);
  }, [siValueStr]);

  const convertedSiValue = useMemo(() => {
    if (!Number.isFinite(numericSiValue)) return Number.NaN;
    try {
      return convertSiUnit(activeSiCategory.id, fromUnit, toUnit, numericSiValue);
    } catch {
      return Number.NaN;
    }
  }, [activeSiCategory.id, fromUnit, toUnit, numericSiValue]);

  const formattedSi = useMemo(
    () => formatSiValue(convertedSiValue),
    [convertedSiValue]
  );

  const allCategoryConversions = useMemo(() => {
    if (!Number.isFinite(numericSiValue)) return [];
    return activeSiCategory.units.map((u) => {
      const val = convertSiUnit(activeSiCategory.id, fromUnit, u.id, numericSiValue);
      return {
        unit: u,
        formatted: formatSiValue(val),
      };
    });
  }, [activeSiCategory, fromUnit, numericSiValue]);

  const handleSelectCategory = (catId: SiCategoryId) => {
    playClick();
    const cat = SI_CONVERSION_CATEGORIES.find((c) => c.id === catId);
    if (!cat) return;
    setSiCategoryId(cat.id);
    setFromUnit(cat.defaultFrom);
    setToUnit(cat.defaultTo);
  };

  const handleSwapUnits = () => {
    playClick();
    setFromUnit(toUnit);
    setToUnit(fromUnit);
  };

  const handleSelectFamily = (cat: ElementCategory) => {
    playClick();
    if (categoryFilter === cat) {
      setCategoryFilter('ALL');
      return;
    }
    setCategoryFilter(cat);
    // Show an atom of the chosen family next to its description
    if (selectedElement.category !== cat) {
      const first = PERIODIC_ELEMENTS.find((el) => el.category === cat);
      if (first) setSelectedElement(first);
    }
  };

  const handleAppendSymbol = (symbol: string) => {
    playClick();
    setFormulaInput((prev) => `${prev.trim()}${symbol}`);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      role="dialog"
      aria-modal="true"
      aria-label={
        isAr
          ? 'الجدول الدوري، حاسبة الكتلة المولية ومحول الوحدات SI'
          : 'Tableau Périodique, Masse Molaire & Convertisseur SI'
      }
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-2 sm:p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          playClick();
          onClose();
        }
      }}
    >
      <div className="flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-700/80 dark:bg-slate-950 dark:text-slate-100">
        {/* Header */}
        <header className="flex items-start justify-between gap-3 sm:items-center border-b border-slate-200 bg-gradient-to-r from-cyan-50 via-white to-emerald-50 px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-cyan-950/40">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-600 text-white shadow-sm dark:bg-cyan-500">
              <Atom className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg dark:text-white">
                  {isAr
                    ? 'الجدول الدوري، الكتلة المولية M ومحول الوحدات SI'
                    : 'Tableau Périodique, Masse Molaire M & Convertisseur SI'}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-0.5 text-[11px] font-bold text-cyan-700 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-300">
                  <Sparkles className="h-3 w-3" />
                  1AC → 2BAC
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isAr
                  ? `${PERIODIC_ELEMENTS.length} عنصراً كيميائياً (Z=1..36 + عناصر البكالوريا) • حاسبة M (g/mol) • ${SI_CONVERSION_CATEGORIES.length} فئات تحويل SI`
                  : `${PERIODIC_ELEMENTS.length} éléments clés MEN (Z=1..36 + Lycée/Bac) • Calculateur M (g/mol) • ${SI_CONVERSION_CATEGORIES.length} catégories SI`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق' : 'Fermer'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* Tab Bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/80 px-4 py-2.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900/60">
          <button
            type="button"
            onClick={() => {
              playClick();
              setActiveTab('periodic');
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'periodic'
                ? 'bg-cyan-600 text-white shadow-sm dark:bg-cyan-500'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <FlaskConical className="h-4 w-4" />
            {isAr
              ? 'الجدول الدوري والكتلة المولية M'
              : 'Tableau Périodique & Masse Molaire M'}
          </button>

          <button
            type="button"
            onClick={() => {
              playClick();
              setActiveTab('converter');
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'converter'
                ? 'bg-emerald-600 text-white shadow-sm dark:bg-emerald-500'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Scale className="h-4 w-4" />
            {isAr ? 'محول الوحدات الدولية SI' : "Convertisseur d'Unités SI"}
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {activeTab === 'periodic' ? (
            <div className="space-y-6">
              {/* Top Row: Selected Element Detail Card + Molar Mass Calculator */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Selected Element Detail Card */}
                <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60 lg:col-span-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 shadow-sm ${CATEGORY_TILE_STYLES[selectedElement.category]}`}
                      >
                        <span className="text-[10px] font-bold opacity-80" dir="ltr">
                          Z={selectedElement.z}
                        </span>
                        <span className="text-2xl font-black leading-none" dir="ltr">
                          {selectedElement.symbol}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                          {selectedElement.name[lang]}
                        </h3>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {selectedElement.name[isAr ? 'fr' : 'ar']}
                        </p>
                        <span
                          className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_TILE_STYLES[selectedElement.category]}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${CATEGORY_DOT_STYLES[selectedElement.category]}`}
                          />
                          {ELEMENT_CATEGORY_LABELS[selectedElement.category][lang]}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAppendSymbol(selectedElement.symbol)}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-300 bg-cyan-50 px-2.5 py-1.5 text-xs font-bold text-cyan-800 transition hover:bg-cyan-100 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-200 dark:hover:bg-cyan-500/25"
                      title={
                        isAr
                          ? 'إضافة الرمز إلى حاسبة الكتلة المولية'
                          : 'Ajouter ce symbole au calculateur M'
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {isAr ? 'أضف لـ M' : 'Ajouter'}
                    </button>
                  </div>

                  <div className="mt-4 flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row dark:border-slate-800 dark:bg-slate-950">
                    <AtomShellDiagram
                      element={selectedElement}
                      lang={lang}
                      showLabels
                      className="w-full max-w-[250px] shrink-0 sm:w-[58%]"
                    />
                    <div>
                      <div className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isAr ? 'الطبقات الإلكترونية' : 'Couches électroniques'}
                      </div>
                      <ElectronShellSummary element={selectedElement} lang={lang} />
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isAr ? 'الكتلة المولية الذرية M' : 'Masse molaire M'}
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-extrabold text-slate-900 dark:text-white" dir="ltr">
                        {selectedElement.molarMass} g·mol⁻¹
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isAr ? 'الدورة / المجموعة' : 'Période / Groupe'}
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white" dir="ltr">
                        P{selectedElement.period} · G{selectedElement.group}
                      </div>
                    </div>

                    <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isAr
                          ? 'التوزيع الإلكتروني (طبقات K/L/M والتوزيع القياسي)'
                          : 'Structure électronique (couches K/L/M & notation)'}
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-bold text-cyan-700 dark:text-cyan-300" dir="ltr">
                        {selectedElement.electronConfig}
                      </div>
                    </div>

                    {selectedElement.commonIon && (
                      <div className="col-span-2 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-950/70">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {isAr ? 'الأيون الشائع في البرنامج' : 'Ion courant au programme'}
                        </span>
                        <span className="font-mono text-sm font-extrabold text-emerald-700 dark:text-emerald-300" dir="ltr">
                          {selectedElement.commonIon}
                        </span>
                      </div>
                    )}
                  </div>
                </section>

                {/* Live Molar Mass Calculator */}
                <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Calculator className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {isAr
                          ? 'حاسبة الكتلة المولية الجزيئية M'
                          : 'Calculateur de Masse Molaire M'}
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isAr
                        ? 'يدعم الأقواس مثل Ca(OH)2 و Al2(SO4)3'
                        : 'Supporte les parenthèses : Ca(OH)2, Al2(SO4)3…'}
                    </span>
                  </div>

                  {/* Formula input + live result */}
                  <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
                    <input
                      type="text"
                      dir="ltr"
                      value={formulaInput}
                      onChange={(e) => setFormulaInput(e.target.value)}
                      placeholder="Ex: H2SO4, Ca(OH)2, C6H12O6"
                      aria-label={isAr ? 'الصيغة الكيميائية' : 'Formule chimique'}
                      className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-base font-bold text-slate-900 outline-none ring-cyan-500/30 transition focus:border-cyan-500 focus:ring-4 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <div
                      dir="ltr"
                      className={`flex min-w-[180px] items-center justify-center rounded-xl border px-4 py-2 font-mono text-base font-black ${
                        molarResult.valid
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                          : 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200'
                      }`}
                    >
                      {molarResult.valid
                        ? `${molarResult.totalMass.toFixed(3)} g/mol`
                        : isAr
                          ? 'صيغة غير صالحة'
                          : 'Formule invalide'}
                    </div>
                  </div>

                  {/* Preset chips */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {MOLAR_MASS_PRESETS.map((preset) => (
                      <button
                        key={preset.formula}
                        type="button"
                        onClick={() => {
                          playClick();
                          setFormulaInput(preset.formula);
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          formulaInput.trim() === preset.formula
                            ? 'border-cyan-500 bg-cyan-600 text-white dark:bg-cyan-500'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-cyan-300 hover:bg-cyan-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-cyan-500/50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="font-mono font-bold" dir="ltr">
                          {preset.formula}
                        </span>{' '}
                        <span className="opacity-75">({preset.label[lang]})</span>
                      </button>
                    ))}
                  </div>

                  {/* Breakdown or error */}
                  <div className="mt-3">
                    {molarResult.valid ? (
                      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/70">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
                            <tr>
                              <th className="px-3 py-1.5">{isAr ? 'العنصر' : 'Élément'}</th>
                              <th className="px-3 py-1.5">{isAr ? 'العدد' : 'Qté'}</th>
                              <th className="px-3 py-1.5">{isAr ? 'M الذرية' : 'M atomique'}</th>
                              <th className="px-3 py-1.5">{isAr ? 'المجموع الجزئي' : 'Sous-total'}</th>
                              <th className="px-3 py-1.5">%</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                            {molarResult.breakdown.map((item) => {
                              const pct =
                                molarResult.totalMass > 0
                                  ? (item.subtotal / molarResult.totalMass) * 100
                                  : 0;
                              return (
                                <tr key={item.symbol}>
                                  <td className="px-3 py-1.5 font-mono font-extrabold text-cyan-700 dark:text-cyan-300" dir="ltr">
                                    {item.symbol}
                                  </td>
                                  <td className="px-3 py-1.5 font-mono font-semibold" dir="ltr">
                                    × {item.count}
                                  </td>
                                  <td className="px-3 py-1.5 font-mono text-slate-600 dark:text-slate-400" dir="ltr">
                                    {item.atomicMass} g/mol
                                  </td>
                                  <td className="px-3 py-1.5 font-mono font-bold text-slate-900 dark:text-white" dir="ltr">
                                    {item.subtotal.toFixed(3)} g/mol
                                  </td>
                                  <td className="px-3 py-1.5 font-mono text-slate-600 dark:text-slate-400" dir="ltr">
                                    {pct.toFixed(1)}%
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{molarResult.error}</span>
                      </div>
                    )}
                  </div>
                </section>
              </div>

              {/* Category Filter Legend */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setCategoryFilter('ALL');
                  }}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                    categoryFilter === 'ALL'
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {isAr ? `الكل (${PERIODIC_ELEMENTS.length})` : `Tous (${PERIODIC_ELEMENTS.length})`}
                </button>
                {ALL_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleSelectFamily(cat)}
                    aria-pressed={categoryFilter === cat}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      categoryFilter === cat
                        ? 'ring-2 ring-cyan-500 ' + CATEGORY_TILE_STYLES[cat]
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <span className={`h-2 w-2 rounded-full ${CATEGORY_DOT_STYLES[cat]}`} />
                    {ELEMENT_CATEGORY_LABELS[cat][lang]}
                  </button>
                ))}
              </div>

              {categoryFilter !== 'ALL' && (
                <section
                  data-family={categoryFilter}
                  aria-live="polite"
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                    <span className={`h-2.5 w-2.5 rounded-full ${CATEGORY_DOT_STYLES[categoryFilter]}`} />
                    {ELEMENT_CATEGORY_LABELS[categoryFilter][lang]}
                  </h3>
                  <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {ELEMENT_CATEGORY_INFO[categoryFilter].summary[lang]}
                  </p>
                  <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                    {(
                      [
                        ['outerShell', isAr ? 'الطبقة الخارجية' : 'Couche externe'],
                        ['ions', isAr ? 'الأيونات الشائعة' : 'Ions courants'],
                        ['uses', isAr ? 'في الحياة اليومية' : 'Au quotidien'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</dt>
                        <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                          {ELEMENT_CATEGORY_INFO[categoryFilter][key][lang]}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      <strong>{isAr ? 'هل تعلم؟' : 'Le saviez-vous ?'}</strong>{' '}
                      {ELEMENT_CATEGORY_INFO[categoryFilter].funFact[lang]}
                    </span>
                  </p>
                </section>
              )}

              {/* Interactive Periodic Grid (Periods 1..4, 18 columns) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isAr
                      ? 'الدور 1 إلى 4 (الجدول الكامل Z = 1..36)'
                      : 'Périodes 1 à 4 (Tableau complet Z = 1..36)'}
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isAr ? 'انقر على عنصر أو عائلة لعرض التفاصيل' : 'Cliquez sur un élément ou une famille'}
                  </span>
                </div>

                <div className="overflow-x-auto pb-2" dir="ltr">
                  <div className="grid min-w-[780px] grid-cols-18 gap-1.5" style={{ gridTemplateColumns: 'repeat(18, minmax(0, 1fr))' }}>
                    <div
                      dir={isAr ? 'rtl' : 'ltr'}
                      className="flex items-center justify-center gap-5 px-4"
                      style={{ gridColumn: '3 / 13', gridRow: '1 / 4' }}
                    >
                      <AtomShellDiagram
                        element={selectedElement}
                        lang={lang}
                        className="h-52 w-52 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-base font-extrabold text-slate-900 dark:text-white">
                          {selectedElement.name[lang]}
                        </div>
                        <div className="mb-2 font-mono text-xs text-slate-500 dark:text-slate-400" dir="ltr">
                          Z = {selectedElement.z} · {selectedElement.molarMass} g/mol
                        </div>
                        <ElectronShellSummary element={selectedElement} lang={lang} />
                      </div>
                    </div>
                    {[1, 2, 3, 4].map((period) =>
                      Array.from({ length: 18 }, (_, idx) => {
                        const group = idx + 1;
                        const el = mainGridMap.get(`${period}-${group}`);
                        if (!el) return null;
                        const isSelected = selectedElement.z === el.z;
                        const isDimmed =
                          categoryFilter !== 'ALL' && el.category !== categoryFilter;
                        return (
                          <button
                            key={el.z}
                            type="button"
                            style={{ gridColumn: group, gridRow: period }}
                            onClick={() => {
                              playClick();
                              setSelectedElement(el);
                            }}
                            className={`flex h-16 flex-col items-center justify-between rounded-lg border p-1 text-center transition ${
                              CATEGORY_TILE_STYLES[el.category]
                            } ${
                              isSelected
                                ? 'ring-2 ring-cyan-600 ring-offset-1 dark:ring-cyan-400 dark:ring-offset-slate-950 scale-[1.04] z-10'
                                : ''
                            } ${isDimmed ? 'opacity-25' : ''}`}
                            title={`${el.z} ${el.symbol} — ${el.name[lang]} (${el.molarMass} g/mol)`}
                          >
                            <span className="w-full text-left text-[9px] font-bold leading-none opacity-75">
                              {el.z}
                            </span>
                            <span className="text-sm font-black leading-none">
                              {el.symbol}
                            </span>
                            <span className="text-[8px] font-medium leading-none opacity-80">
                              {el.molarMass.toFixed(el.molarMass < 10 ? 2 : 1)}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Key Lycée / Bac Elements (Periods 5-7) */}
                <div>
                  <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isAr
                      ? 'عناصر أساسية للثانوي والبكالوريا (الأدوار 5–7)'
                      : 'Éléments clés Lycée & Bac (Périodes 5–7)'}
                  </h3>
                  <div className="grid grid-cols-5 gap-2 sm:grid-cols-10" dir="ltr">
                    {extendedElements.map((el) => {
                      const isSelected = selectedElement.z === el.z;
                      const isDimmed =
                        categoryFilter !== 'ALL' && el.category !== categoryFilter;
                      return (
                        <button
                          key={el.z}
                          type="button"
                          onClick={() => {
                            playClick();
                            setSelectedElement(el);
                          }}
                          className={`flex h-16 flex-col items-center justify-between rounded-xl border p-1.5 text-center transition ${
                            CATEGORY_TILE_STYLES[el.category]
                          } ${
                            isSelected
                              ? 'ring-2 ring-cyan-600 ring-offset-1 dark:ring-cyan-400 dark:ring-offset-slate-950 scale-[1.03]'
                              : ''
                          } ${isDimmed ? 'opacity-25' : ''}`}
                          title={`${el.z} ${el.symbol} — ${el.name[lang]} (${el.molarMass} g/mol)`}
                        >
                          <span className="w-full text-left text-[10px] font-bold leading-none opacity-75">
                            {el.z}
                          </span>
                          <span className="text-base font-black leading-none">
                            {el.symbol}
                          </span>
                          <span className="truncate w-full text-[9px] font-medium leading-none opacity-80">
                            {el.molarMass.toFixed(1)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* TAB 2: SI Unit Converter */
            <div className="space-y-6">
              {/* Category Selector */}
              <div className="flex flex-wrap gap-2">
                {SI_CONVERSION_CATEGORIES.map((cat) => {
                  const active = cat.id === activeSiCategory.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectCategory(cat.id)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                        active
                          ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm dark:border-emerald-500 dark:bg-emerald-500'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {cat.name[lang]}{' '}
                      <span className="font-mono text-[11px] opacity-80" dir="ltr">
                        ({cat.baseUnit})
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Main Converter Card */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-6 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-11">
                  {/* Value */}
                  <div className="md:col-span-3">
                    <label
                      htmlFor="si-value-input"
                      className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-400"
                    >
                      {isAr ? 'القيمة' : 'Valeur'}
                    </label>
                    <input
                      id="si-value-input"
                      type="text"
                      inputMode="decimal"
                      dir="ltr"
                      value={siValueStr}
                      onChange={(e) => setSiValueStr(e.target.value)}
                      placeholder="1"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-base font-bold text-slate-900 outline-none ring-emerald-500/30 transition focus:border-emerald-500 focus:ring-4 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  {/* From Unit */}
                  <div className="md:col-span-3">
                    <label
                      htmlFor="si-from-unit"
                      className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-400"
                    >
                      {isAr ? 'من الوحدة' : 'Unité source'}
                    </label>
                    <select
                      id="si-from-unit"
                      value={fromUnit}
                      onChange={(e) => {
                        playClick();
                        setFromUnit(e.target.value);
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {activeSiCategory.units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.symbol} — {u.label[lang]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Swap Button */}
                  <div className="flex justify-center md:col-span-2">
                    <button
                      type="button"
                      onClick={handleSwapUnits}
                      aria-label={isAr ? 'عكس الوحدتين' : 'Inverser les unités'}
                      className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
                    >
                      <ArrowLeftRight className="h-4 w-4" />
                      {isAr ? 'عكس' : 'Inverser'}
                    </button>
                  </div>

                  {/* To Unit */}
                  <div className="md:col-span-3">
                    <label
                      htmlFor="si-to-unit"
                      className="mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-400"
                    >
                      {isAr ? 'إلى الوحدة' : 'Unité cible'}
                    </label>
                    <select
                      id="si-to-unit"
                      value={toUnit}
                      onChange={(e) => {
                        playClick();
                        setToUnit(e.target.value);
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {activeSiCategory.units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.symbol} — {u.label[lang]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Live Result Banner */}
                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-emerald-200 bg-white p-4 dark:border-emerald-500/30 dark:bg-slate-950/80">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      {isAr ? 'النتيجة المباشرة' : 'Résultat exact'}
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1.5 break-all font-mono text-2xl font-black text-slate-900 dark:text-white"
                    >
                      {formattedSi.standard}{' '}
                      <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
                        {toUnit}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-cyan-200 bg-white p-4 dark:border-cyan-500/30 dark:bg-slate-950/80">
                    <div className="text-xs font-bold text-cyan-700 dark:text-cyan-400">
                      {isAr ? 'الكتابة العلمية' : 'Notation scientifique'}
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1.5 break-all font-mono text-2xl font-black text-slate-900 dark:text-white"
                    >
                      {formattedSi.scientific}{' '}
                      <span className="text-lg font-bold text-cyan-600 dark:text-cyan-400">
                        {toUnit}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* All Equivalent Units Table */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/70">
                <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-extrabold text-slate-700 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300">
                  {isAr
                    ? `جدول التحويلات المكافئة — ${activeSiCategory.name.ar}`
                    : `Tableau d'équivalences — ${activeSiCategory.name.fr}`}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-bold text-slate-500 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-2">{isAr ? 'الوحدة' : 'Unité'}</th>
                        <th className="px-4 py-2">{isAr ? 'الاسم' : 'Nom'}</th>
                        <th className="px-4 py-2">{isAr ? 'القيمة' : 'Valeur'}</th>
                        <th className="px-4 py-2">{isAr ? 'الكتابة العلمية' : 'Notation scientifique'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {allCategoryConversions.map(({ unit, formatted }) => (
                        <tr
                          key={unit.id}
                          className={
                            unit.id === toUnit
                              ? 'bg-emerald-50/70 font-bold dark:bg-emerald-500/10'
                              : ''
                          }
                        >
                          <td className="px-4 py-2 font-mono font-extrabold text-emerald-700 dark:text-emerald-300" dir="ltr">
                            {unit.symbol}
                          </td>
                          <td className="px-4 py-2 text-slate-700 dark:text-slate-300">
                            {unit.label[lang]}
                          </td>
                          <td className="px-4 py-2 font-mono font-bold text-slate-900 dark:text-white" dir="ltr">
                            {formatted.standard}
                          </td>
                          <td className="px-4 py-2 font-mono text-slate-600 dark:text-slate-400" dir="ltr">
                            {formatted.scientific}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
