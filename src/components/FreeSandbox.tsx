import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  Cable,
  Eye,
  Flame,
  FlaskConical,
  Gauge,
  Move,
  Plus,
  Power,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { Lang } from '../types/lab';
import {
  SANDBOX_CATALOG,
  SANDBOX_PRESETS,
  SandboxCatalogItem,
  SandboxComponentType,
  SandboxNode,
  SandboxWire,
  solveSandboxCircuit,
} from '../data/assemblyEngine';
import { solveOpticsSandbox } from '../data/sandboxOpticsChemEngine';
import { ChemistryBench } from './ChemistryBench';
import { playClick, playError, playSuccess } from '../utils/soundFx';

export type SandboxDiscipline = 'electricity' | 'optics' | 'chemistry';

export interface FreeSandboxProps {
  lang: Lang;
  discipline: SandboxDiscipline;
  onDisciplineChange: (discipline: SandboxDiscipline) => void;
  /** Teachers can send a chemistry challenge to their class */
  isTeacher?: boolean;
}

export function buildCurvedPath(x1: number, y1: number, x2: number, y2: number, bend = 7): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const cx = mx + nx * bend;
  const cy = my + ny * bend;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

const CATALOG_BY_TYPE: Record<SandboxComponentType, SandboxCatalogItem> = SANDBOX_CATALOG.reduce(
  (acc, item) => {
    acc[item.type] = item;
    return acc;
  },
  {} as Record<SandboxComponentType, SandboxCatalogItem>,
);

function formatCurrent(amps: number): string {
  if (!Number.isFinite(amps) || amps === 0) return '0 A';
  if (Math.abs(amps) < 1) return `${(amps * 1000).toFixed(1)} mA`;
  return `${amps.toFixed(2)} A`;
}

function formatTau(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '—';
  if (sec < 1e-3) return `${(sec * 1e6).toFixed(1)} µs`;
  if (sec < 1) return `${(sec * 1000).toFixed(1)} ms`;
  return `${sec.toFixed(3)} s`;
}

function formatFreq(hz: number | null): string {
  if (hz === null || !Number.isFinite(hz)) return '—';
  if (hz >= 1000) return `${(hz / 1000).toFixed(2)} kHz`;
  return `${hz.toFixed(1)} Hz`;
}

function formatResistance(ohm: number): string {
  if (!Number.isFinite(ohm)) return '∞';
  if (ohm >= 1000) return `${(ohm / 1000).toFixed(2)} kΩ`;
  return `${ohm.toFixed(1)} Ω`;
}

function getSandboxNodeGlyph(type: SandboxComponentType): string {
  switch (type) {
    case 'generator':
      return 'E';
    case 'switch':
      return 'K';
    case 'resistor':
      return 'R';
    case 'capacitor':
      return 'C';
    case 'inductor':
      return 'L';
    case 'lamp':
      return '☀';
    case 'ammeter':
      return 'A';
    case 'voltmeter':
      return 'V';
  }
}

/** Free bench: circuit builder, lens bench and reagent mixer, with no instructions to follow. */
export function FreeSandbox({
  lang,
  discipline: sandboxDiscipline,
  onDisciplineChange: setSandboxDiscipline,
  isTeacher = false,
}: FreeSandboxProps): JSX.Element {
  const isAr = lang === 'ar';

  // ==================== OPTICS SANDBOX STATE ====================
  const [opticsObjectX, setOpticsObjectX] = useState<number>(10);
  const [opticsObjectHeight, setOpticsObjectHeight] = useState<number>(4);
  const [opticsLensX, setOpticsLensX] = useState<number>(40);
  const [opticsFocalCm, setOpticsFocalCm] = useState<number>(15);
  const [opticsScreenX, setOpticsScreenX] = useState<number>(70);

  const opticsResult = useMemo(
    () =>
      solveOpticsSandbox({
        objectX: opticsObjectX,
        objectHeight: opticsObjectHeight,
        lensX: opticsLensX,
        focalLengthCm: opticsFocalCm,
        screenX: opticsScreenX,
      }),
    [opticsObjectX, opticsObjectHeight, opticsLensX, opticsFocalCm, opticsScreenX],
  );

  // ==================== FREE SANDBOX STATE ====================
  const [sandboxNodes, setSandboxNodes] = useState<SandboxNode[]>(() =>
    SANDBOX_PRESETS[0] ? SANDBOX_PRESETS[0].nodes.map((n) => ({ ...n })) : [],
  );
  const [sandboxWires, setSandboxWires] = useState<SandboxWire[]>(() =>
    SANDBOX_PRESETS[0] ? SANDBOX_PRESETS[0].wires.map((w) => ({ ...w })) : [],
  );
  const [sandboxSelectedNodeId, setSandboxSelectedNodeId] = useState<string | null>(
    SANDBOX_PRESETS[0]?.nodes[0]?.id ?? null,
  );
  const [sandboxTool, setSandboxTool] = useState<'move' | 'wire'>('move');
  const [sandboxWireStartId, setSandboxWireStartId] = useState<string | null>(null);
  const [sandboxWireColor, setSandboxWireColor] = useState<'red' | 'blue' | 'black'>('red');
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const sandboxBoardRef = useRef<HTMLDivElement | null>(null);
  const nodeCounterRef = useRef(10);

  const sandboxResult = useMemo(
    () => solveSandboxCircuit(sandboxNodes, sandboxWires),
    [sandboxNodes, sandboxWires],
  );

  const activeNodeSet = useMemo(
    () => new Set(sandboxResult.activeNodeIds),
    [sandboxResult.activeNodeIds],
  );

  const sandboxNodeMap = useMemo(() => {
    const map = new Map<string, SandboxNode>();
    for (const n of sandboxNodes) map.set(n.id, n);
    return map;
  }, [sandboxNodes]);

  const selectedSandboxNode = sandboxSelectedNodeId
    ? sandboxNodeMap.get(sandboxSelectedNodeId) ?? null
    : null;

  const handleAddSandboxComponent = useCallback((item: SandboxCatalogItem) => {
    playClick();
    nodeCounterRef.current += 1;
    const idx = nodeCounterRef.current;
    // Place on a clean grid slot to avoid stacking
    const col = (idx - 11) % 4;
    const row = Math.floor(((idx - 11) % 12) / 4);
    const x = 18 + col * 21;
    const y = 22 + row * 28;
    const sameTypeCount = sandboxNodes.filter((n) => n.type === item.type).length;
    const label = sameTypeCount === 0 ? item.defaultLabel : `${item.defaultLabel}${sameTypeCount + 1}`;
    const newNode: SandboxNode = {
      id: `${item.type}-${idx}`,
      type: item.type,
      label,
      value: item.defaultValue,
      unit: item.unit,
      x,
      y,
      ...(item.defaultClosed !== undefined ? { closed: item.defaultClosed } : {}),
    };
    setSandboxNodes((prev) => [...prev, newNode]);
    setSandboxSelectedNodeId(newNode.id);
  }, [sandboxNodes]);

  const handleLoadPreset = useCallback((presetId: string) => {
    const preset = SANDBOX_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    playSuccess();
    setSandboxNodes(preset.nodes.map((n) => ({ ...n })));
    setSandboxWires(preset.wires.map((w) => ({ ...w })));
    setSandboxSelectedNodeId(preset.nodes[0]?.id ?? null);
    setSandboxWireStartId(null);
  }, []);

  const handleClearSandbox = useCallback(() => {
    playClick();
    setSandboxNodes([]);
    setSandboxWires([]);
    setSandboxSelectedNodeId(null);
    setSandboxWireStartId(null);
  }, []);

  const handleToggleSwitch = useCallback((nodeId: string) => {
    playClick();
    setSandboxNodes((prev) =>
      prev.map((n) => (n.id === nodeId && n.type === 'switch' ? { ...n, closed: !n.closed } : n)),
    );
  }, []);

  const handleUpdateNodeValue = useCallback((nodeId: string, value: number) => {
    setSandboxNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, value } : n)));
  }, []);

  const handleDeleteNode = useCallback((nodeId: string) => {
    playClick();
    setSandboxNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setSandboxWires((prev) => prev.filter((w) => w.fromId !== nodeId && w.toId !== nodeId));
    setSandboxSelectedNodeId((cur) => (cur === nodeId ? null : cur));
    setSandboxWireStartId((cur) => (cur === nodeId ? null : cur));
  }, []);

  const handleDeleteWire = useCallback((wireId: string) => {
    playClick();
    setSandboxWires((prev) => prev.filter((w) => w.id !== wireId));
  }, []);

  const handleSandboxNodeClick = useCallback(
    (node: SandboxNode) => {
      setSandboxSelectedNodeId(node.id);
      if (sandboxTool !== 'wire') return;

      if (!sandboxWireStartId) {
        playClick();
        setSandboxWireStartId(node.id);
        return;
      }

      if (sandboxWireStartId === node.id) {
        setSandboxWireStartId(null);
        return;
      }

      // Avoid duplicate wire between same pair
      const exists = sandboxWires.some(
        (w) =>
          (w.fromId === sandboxWireStartId && w.toId === node.id) ||
          (w.fromId === node.id && w.toId === sandboxWireStartId),
      );
      if (exists) {
        playError();
        setSandboxWireStartId(null);
        return;
      }

      playSuccess();
      const newWire: SandboxWire = {
        id: `sw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fromId: sandboxWireStartId,
        toId: node.id,
        color: sandboxWireColor,
      };
      setSandboxWires((prev) => [...prev, newWire]);
      setSandboxWireStartId(null);
    },
    [sandboxTool, sandboxWireColor, sandboxWireStartId, sandboxWires],
  );

  const handleBoardPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingNodeId || !sandboxBoardRef.current) return;
      const rect = sandboxBoardRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = Math.min(90, Math.max(10, ((e.clientX - rect.left) / rect.width) * 100));
      const y = Math.min(86, Math.max(14, ((e.clientY - rect.top) / rect.height) * 100));
      setSandboxNodes((prev) =>
        prev.map((n) => (n.id === draggingNodeId ? { ...n, x: Math.round(x), y: Math.round(y) } : n)),
      );
    },
    [draggingNodeId],
  );

  const handleBoardPointerUp = useCallback(() => {
    setDraggingNodeId(null);
  }, []);

  // Status badge styling for sandbox result
  const sandboxStatusBadgeClass = useMemo(() => {
    switch (sandboxResult.status) {
      case 'short-circuit':
        return 'border-rose-400/60 bg-rose-500/15 text-rose-700 dark:text-rose-300';
      case 'closed-dc':
      case 'rc-transient':
      case 'rl-transient':
      case 'rlc-oscillator':
        return 'border-emerald-400/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
      case 'open-circuit':
      case 'no-generator':
        return 'border-amber-400/60 bg-amber-500/15 text-amber-700 dark:text-amber-300';
      default:
        return 'border-slate-300 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
    }
  }, [sandboxResult.status]);

  return (
    <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3">
      {/* 3-Pill Discipline Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 max-sm:sr-only dark:text-slate-100">
          <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
          <h1>{isAr ? 'المختبر الحر' : 'Laboratoire libre'}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => {
              playClick();
              setSandboxDiscipline('electricity');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              sandboxDiscipline === 'electricity'
                ? 'bg-white text-amber-700 shadow-sm dark:bg-amber-500/20 dark:text-amber-200'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            {isAr ? 'الكهرباء' : 'Électricité'}
          </button>
          <button
            type="button"
            onClick={() => {
              playClick();
              setSandboxDiscipline('optics');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              sandboxDiscipline === 'optics'
                ? 'bg-white text-sky-700 shadow-sm dark:bg-sky-500/20 dark:text-sky-200'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            {isAr ? 'البصريات' : 'Optique'}
          </button>
          <button
            type="button"
            onClick={() => {
              playClick();
              setSandboxDiscipline('chemistry');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              sandboxDiscipline === 'chemistry'
                ? 'bg-white text-emerald-700 shadow-sm dark:bg-emerald-500/20 dark:text-emerald-200'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            {isAr ? 'الكيمياء' : 'Chimie'}
          </button>
        </div>
      </div>

      {sandboxDiscipline === 'electricity' && (
        <>
      {/* Sandbox Top Controls: Presets + Wire Mode + Colors */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
            {isAr ? 'نماذج جاهزة :' : 'Exemples :'}
          </span>
          {SANDBOX_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleLoadPreset(preset.id)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500/50 dark:hover:bg-sky-950/50"
              title={preset.description[lang]}
            >
              {preset.title[lang]}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClearSandbox}
            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
          >
            <Trash2 className="h-3 w-3" />
            {isAr ? 'مسح الكل' : 'Paillasse vide'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Tool switcher: Move vs Wire */}
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                playClick();
                setSandboxTool('move');
                setSandboxWireStartId(null);
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                sandboxTool === 'move'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Move className="h-3 w-3" />
              {isAr ? 'تحريك' : 'Déplacer'}
            </button>
            <button
              type="button"
              onClick={() => {
                playClick();
                setSandboxTool('wire');
                setSandboxWireStartId(null);
              }}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                sandboxTool === 'wire'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Cable className="h-3 w-3" />
              {isAr ? 'توصيل الأسلاك' : 'Câbler'}
            </button>
          </div>

          {/* Wire color picker */}
          {sandboxTool === 'wire' && (
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1 dark:border-slate-700 dark:bg-slate-800">
              {(['red', 'blue', 'black'] as const).map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSandboxWireColor(color)}
                  className={`h-4 w-4 rounded-full border-2 transition ${
                    color === 'red'
                      ? 'bg-red-500'
                      : color === 'blue'
                        ? 'bg-blue-500'
                        : 'bg-slate-700'
                  } ${
                    sandboxWireColor === color
                      ? 'scale-110 border-amber-400 ring-2 ring-amber-400/40'
                      : 'border-white dark:border-slate-900'
                  }`}
                  title={color}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sandbox Main Grid: Catalog + Board + Live SI Diagnostics */}
      <div className="grid min-h-[380px] shrink-0 grid-cols-1 lg:flex-1 gap-3 lg:grid-cols-12">
        {/* Left: Free Component Catalog */}
        <div className="flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm lg:col-span-3 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
            <Plus className="h-3.5 w-3.5 text-emerald-500" />
            {isAr ? 'أضف ثنائي قطب' : 'Ajouter un dipôle'}
          </div>
          <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
            {SANDBOX_CATALOG.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => handleAddSandboxComponent(item)}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 text-start transition hover:border-emerald-400 hover:bg-emerald-50/60 dark:border-slate-700/80 dark:bg-slate-800/70 dark:hover:border-emerald-500/60 dark:hover:bg-emerald-950/30"
                title={item.description[lang]}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sky-100 font-mono text-[11px] font-bold text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
                    {item.symbol}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      {item.name[lang]}
                    </div>
                    <div className="font-mono text-[9px] text-slate-500 dark:text-slate-400">
                      {item.unit
                        ? `${item.defaultValue} ${item.unit}`
                        : item.type === 'switch'
                          ? isAr
                            ? 'مغلق / مفتوح'
                            : 'Fermé / Ouvert'
                          : item.symbol}
                    </div>
                  </div>
                </div>
                <Plus className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              </button>
            ))}
          </div>
        </div>

        {/* Center: Interactive Free-Wiring Canvas */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center justify-between border-b border-slate-200 px-3 py-1.5 text-[11px] dark:border-slate-800">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {sandboxTool === 'wire'
                ? sandboxWireStartId
                  ? isAr
                    ? 'انقر على الجهاز الثاني لربط السلك'
                    : 'Cliquez sur le 2ᵉ dipôle pour tracer le fil'
                  : isAr
                    ? 'وضع التوصيل : انقر على جهاز أول ثم ثانٍ'
                    : 'Mode Câblage : cliquez sur 2 dipôles à relier'
                : isAr
                  ? 'اسحب الأجهزة بحرية أو انقر على سلك لحذفه'
                  : 'Glissez les dipôles librement · Cliquez sur un fil pour le supprimer'}
            </span>
            <span className="ms-3 shrink-0 font-mono text-[10px] text-slate-500 dark:text-slate-400">
              {sandboxNodes.length} {isAr ? 'أجهزة' : 'dipôles'} · {sandboxWires.length}{' '}
              {isAr ? 'أسلاك' : 'fils'}
            </span>
          </div>

          <div
            ref={sandboxBoardRef}
            onPointerMove={handleBoardPointerMove}
            onPointerUp={handleBoardPointerUp}
            onPointerLeave={handleBoardPointerUp}
            className="relative min-h-[320px] flex-1 touch-none select-none overflow-hidden bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)]"
          >
            {sandboxNodes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-400 dark:text-slate-500">
                <BatteryCharging className="mb-2 h-10 w-10 opacity-60" />
                <p className="text-xs font-semibold">
                  {isAr
                    ? 'Paillasse فارغة — أضف مولداً ومكونات من القائمة أو اختر نموذجاً جاهزاً'
                    : 'Paillasse vide — Ajoutez un générateur et des dipôles à gauche ou chargez un exemple'}
                </p>
              </div>
            )}

            {/* SVG Interactive Wires */}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
              {sandboxWires.map((wire, idx) => {
                const from = sandboxNodeMap.get(wire.fromId);
                const to = sandboxNodeMap.get(wire.toId);
                if (!from || !to) return null;
                const stroke =
                  wire.color === 'red'
                    ? '#ef4444'
                    : wire.color === 'blue'
                      ? '#3b82f6'
                      : '#475569';
                const isConducting =
                  sandboxResult.currentA > 0 &&
                  activeNodeSet.has(wire.fromId) &&
                  activeNodeSet.has(wire.toId);
                const d = buildCurvedPath(from.x, from.y, to.x, to.y, idx % 2 === 0 ? 5 : -5);

                return (
                  <g
                    key={wire.id}
                    onClick={() => handleDeleteWire(wire.id)}
                    className="cursor-pointer opacity-90 transition hover:opacity-100"
                  >
                    {/* Wide transparent hit target */}
                    <path d={d} fill="none" stroke="transparent" strokeWidth={4} />
                    {isConducting && (
                      <path
                        d={d}
                        fill="none"
                        stroke={sandboxResult.status === 'short-circuit' ? '#f43f5e' : '#10b981'}
                        strokeOpacity={0.28}
                        strokeWidth={2.8}
                        strokeLinecap="round"
                      />
                    )}
                    <path
                      d={d}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={1.25}
                      strokeLinecap="round"
                    />
                    {isConducting && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#fde047"
                        strokeWidth={0.65}
                        strokeDasharray="1.8 2.4"
                        strokeLinecap="round"
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Draggable & Wireable Sandbox Nodes */}
            {sandboxNodes.map((node) => {
              const isSelected = sandboxSelectedNodeId === node.id;
              const isWireSource = sandboxWireStartId === node.id;
              const isActive = activeNodeSet.has(node.id);
              const isShort = sandboxResult.status === 'short-circuit' && isActive;
              const lampGlow =
                node.type === 'lamp' && isActive ? sandboxResult.lampBrightness : 0;

              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSandboxSelectedNodeId(node.id);
                    if (sandboxTool === 'move') {
                      setDraggingNodeId(node.id);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSandboxNodeClick(node);
                  }}
                  style={{
                    left: `${node.x}%`,
                    top: `${node.y}%`,
                    transform: 'translate(-50%, -50%)',
                    boxShadow:
                      lampGlow > 0.05
                        ? `0 0 ${Math.round(14 + lampGlow * 28)}px rgba(250, 204, 21, ${0.35 + lampGlow * 0.55})`
                        : undefined,
                  }}
                  className={`absolute z-10 flex min-w-[92px] flex-col items-center rounded-xl border-2 px-2 py-1.5 text-center shadow-sm transition-shadow ${
                    sandboxTool === 'move' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
                  } ${
                    isWireSource
                      ? 'border-amber-400 bg-amber-50 ring-4 ring-amber-400/30 dark:bg-amber-950/70'
                      : isShort
                        ? 'animate-pulse border-rose-500 bg-rose-50 dark:bg-rose-950/70'
                        : isSelected
                          ? 'border-sky-500 bg-white ring-2 ring-sky-400/35 dark:border-sky-400 dark:bg-slate-800'
                          : isActive
                            ? 'border-emerald-400 bg-white/95 dark:border-emerald-500/70 dark:bg-slate-800/95'
                            : 'border-slate-300 bg-white/90 dark:border-slate-700 dark:bg-slate-800/90'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-md font-mono text-[11px] font-bold ${
                        node.type === 'lamp' && lampGlow > 0.05
                          ? 'bg-amber-400 text-amber-950'
                          : node.type === 'generator'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                            : 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300'
                      }`}
                    >
                      {getSandboxNodeGlyph(node.type)}
                    </span>
                    <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      {node.label}
                    </span>
                  </div>

                  {/* Live value or switch toggle */}
                  {node.type === 'switch' ? (
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleSwitch(node.id);
                      }}
                      className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold transition ${
                        node.closed
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-500/25 dark:text-amber-200'
                      }`}
                    >
                      <Power className="h-2.5 w-2.5" />
                      {node.closed
                        ? isAr
                          ? 'مغلق'
                          : 'Fermé'
                        : isAr
                          ? 'مفتوح'
                          : 'Ouvert'}
                    </button>
                  ) : node.type === 'ammeter' ? (
                    <span className="mt-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      {isActive ? formatCurrent(sandboxResult.currentA) : '0.0 A'}
                    </span>
                  ) : node.type === 'voltmeter' ? (
                    <span className="mt-0.5 font-mono text-[10px] font-bold text-sky-700 dark:text-sky-300">
                      {sandboxResult.voltageV > 0 ? `${sandboxResult.voltageV.toFixed(1)} V` : '0.0 V'}
                    </span>
                  ) : (
                    <span className="mt-0.5 font-mono text-[10px] text-slate-600 dark:text-slate-300">
                      {node.value} {node.unit}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Component Inspector + Live SI Diagnostics */}
        <div className="flex flex-col gap-2.5 lg:col-span-3">
          {/* Selected Component Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {isAr ? 'ضبط المكون المحدد' : 'Réglage du dipôle'}
              </span>
              {selectedSandboxNode && (
                <button
                  type="button"
                  onClick={() => handleDeleteNode(selectedSandboxNode.id)}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3 w-3" />
                  {isAr ? 'حذف' : 'Retirer'}
                </button>
              )}
            </div>

            {selectedSandboxNode ? (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1 dark:bg-slate-800/80">
                  <span className="font-semibold">
                    {CATALOG_BY_TYPE[selectedSandboxNode.type].name[lang]} ({selectedSandboxNode.label})
                  </span>
                </div>

                {selectedSandboxNode.type === 'switch' ? (
                  <button
                    type="button"
                    onClick={() => handleToggleSwitch(selectedSandboxNode.id)}
                    className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition ${
                      selectedSandboxNode.closed
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : 'bg-amber-500 text-white hover:bg-amber-400'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {selectedSandboxNode.closed
                      ? isAr
                        ? 'القاطع مغلق — انقر للفتح'
                        : 'Interrupteur fermé — Ouvrir'
                      : isAr
                        ? 'القاطع مفتوح — انقر للإغلاق'
                        : 'Interrupteur ouvert — Fermer'}
                  </button>
                ) : CATALOG_BY_TYPE[selectedSandboxNode.type].max >
                  CATALOG_BY_TYPE[selectedSandboxNode.type].min ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400">
                        {isAr ? 'القيمة SI' : 'Valeur SI'}
                      </span>
                      <span className="font-bold text-sky-700 dark:text-sky-300">
                        {selectedSandboxNode.value} {selectedSandboxNode.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={CATALOG_BY_TYPE[selectedSandboxNode.type].min}
                      max={CATALOG_BY_TYPE[selectedSandboxNode.type].max}
                      step={CATALOG_BY_TYPE[selectedSandboxNode.type].step}
                      value={selectedSandboxNode.value}
                      onChange={(e) =>
                        handleUpdateNodeValue(selectedSandboxNode.id, Number(e.target.value))
                      }
                      className="w-full accent-sky-600"
                    />
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {CATALOG_BY_TYPE[selectedSandboxNode.type].description[lang]}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'انقر على أي مكون في اللوحة لتغيير قيمته أو حذفه.'
                  : 'Cliquez sur un dipôle de la paillasse pour régler sa valeur SI.'}
              </p>
            )}
          </div>

          {/* Live SI Diagnostics Panel */}
          <div className="flex-1 space-y-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Activity className="h-3.5 w-3.5 text-emerald-500" />
                {isAr ? 'القياسات الحية (SI)' : 'Diagnostic SI en direct'}
              </div>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${sandboxStatusBadgeClass}`}
              >
                {sandboxResult.statusLabel[lang]}
              </span>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
              {sandboxResult.diagnostic[lang]}
            </p>

            {/* SI Readout Grid */}
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-800/70">
                <div className="text-[9px] text-slate-500 dark:text-slate-400">
                  {isAr ? 'التوتر E' : 'Tension E'}
                </div>
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  {sandboxResult.voltageV.toFixed(1)} V
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-800/70">
                <div className="text-[9px] text-slate-500 dark:text-slate-400">R_eq</div>
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  {formatResistance(sandboxResult.equivalentResistanceOhm)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-800/70">
                <div className="text-[9px] text-slate-500 dark:text-slate-400">
                  {isAr ? 'الشدة I' : 'Intensité I'}
                </div>
                <div className="font-bold text-emerald-700 dark:text-emerald-300">
                  {formatCurrent(sandboxResult.currentA)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-800/70">
                <div className="text-[9px] text-slate-500 dark:text-slate-400">
                  {isAr ? 'القدرة P' : 'Puissance P'}
                </div>
                <div className="font-bold text-sky-700 dark:text-sky-300">
                  {sandboxResult.powerW.toFixed(2)} W
                </div>
              </div>
              {sandboxResult.tauSeconds !== null && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-1.5 dark:border-indigo-500/30 dark:bg-indigo-950/30">
                  <div className="text-[9px] text-indigo-600 dark:text-indigo-300">
                    {isAr ? 'ثابتة الزمن τ' : 'Constante τ'}
                  </div>
                  <div className="font-bold text-indigo-900 dark:text-indigo-200">
                    {formatTau(sandboxResult.tauSeconds)}
                  </div>
                </div>
              )}
              {sandboxResult.f0Hz !== null && (
                <div className="rounded-lg border border-violet-200 bg-violet-50/70 p-1.5 dark:border-violet-500/30 dark:bg-violet-950/30">
                  <div className="text-[9px] text-violet-600 dark:text-violet-300">
                    {isAr ? 'التردد الخاص f₀' : 'Fréquence f₀'}
                  </div>
                  <div className="font-bold text-violet-900 dark:text-violet-200">
                    {formatFreq(sandboxResult.f0Hz)}
                  </div>
                </div>
              )}
            </div>

            {/* Lamp brightness meter when a lamp is present */}
            {sandboxNodes.some((n) => n.type === 'lamp') && (
              <div className="space-y-1 rounded-lg border border-amber-200/70 bg-amber-50/60 p-1.5 dark:border-amber-500/30 dark:bg-amber-950/25">
                <div className="flex items-center justify-between text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                  <span className="inline-flex items-center gap-1">
                    <Gauge className="h-3 w-3" />
                    {isAr ? 'إضاءة المصباح' : 'Éclat de la lampe'}
                  </span>
                  <span className="font-mono">
                    {Math.round(sandboxResult.lampBrightness * 100)}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-200/70 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-300"
                    style={{ width: `${Math.round(sandboxResult.lampBrightness * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Instant Safety Warnings */}
            {sandboxResult.warnings.length > 0 && (
              <div className="space-y-1">
                {sandboxResult.warnings.map((w, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2 py-1.5 text-[11px] font-medium text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                    <span>{w[lang]}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
        </>
      )}

      {/* ==================== OPTICS FREE SANDBOX ==================== */}
      {sandboxDiscipline === 'optics' && (
        <div className="grid min-h-[380px] shrink-0 grid-cols-1 lg:flex-1 gap-3 lg:grid-cols-12">
          {/* Left + Center: Interactive Optical Bench SVG */}
          <div className="flex flex-col gap-2.5 lg:col-span-8">
            {/* Quick Optics Presets & Lens Type Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {isAr ? 'أمثلة :' : 'Montages :'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setOpticsObjectX(10);
                    setOpticsObjectHeight(4);
                    setOpticsLensX(40);
                    setOpticsFocalCm(15);
                    setOpticsScreenX(70);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {isAr ? 'صورة حقيقية (2f)' : 'Image réelle (2f)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setOpticsObjectX(30);
                    setOpticsObjectHeight(2.5);
                    setOpticsLensX(40);
                    setOpticsFocalCm(15);
                    setOpticsScreenX(80);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {isAr ? 'تأثير المكبّرة' : 'Effet Loupe'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setOpticsObjectX(12);
                    setOpticsObjectHeight(5);
                    setOpticsLensX(45);
                    setOpticsFocalCm(-15);
                    setOpticsScreenX(80);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-400 hover:bg-sky-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {isAr ? 'عدسة مفرّقة' : 'Lentille divergente'}
                </button>
              </div>

              {/* Converging vs Diverging toggle */}
              <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setOpticsFocalCm(Math.abs(opticsFocalCm));
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    opticsFocalCm > 0
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isAr ? 'مجمّعة (+f′)' : 'Convergente (+f′)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setOpticsFocalCm(-Math.abs(opticsFocalCm));
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                    opticsFocalCm < 0
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isAr ? 'مفرّقة (−f′)' : 'Divergente (−f′)'}
                </button>
              </div>
            </div>

            {/* Live SVG Optical Bench */}
            <div className="relative flex flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-950 p-3 shadow-sm dark:border-slate-800">
              <div className="mb-1 flex items-center justify-between text-[11px] text-slate-300">
                <span className="font-semibold">
                  {isAr ? 'منضدة بصرية تفاعلية (0 – 100 cm)' : 'Banc optique interactif (0 – 100 cm)'}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    opticsResult.sharpOnScreen
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/50'
                      : opticsResult.imageKind === 'virtual'
                        ? 'bg-violet-500/20 text-violet-300 ring-1 ring-violet-400/50'
                        : 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50'
                  }`}
                >
                  {opticsResult.sharpOnScreen
                    ? isAr
                      ? 'صورة واضحة على الشاشة ✓'
                      : 'Image NETTE sur l’écran ✓'
                    : opticsResult.imageKind === 'virtual'
                      ? isAr
                        ? 'صورة وهمية'
                        : 'Image virtuelle'
                      : opticsResult.imageKind === 'at-infinity'
                        ? isAr
                          ? 'في اللانهاية'
                          : 'À l’infini'
                        : isAr
                          ? 'صورة غير مضبوطة على الشاشة'
                          : 'Écran à ajuster'}
                </span>
              </div>

              <svg
                viewBox="0 0 100 44"
                className="h-full min-h-[250px] w-full select-none"
                preserveAspectRatio="xMidYMid meet"
              >
                {/* Optical axis */}
                <line x1={0} y1={22} x2={100} y2={22} stroke="#475569" strokeWidth={0.3} strokeDasharray="1.5 1" />

                {/* Ruler ticks every 10 cm */}
                {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((cm) => (
                  <g key={cm}>
                    <line x1={cm} y1={39} x2={cm} y2={41} stroke="#64748b" strokeWidth={0.3} />
                    <text x={cm} y={43.2} textAnchor="middle" fill="#94a3b8" fontSize={2.1}>
                      {cm}
                    </text>
                  </g>
                ))}
                <line x1={0} y1={40} x2={100} y2={40} stroke="#334155" strokeWidth={0.4} />

                {/* Principal Rays */}
                {opticsResult.rays.map((ray) => {
                  const solidPts = ray.solid
                    .map((p) => `${p.x},${22 - p.y * 1.9}`)
                    .join(' ');
                  const virtPts = ray.virtual
                    ?.map((p) => `${p.x},${22 - p.y * 1.9}`)
                    .join(' ');
                  return (
                    <g key={ray.id}>
                      <polyline
                        points={solidPts}
                        fill="none"
                        stroke={ray.color}
                        strokeWidth={0.55}
                        strokeOpacity={0.92}
                      />
                      {virtPts && (
                        <polyline
                          points={virtPts}
                          fill="none"
                          stroke={ray.color}
                          strokeWidth={0.45}
                          strokeDasharray="1.2 1.2"
                          strokeOpacity={0.7}
                        />
                      )}
                    </g>
                  );
                })}

                {/* Thin Lens Graphic at lensX */}
                <g>
                  <line x1={opticsLensX} y1={5} x2={opticsLensX} y2={39} stroke="#38bdf8" strokeWidth={0.7} />
                  {opticsFocalCm > 0 ? (
                    <>
                      <polyline
                        points={`${opticsLensX - 1.4},7 ${opticsLensX},5 ${opticsLensX + 1.4},7`}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={0.7}
                      />
                      <polyline
                        points={`${opticsLensX - 1.4},37 ${opticsLensX},39 ${opticsLensX + 1.4},37`}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={0.7}
                      />
                    </>
                  ) : (
                    <>
                      <polyline
                        points={`${opticsLensX - 1.4},5 ${opticsLensX},7 ${opticsLensX + 1.4},5`}
                        fill="none"
                        stroke="#818cf8"
                        strokeWidth={0.7}
                      />
                      <polyline
                        points={`${opticsLensX - 1.4},39 ${opticsLensX},37 ${opticsLensX + 1.4},39`}
                        fill="none"
                        stroke="#818cf8"
                        strokeWidth={0.7}
                      />
                    </>
                  )}
                  <circle cx={opticsLensX} cy={22} r={0.8} fill="#38bdf8" />
                  <text x={opticsLensX + 1.2} y={24.5} fill="#7dd3fc" fontSize={2.3} fontWeight="bold">
                    O
                  </text>
                </g>

                {/* Focal points F and F' */}
                {opticsResult.focusObjectX >= 0 && opticsResult.focusObjectX <= 100 && (
                  <g>
                    <circle cx={opticsResult.focusObjectX} cy={22} r={0.65} fill="#f43f5e" />
                    <text x={opticsResult.focusObjectX} y={25.2} textAnchor="middle" fill="#fda4af" fontSize={2.2}>
                      F
                    </text>
                  </g>
                )}
                {opticsResult.focusImageX >= 0 && opticsResult.focusImageX <= 100 && (
                  <g>
                    <circle cx={opticsResult.focusImageX} cy={22} r={0.65} fill="#f43f5e" />
                    <text x={opticsResult.focusImageX} y={25.2} textAnchor="middle" fill="#fda4af" fontSize={2.2}>
                      F′
                    </text>
                  </g>
                )}

                {/* Object Arrow AB */}
                <g>
                  <line
                    x1={opticsObjectX}
                    y1={22}
                    x2={opticsObjectX}
                    y2={22 - opticsObjectHeight * 1.9}
                    stroke="#facc15"
                    strokeWidth={0.9}
                  />
                  <polygon
                    points={`${opticsObjectX},${22 - opticsObjectHeight * 1.9 - 1.2} ${opticsObjectX - 1},${22 - opticsObjectHeight * 1.9 + 0.8} ${opticsObjectX + 1},${22 - opticsObjectHeight * 1.9 + 0.8}`}
                    fill="#facc15"
                  />
                  <text x={opticsObjectX} y={25} textAnchor="middle" fill="#fde047" fontSize={2.2} fontWeight="bold">
                    A
                  </text>
                  <text
                    x={opticsObjectX}
                    y={22 - opticsObjectHeight * 1.9 - 2}
                    textAnchor="middle"
                    fill="#fde047"
                    fontSize={2.2}
                    fontWeight="bold"
                  >
                    B
                  </text>
                </g>

                {/* Image Arrow A'B' */}
                {opticsResult.imageX !== null &&
                  opticsResult.imageHeight !== null &&
                  opticsResult.imageX >= 0 &&
                  opticsResult.imageX <= 100 && (
                    <g>
                      <line
                        x1={opticsResult.imageX}
                        y1={22}
                        x2={opticsResult.imageX}
                        y2={Math.max(3, Math.min(38, 22 - opticsResult.imageHeight * 1.9))}
                        stroke={opticsResult.imageKind === 'real' ? '#34d399' : '#c084fc'}
                        strokeWidth={0.9}
                        strokeDasharray={opticsResult.imageKind === 'virtual' ? '1.3 0.9' : undefined}
                      />
                      <text
                        x={opticsResult.imageX}
                        y={opticsResult.imageHeight >= 0 ? 25 : 20.5}
                        textAnchor="middle"
                        fill={opticsResult.imageKind === 'real' ? '#6ee7b7' : '#d8b4fe'}
                        fontSize={2.2}
                        fontWeight="bold"
                      >
                        A′
                      </text>
                    </g>
                  )}

                {/* Screen Bar at screenX */}
                <g>
                  <line
                    x1={opticsScreenX}
                    y1={6}
                    x2={opticsScreenX}
                    y2={38}
                    stroke={opticsResult.sharpOnScreen ? '#10b981' : '#94a3b8'}
                    strokeWidth={opticsResult.sharpOnScreen ? 1.4 : 0.9}
                  />
                  <text
                    x={opticsScreenX}
                    y={4.5}
                    textAnchor="middle"
                    fill={opticsResult.sharpOnScreen ? '#34d399' : '#cbd5e1'}
                    fontSize={2.1}
                    fontWeight="bold"
                  >
                    {isAr ? 'شاشة' : 'Écran'}
                  </text>
                </g>
              </svg>
            </div>
          </div>

          {/* Right: Sliders + Descartes Live Metrics */}
          <div className="flex flex-col gap-2.5 lg:col-span-4">
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {isAr ? 'ضبط المنضدة البصرية' : 'Réglages du banc optique'}
              </div>

              {[
                {
                  label: isAr ? 'موضع الشيء x(A)' : 'Position objet x(A)',
                  value: opticsObjectX,
                  min: 5,
                  max: Math.max(10, opticsLensX - 5),
                  step: 1,
                  unit: 'cm',
                  onChange: setOpticsObjectX,
                },
                {
                  label: isAr ? 'طول الشيء AB' : 'Hauteur objet AB',
                  value: opticsObjectHeight,
                  min: 1,
                  max: 6,
                  step: 0.5,
                  unit: 'cm',
                  onChange: setOpticsObjectHeight,
                },
                {
                  label: isAr ? 'موضع العدسة x(O)' : 'Position lentille x(O)',
                  value: opticsLensX,
                  min: 20,
                  max: 70,
                  step: 1,
                  unit: 'cm',
                  onChange: (val: number) => {
                    setOpticsLensX(val);
                    if (opticsObjectX >= val - 4) setOpticsObjectX(Math.max(5, val - 5));
                  },
                },
                {
                  label: isAr ? 'المسافة البؤرية |f′|' : 'Distance focale |f′|',
                  value: Math.abs(opticsFocalCm),
                  min: 5,
                  max: 25,
                  step: 1,
                  unit: 'cm',
                  onChange: (val: number) => setOpticsFocalCm(opticsFocalCm >= 0 ? val : -val),
                },
                {
                  label: isAr ? 'موضع الشاشة' : 'Position écran',
                  value: opticsScreenX,
                  min: 40,
                  max: 100,
                  step: 1,
                  unit: 'cm',
                  onChange: setOpticsScreenX,
                },
              ].map((ctrl) => (
                <div key={ctrl.label} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-600 dark:text-slate-300">{ctrl.label}</span>
                    <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                      {ctrl.value} {ctrl.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={ctrl.value}
                    onChange={(e) => ctrl.onChange(Number(e.target.value))}
                    className="w-full accent-sky-600"
                  />
                </div>
              ))}
            </div>

            {/* Descartes Metrics Card */}
            <div className="flex-1 space-y-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {isAr ? 'علاقة ديكارت للتوليف' : 'Relation de conjugaison (Descartes)'}
              </div>
              <div className="rounded-lg bg-slate-50 px-2 py-1 text-center font-mono text-[11px] font-bold text-sky-700 dark:bg-slate-800 dark:text-sky-300">
                1/OA′ − 1/OA = 1/f′
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-800/70">
                  <div className="text-[9px] text-slate-500">OA</div>
                  <div className="font-bold">{opticsResult.oaCm} cm</div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-800/70">
                  <div className="text-[9px] text-slate-500">OA′</div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-300">
                    {opticsResult.oaPrimeCm !== null ? `${opticsResult.oaPrimeCm} cm` : '∞'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-800/70">
                  <div className="text-[9px] text-slate-500">γ = OA′/OA</div>
                  <div className="font-bold text-sky-700 dark:text-sky-300">
                    {opticsResult.magnification !== null ? opticsResult.magnification : '—'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-slate-800/70">
                  <div className="text-[9px] text-slate-500">C = 1/f′</div>
                  <div className="font-bold">{opticsResult.vergenceDiopters} δ</div>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {opticsResult.summary[lang]}
              </p>
            </div>
          </div>
        </div>
      )}

      {sandboxDiscipline === 'chemistry' && <ChemistryBench lang={lang} isTeacher={isTeacher} />}
    </div>
  );
}
