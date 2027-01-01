import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  Check,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Lightbulb,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wand2,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  AssemblyBlueprint,
  AssemblyComponentKind,
  AssemblyConnection,
  AssemblyConnectionKind,
  AssemblyPart,
  AssemblySlot,
} from '../types/assembly';
import { LabDefinition, Lang } from '../types/lab';
import { Assembly3DPreview } from './Assembly3DPreview';
import { buildCurvedPath, FreeSandbox, SandboxDiscipline } from './FreeSandbox';
import { playClick, playError, playSuccess, playVictory } from '../utils/soundFx';

export interface LabAssemblyWorkbenchProps {
  lab: LabDefinition;
  blueprint: AssemblyBlueprint;
  lang: Lang;
  onLaunchAssembledLab: () => void;
}

type WorkbenchTab = 'guided' | 'sandbox';
type FeedbackTone = 'info' | 'success' | 'warning' | 'error';

function getDefaultSandboxDiscipline(domain: LabDefinition['domain']): SandboxDiscipline {
  if (domain === 'Optique') return 'optics';
  if (domain === 'Chimie' || domain === 'Matière') return 'chemistry';
  return 'electricity';
}

interface FeedbackBanner {
  tone: FeedbackTone;
  title: string;
  detail: string;
}

/** Deterministic shuffle so distractors are naturally mixed into the toolbox per lab. */
function shufflePartsDeterministic(parts: AssemblyPart[], seedKey: string): AssemblyPart[] {
  const arr = [...parts];
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i += 1) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const j = Math.abs(hash) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function getConnectionStyle(kind: AssemblyConnectionKind): {
  stroke: string;
  strokeWidth: number;
  dasharray?: string;
  labelFr: string;
  labelAr: string;
} {
  switch (kind) {
    case 'wire-red':
      return { stroke: '#ef4444', strokeWidth: 1.2, labelFr: 'Fil rouge (+)', labelAr: 'سلك أحمر (+)' };
    case 'wire-blue':
      return { stroke: '#3b82f6', strokeWidth: 1.2, labelFr: 'Fil bleu', labelAr: 'سلك أزرق' };
    case 'wire-black':
      return { stroke: '#64748b', strokeWidth: 1.2, labelFr: 'Fil noir (−)', labelAr: 'سلك أسود (−)' };
    case 'optical-ray':
      return {
        stroke: '#f59e0b',
        strokeWidth: 1.05,
        dasharray: '2.4 1.2',
        labelFr: 'Rayon lumineux',
        labelAr: 'شعاع ضوئي',
      };
    case 'tube-fluid':
      return { stroke: '#06b6d4', strokeWidth: 1.45, labelFr: 'Tube à fluide', labelAr: 'أنبوب سائل' };
    case 'mechanical-link':
      return {
        stroke: '#94a3b8',
        strokeWidth: 1.15,
        dasharray: '1.8 1',
        labelFr: 'Liaison mécanique',
        labelAr: 'رابط ميكانيكي',
      };
  }
}

function getKindBadge(kind: AssemblyComponentKind): { glyph: string; accent: string } {
  switch (kind) {
    case 'generator':
    case 'battery':
    case 'gbf':
      return { glyph: '⚡', accent: 'from-rose-500/20 to-amber-500/20 text-rose-600 dark:text-rose-300' };
    case 'switch':
      return { glyph: '⏻', accent: 'from-amber-500/20 to-yellow-500/20 text-amber-700 dark:text-amber-300' };
    case 'resistor':
    case 'diode':
      return { glyph: 'Ω', accent: 'from-sky-500/20 to-indigo-500/20 text-sky-700 dark:text-sky-300' };
    case 'capacitor':
      return { glyph: '⊣⊢', accent: 'from-cyan-500/20 to-sky-500/20 text-cyan-700 dark:text-cyan-300' };
    case 'inductor':
    case 'solenoid':
      return { glyph: '∿', accent: 'from-violet-500/20 to-purple-500/20 text-violet-700 dark:text-violet-300' };
    case 'lamp':
    case 'lamp-source':
    case 'laser':
      return { glyph: '☀', accent: 'from-amber-400/25 to-orange-500/20 text-amber-700 dark:text-amber-300' };
    case 'ammeter':
    case 'voltmeter':
    case 'oscilloscope':
    case 'ph-meter':
    case 'geiger':
      return { glyph: '◎', accent: 'from-emerald-500/20 to-teal-500/20 text-emerald-700 dark:text-emerald-300' };
    case 'lens':
    case 'prism':
    case 'mirror':
    case 'slit':
    case 'screen':
    case 'object-ab':
    case 'eye':
      return { glyph: '◈', accent: 'from-sky-400/20 to-cyan-500/20 text-sky-700 dark:text-sky-300' };
    case 'beaker':
    case 'erlenmeyer':
    case 'burette':
    case 'pipette':
    case 'flask':
    case 'test-tube':
    case 'syringe':
    case 'filter':
    case 'distiller':
      return { glyph: '⚗', accent: 'from-teal-500/20 to-emerald-500/20 text-teal-700 dark:text-teal-300' };
    case 'burner':
      return { glyph: '🔥', accent: 'from-orange-500/20 to-rose-500/20 text-orange-700 dark:text-orange-300' };
    default:
      return { glyph: '⚙', accent: 'from-slate-500/20 to-slate-400/20 text-slate-700 dark:text-slate-300' };
  }
}


export function LabAssemblyWorkbench({
  lab,
  blueprint,
  lang,
  onLaunchAssembledLab,
}: LabAssemblyWorkbenchProps): JSX.Element {
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('guided');
  const [sandboxDiscipline, setSandboxDiscipline] = useState<SandboxDiscipline>(() =>
    getDefaultSandboxDiscipline(lab.domain),
  );

  useEffect(() => {
    setSandboxDiscipline(getDefaultSandboxDiscipline(lab.domain));
  }, [lab.id, lab.domain]);

  // ==================== GUIDED ASSEMBLY STATE ====================
  const [placedBySlot, setPlacedBySlot] = useState<Record<string, AssemblyPart>>({});
  const [connectedIds, setConnectedIds] = useState<string[]>([]);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [wireStartSlotId, setWireStartSlotId] = useState<string | null>(null);
  const [highlightedSlotId, setHighlightedSlotId] = useState<string | null>(null);
  const [dragOverSlotId, setDragOverSlotId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackBanner | null>(null);
  const celebratedRef = useRef(false);

  // Reset guided state when switching to a different lab blueprint
  useEffect(() => {
    setPlacedBySlot({});
    setConnectedIds([]);
    setSelectedPartId(null);
    setWireStartSlotId(null);
    setHighlightedSlotId(null);
    setDragOverSlotId(null);
    setFeedback(null);
    celebratedRef.current = false;
  }, [blueprint.labId]);

  const shuffledParts = useMemo(
    () => shufflePartsDeterministic(blueprint.parts, blueprint.labId),
    [blueprint.parts, blueprint.labId],
  );

  const placedPartIds = useMemo(
    () => new Set(Object.values(placedBySlot).map((p) => p.id)),
    [placedBySlot],
  );

  const slotMap = useMemo(() => {
    const map = new Map<string, AssemblySlot>();
    for (const s of blueprint.slots) map.set(s.id, s);
    return map;
  }, [blueprint.slots]);

  const placedCount = Object.keys(placedBySlot).length;
  const totalSlots = blueprint.slots.length;
  const connectedCount = connectedIds.length;
  const totalConnections = blueprint.connections.length;
  const allPartsPlaced = placedCount === totalSlots && totalSlots > 0;
  const isComplete = allPartsPlaced && connectedCount === totalConnections;
  const progressPct = Math.round(
    ((placedCount + connectedCount) / Math.max(totalSlots + totalConnections, 1)) * 100,
  );

  useEffect(() => {
    if (isComplete && !celebratedRef.current) {
      celebratedRef.current = true;
      playVictory();
    }
  }, [isComplete]);

  const findConnectionBetween = useCallback(
    (slotA: string, slotB: string): AssemblyConnection | undefined =>
      blueprint.connections.find(
        (c) =>
          (c.fromSlotId === slotA && c.toSlotId === slotB) ||
          (c.fromSlotId === slotB && c.toSlotId === slotA),
      ),
    [blueprint.connections],
  );

  const attemptPlacePart = useCallback(
    (part: AssemblyPart, slot: AssemblySlot) => {
      if (placedBySlot[slot.id]) {
        setFeedback({
          tone: 'info',
          title: isAr ? 'هذا الموضع ممتلئ بالفعل' : 'Cet emplacement est déjà occupé',
          detail: isAr
            ? `العنصر « ${placedBySlot[slot.id].label.ar} » مركّب هنا. انقر عليه للربط بالأسلاك.`
            : `Le composant « ${placedBySlot[slot.id].label.fr} » est déjà en place. Cliquez dessus pour câbler.`,
        });
        return;
      }

      if (part.isDistractor) {
        playError();
        setFeedback({
          tone: 'error',
          title: isAr
            ? `انتبه ! « ${part.label.ar} » عنصر دخيل غير مناسب`
            : `Attention ! « ${part.label.fr} » est un élément piège`,
          detail:
            part.distractorHint?.[lang] ??
            (isAr
              ? 'هذا الجهاز لا يوافق البروتوكول التجريبي لهذا الدرس. اختر مكوناً آخر من صندوق الأدوات.'
              : 'Cet appareil ne convient pas au protocole expérimental de ce TP. Choisissez un autre composant.'),
        });
        return;
      }

      if (slot.acceptedPartId !== part.id) {
        playError();
        setHighlightedSlotId(slot.id);
        setFeedback({
          tone: 'warning',
          title: isAr
            ? `موضع غير مطابق لـ « ${part.label.ar} »`
            : `Emplacement inadapté pour « ${part.label.fr} »`,
          detail: isAr
            ? `الدور المطلوب في « ${slot.label.ar} » : ${slot.role.ar}`
            : `Rôle attendu pour « ${slot.label.fr} » : ${slot.role.fr}`,
        });
        return;
      }

      // Correct placement!
      playSuccess();
      setPlacedBySlot((prev) => ({ ...prev, [slot.id]: part }));
      setSelectedPartId(null);
      setHighlightedSlotId(null);
      setFeedback({
        tone: 'success',
        title: isAr ? `أحسنت ! تم تركيب ${part.label.ar}` : `Bien joué ! ${part.label.fr} installé`,
        detail: slot.role[lang],
      });
    },
    [isAr, lang, placedBySlot],
  );

  const handleSlotClick = useCallback(
    (slot: AssemblySlot) => {
      // Step 1: If a toolbox part is currently selected, try to place it here
      if (selectedPartId) {
        const part = blueprint.parts.find((p) => p.id === selectedPartId);
        if (part) {
          attemptPlacePart(part, slot);
          return;
        }
      }

      // Step 2: If slot is empty and no part selected, hint its role
      if (!placedBySlot[slot.id]) {
        playClick();
        setHighlightedSlotId(slot.id);
        setFeedback({
          tone: 'info',
          title: isAr ? `الموضع : ${slot.label.ar}` : `Emplacement : ${slot.label.fr}`,
          detail: isAr
            ? `${slot.role.ar} — اختر الجهاز المناسب من صندوق الأدوات ثم انقر هنا أو اسحبه.`
            : `${slot.role.fr} — Sélectionnez le composant adapté dans la boîte à matériel puis cliquez ou déposez-le ici.`,
        });
        return;
      }

      // Step 3: Wiring mode between placed slots
      if (!wireStartSlotId) {
        playClick();
        setWireStartSlotId(slot.id);
        setHighlightedSlotId(slot.id);
        setFeedback({
          tone: 'info',
          title: isAr
            ? `نقطة بداية الربط : ${slot.label.ar}`
            : `Départ de connexion : ${slot.label.fr}`,
          detail: isAr
            ? 'انقر الآن على موضع مُركّب آخر لإتمام الوصلة بينهما.'
            : 'Cliquez maintenant sur un second emplacement déjà monté pour relier les deux éléments.',
        });
        return;
      }

      if (wireStartSlotId === slot.id) {
        playClick();
        setWireStartSlotId(null);
        setHighlightedSlotId(null);
        return;
      }

      const conn = findConnectionBetween(wireStartSlotId, slot.id);
      if (!conn) {
        playError();
        const startSlot = slotMap.get(wireStartSlotId);
        setFeedback({
          tone: 'warning',
          title: isAr ? 'هذه الوصلة غير مطلوبة في هذا التركيب' : 'Connexion non attendue entre ces deux bornes',
          detail: isAr
            ? `لا توجد وصلة مباشرة بين « ${startSlot?.label.ar ?? ''} » و « ${slot.label.ar} ». جرّب توصيل عنصرين متجاورين أو استخدم زر المساعدة.`
            : `Aucune liaison directe attendue entre « ${startSlot?.label.fr ?? ''} » et « ${slot.label.fr} ». Essayez deux éléments voisins ou cliquez sur l’indice.`,
        });
        setWireStartSlotId(null);
        setHighlightedSlotId(null);
        return;
      }

      if (connectedIds.includes(conn.id)) {
        playClick();
        setFeedback({
          tone: 'info',
          title: isAr ? 'هذه الوصلة مُنجزة بالفعل' : 'Cette connexion est déjà réalisée',
          detail: conn.label?.[lang] ?? (isAr ? 'اختر عنصرين آخرين للربط.' : 'Reliez une autre paire de composants.'),
        });
        setWireStartSlotId(null);
        setHighlightedSlotId(null);
        return;
      }

      playSuccess();
      setConnectedIds((prev) => [...prev, conn.id]);
      setWireStartSlotId(null);
      setHighlightedSlotId(null);
      const style = getConnectionStyle(conn.kind);
      setFeedback({
        tone: 'success',
        title: isAr
          ? `تم الربط بنجاح (${style.labelAr})`
          : `Connexion réussie (${style.labelFr})`,
        detail:
          conn.label?.[lang] ??
          (isAr ? 'واصل ربط بقية العناصر لإكمال التركيب.' : 'Poursuivez le câblage pour finaliser le montage.'),
      });
    },
    [
      attemptPlacePart,
      blueprint.parts,
      connectedIds,
      findConnectionBetween,
      isAr,
      lang,
      placedBySlot,
      selectedPartId,
      slotMap,
      wireStartSlotId,
    ],
  );

  const handleGuidedHint = useCallback(() => {
    playClick();
    // 1. Check for next unplaced slot
    const nextSlot = blueprint.slots.find((s) => !placedBySlot[s.id]);
    if (nextSlot) {
      const targetPart = blueprint.parts.find((p) => p.id === nextSlot.acceptedPartId);
      setHighlightedSlotId(nextSlot.id);
      if (targetPart) setSelectedPartId(targetPart.id);
      setWireStartSlotId(null);
      setFeedback({
        tone: 'info',
        title: isAr ? 'تلميح الخطوة التالية' : 'Indice — Étape suivante',
        detail: isAr
          ? `ركّب « ${targetPart?.label.ar ?? ''} » في الموضع « ${nextSlot.label.ar} » (${nextSlot.role.ar}).`
          : `Placez « ${targetPart?.label.fr ?? ''} » sur « ${nextSlot.label.fr} » (${nextSlot.role.fr}).`,
      });
      return;
    }

    // 2. Otherwise hint next unwired connection
    const nextConn = blueprint.connections.find((c) => !connectedIds.includes(c.id));
    if (nextConn) {
      const from = slotMap.get(nextConn.fromSlotId);
      const to = slotMap.get(nextConn.toSlotId);
      setHighlightedSlotId(nextConn.fromSlotId);
      setWireStartSlotId(nextConn.fromSlotId);
      setSelectedPartId(null);
      setFeedback({
        tone: 'info',
        title: isAr ? 'تلميح الربط التالي' : 'Indice — Connexion suivante',
        detail: isAr
          ? `اربط « ${from?.label.ar ?? ''} » مع « ${to?.label.ar ?? ''} »${nextConn.label ? ` (${nextConn.label.ar})` : ''}.`
          : `Reliez « ${from?.label.fr ?? ''} » à « ${to?.label.fr ?? ''} »${nextConn.label ? ` (${nextConn.label.fr})` : ''}.`,
      });
    }
  }, [blueprint.connections, blueprint.parts, blueprint.slots, connectedIds, isAr, placedBySlot, slotMap]);

  const handleAutoWireNext = useCallback(() => {
    const nextReadyConn = blueprint.connections.find(
      (c) =>
        !connectedIds.includes(c.id) &&
        Boolean(placedBySlot[c.fromSlotId]) &&
        Boolean(placedBySlot[c.toSlotId]),
    );

    if (!nextReadyConn) {
      playClick();
      const missingSlot = blueprint.slots.find((s) => !placedBySlot[s.id]);
      if (missingSlot) {
        setHighlightedSlotId(missingSlot.id);
        setFeedback({
          tone: 'warning',
          title: isAr ? 'ركّب الأجهزة أولاً قبل الربط' : 'Placez d’abord les composants à relier',
          detail: isAr
            ? `الموضع « ${missingSlot.label.ar} » ما زال فارغاً.`
            : `L’emplacement « ${missingSlot.label.fr} » doit encore recevoir son composant.`,
        });
      }
      return;
    }

    playSuccess();
    setConnectedIds((prev) => [...prev, nextReadyConn.id]);
    setWireStartSlotId(null);
    setHighlightedSlotId(null);
    const from = slotMap.get(nextReadyConn.fromSlotId);
    const to = slotMap.get(nextReadyConn.toSlotId);
    setFeedback({
      tone: 'success',
      title: isAr ? 'تم الربط التلقائي للخطوة التالية' : 'Étape de câblage reliée automatiquement',
      detail: isAr
        ? `${from?.label.ar ?? ''} ⟷ ${to?.label.ar ?? ''}`
        : `${from?.label.fr ?? ''} ⟷ ${to?.label.fr ?? ''}`,
    });
  }, [blueprint.connections, blueprint.slots, connectedIds, isAr, placedBySlot, slotMap]);

  const handleResetGuided = useCallback(() => {
    playClick();
    setPlacedBySlot({});
    setConnectedIds([]);
    setSelectedPartId(null);
    setWireStartSlotId(null);
    setHighlightedSlotId(null);
    setFeedback(null);
    celebratedRef.current = false;
  }, []);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex h-full w-full flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#070b16] dark:text-slate-100"
    >
      {/* ==================== TOP SUB-TABS & HEADER ==================== */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 py-2 backdrop-blur dark:border-slate-800 dark:bg-[#0b1020]/95">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sm">
            <Wrench className="h-3.5 w-3.5" />
          </span>
          <div className="leading-tight">
            <div className="text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {isAr ? 'ورشة التركيب التجريبي' : 'Atelier de Montage Expérimental'}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {lab.title[lang]}
            </div>
          </div>
        </div>

        {/* Clean 2-tab switcher */}
        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 dark:border-slate-700/80 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              playClick();
              setActiveTab('guided');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'guided'
                ? 'bg-white text-sky-700 shadow-sm dark:bg-sky-500/20 dark:text-sky-200 dark:shadow-none'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" />
            {isAr ? 'تركيب هذه التجربة' : 'Monter ce TP (Guidé)'}
          </button>
          <button
            type="button"
            onClick={() => {
              playClick();
              setActiveTab('sandbox');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'sandbox'
                ? 'bg-white text-emerald-700 shadow-sm dark:bg-emerald-500/20 dark:text-emerald-200 dark:shadow-none'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            {isAr ? 'المختبر الحر' : 'Laboratoire libre'}
          </button>
        </div>
      </div>

      {/* ==================== TAB 1: GUIDED ASSEMBLY ==================== */}
      {activeTab === 'guided' ? (
        <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-3">
          {/* Progress & Controls Bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-[min(100%,18rem)] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {blueprint.title[lang]}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-sky-800 dark:bg-sky-500/20 dark:text-sky-200">
                    {isAr ? `المكونات ${placedCount}/${totalSlots}` : `Composants ${placedCount}/${totalSlots}`}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-200">
                    {isAr ? `الوصلات ${connectedCount}/${totalConnections}` : `Connexions ${connectedCount}/${totalConnections}`}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  {blueprint.instruction[lang]}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleGuidedHint}
                  disabled={isComplete}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-40 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  {isAr ? 'تلميح' : 'Indice'}
                </button>
                <button
                  type="button"
                  onClick={handleAutoWireNext}
                  disabled={isComplete}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-100 disabled:opacity-40 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25"
                  title={
                    isAr
                      ? 'ربط الوصلة التالية تلقائياً عند الحاجة'
                      : 'Relier automatiquement la prochaine étape de câblage'
                  }
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {isAr ? 'ربط الخطوة التالية' : 'Relier l’étape suivante'}
                </button>
                <button
                  type="button"
                  onClick={handleResetGuided}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {isAr ? 'إعادة' : 'Réinitialiser'}
                </button>
              </div>
            </div>

            {/* Smooth progress bar + safety tip */}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isComplete
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                      : 'bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-400'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span>{blueprint.safetyTip[lang]}</span>
              </div>
            </div>
          </div>

          {/* Completion Celebration Banner */}
          {isComplete && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-emerald-400/70 bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 p-3 shadow-md dark:border-emerald-500/60 dark:from-emerald-950/70 dark:via-teal-950/50 dark:to-sky-950/60">
              <div className="flex items-start gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-sm">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                    {isAr ? 'ممتاز ! التركيب التجريبي مكتمل وصحيح 100%' : 'Bravo ! Montage complet et vérifié'}
                  </div>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300">
                    {blueprint.successMessage[lang]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  playSuccess();
                  onLaunchAssembledLab();
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-500 active:scale-[0.98]"
              >
                <CheckCircle2 className="h-4 w-4" />
                {isAr ? '✅ تشغيل المحاكاة 3D بتركيبي' : '✅ Lancer la simulation 3D avec mon montage'}
                <Play className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Non-blocking Pedagogical Coaching Banner */}
          {feedback && !isComplete && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                feedback.tone === 'error'
                  ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200'
                  : feedback.tone === 'warning'
                    ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200'
                    : feedback.tone === 'success'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-200'
                      : 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-500/40 dark:bg-sky-950/40 dark:text-sky-200'
              }`}
            >
              {feedback.tone === 'error' || feedback.tone === 'warning' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              ) : feedback.tone === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-bold">{feedback.title}</div>
                <div className="opacity-90">{feedback.detail}</div>
              </div>
            </div>
          )}

          {/* Main Split: Live 3D Preview + Interactive 2D Wiring Board */}
          <div className="grid min-h-[340px] shrink-0 grid-cols-1 lg:flex-1 gap-3 lg:grid-cols-2">
            {/* Live 3D Workbench */}
            <div className="relative flex min-h-[260px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-900 shadow-sm dark:border-slate-800">
              <div className="h-full min-h-[260px] w-full flex-1">
                <Assembly3DPreview
                  blueprint={blueprint}
                  placedBySlot={placedBySlot}
                  connectedIds={connectedIds}
                  highlightedSlotId={highlightedSlotId}
                  isComplete={isComplete}
                  lang={lang}
                />
              </div>
            </div>

            {/* Interactive 2D Assembly & Wiring Board */}
            <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
              <div className="flex items-center justify-between border-b border-slate-200 px-3 py-1.5 text-[11px] dark:border-slate-800">
                <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                  <Cable className="h-3.5 w-3.5 text-sky-500" />
                  {isAr ? 'لوحة التركيب والتوصيل التفاعلية' : 'Schéma interactif — Placement & Câblage'}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {selectedPartId
                    ? isAr
                      ? 'انقر على الموضع المناسب للتركيب'
                      : 'Cliquez sur un emplacement pour placer'
                    : wireStartSlotId
                      ? isAr
                        ? 'انقر على موضع ثانٍ لإتمام الوصلة'
                        : 'Cliquez sur une 2ᵉ borne pour relier'
                      : allPartsPlaced
                        ? isAr
                          ? 'انقر على جهازين متجاورين للربط بينهما'
                          : 'Cliquez sur 2 composants pour les relier'
                        : isAr
                          ? 'اسحب أو اختر جهازاً من الأسفل'
                          : 'Glissez ou sélectionnez un composant ci-dessous'}
                </div>
              </div>

              {/* 2D Schematic Canvas */}
              <div
                className="relative min-h-[260px] flex-1 select-none overflow-hidden bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px] dark:bg-[radial-gradient(#1e293b_1px,transparent_1px)]"
              >
                {/* SVG Wires / Rays / Tubes Layer */}
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  {blueprint.connections.map((conn, idx) => {
                    const from = slotMap.get(conn.fromSlotId);
                    const to = slotMap.get(conn.toSlotId);
                    if (!from || !to) return null;
                    const isWired = connectedIds.includes(conn.id);
                    const bothPlaced = Boolean(placedBySlot[from.id] && placedBySlot[to.id]);
                    const style = getConnectionStyle(conn.kind);
                    const bend = idx % 2 === 0 ? 5.5 : -5.5;
                    const d = buildCurvedPath(from.x, from.y, to.x, to.y, bend);

                    if (!isWired && !bothPlaced) return null;

                    return (
                      <g key={conn.id}>
                        {isWired ? (
                          <>
                            <path
                              d={d}
                              fill="none"
                              stroke={style.stroke}
                              strokeOpacity={0.22}
                              strokeWidth={style.strokeWidth * 2.4}
                              strokeLinecap="round"
                            />
                            <path
                              d={d}
                              fill="none"
                              stroke={style.stroke}
                              strokeWidth={style.strokeWidth}
                              strokeDasharray={style.dasharray}
                              strokeLinecap="round"
                            />
                          </>
                        ) : (
                          <path
                            d={d}
                            fill="none"
                            stroke="#94a3b8"
                            strokeOpacity={0.45}
                            strokeWidth={0.75}
                            strokeDasharray="1.8 1.8"
                            strokeLinecap="round"
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>

                {/* Interactive Slots */}
                {blueprint.slots.map((slot) => {
                  const placedPart = placedBySlot[slot.id];
                  const isHighlighted = highlightedSlotId === slot.id;
                  const isWireStart = wireStartSlotId === slot.id;
                  const isDragTarget = dragOverSlotId === slot.id;
                  const badge = placedPart ? getKindBadge(placedPart.kind) : null;

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => handleSlotClick(slot)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverSlotId(slot.id);
                      }}
                      onDragLeave={() => setDragOverSlotId((cur) => (cur === slot.id ? null : cur))}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverSlotId(null);
                        const partId = e.dataTransfer.getData('text/plain');
                        const part = blueprint.parts.find((p) => p.id === partId);
                        if (part) attemptPlacePart(part, slot);
                      }}
                      style={{
                        left: `${slot.x}%`,
                        top: `${slot.y}%`,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className={`absolute z-10 flex min-w-[96px] max-w-[138px] flex-col items-center rounded-xl border-2 px-2 py-1.5 text-center shadow-sm transition-all ${
                        isWireStart
                          ? 'scale-105 border-amber-400 bg-amber-50 ring-4 ring-amber-400/30 dark:border-amber-400 dark:bg-amber-950/70'
                          : isDragTarget
                            ? 'scale-105 border-sky-500 bg-sky-50 ring-4 ring-sky-400/30 dark:bg-sky-950/70'
                            : placedPart
                              ? 'border-emerald-400/80 bg-white/95 hover:border-sky-400 dark:border-emerald-500/60 dark:bg-slate-800/95 dark:hover:border-sky-400'
                              : isHighlighted
                                ? 'animate-pulse border-amber-400 bg-amber-50/90 ring-4 ring-amber-400/25 dark:bg-amber-950/60'
                                : 'border-dashed border-sky-400/70 bg-white/80 hover:border-sky-500 hover:bg-sky-50/80 dark:border-sky-500/50 dark:bg-slate-900/80 dark:hover:bg-slate-800/90'
                      }`}
                    >
                      {placedPart && badge ? (
                        <>
                          <div className="flex items-center gap-1">
                            <span
                              className={`inline-flex h-5 w-5 items-center justify-center rounded-md bg-gradient-to-br text-[11px] font-bold ${badge.accent}`}
                            >
                              {placedPart.symbol ?? badge.glyph}
                            </span>
                            <Check className="h-3 w-3 text-emerald-500" />
                          </div>
                          <span className="mt-0.5 line-clamp-1 text-[10px] font-bold text-slate-900 dark:text-slate-100">
                            {placedPart.label[lang]}
                          </span>
                          {placedPart.spec && (
                            <span className="font-mono text-[9px] text-slate-500 dark:text-slate-400">
                              {placedPart.spec}
                            </span>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300">
                            {slot.label[lang]}
                          </span>
                          <span className="mt-0.5 text-[9px] text-slate-500 dark:text-slate-400">
                            {isAr ? 'ضع الجهاز هنا' : 'Déposer ici'}
                          </span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Boîte à matériel (Toolbox) */}
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                <Wrench className="h-3.5 w-3.5 text-sky-500" />
                {isAr ? 'صندوق المعدات (انقر أو اسحب نحو الموضع المناسب)' : 'Boîte à matériel (cliquez ou glissez sur la paillasse)'}
              </div>
              {selectedPartId && (
                <button
                  type="button"
                  onClick={() => setSelectedPartId(null)}
                  className="text-[11px] font-medium text-slate-500 underline hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  {isAr ? 'إلغاء الاختيار' : 'Annuler la sélection'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {shuffledParts.map((part) => {
                const isPlaced = placedPartIds.has(part.id);
                const isSelected = selectedPartId === part.id;
                const badge = getKindBadge(part.kind);

                return (
                  <button
                    key={part.id}
                    type="button"
                    draggable={!isPlaced}
                    disabled={isPlaced}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', part.id);
                      setSelectedPartId(part.id);
                    }}
                    onClick={() => {
                      if (isPlaced) return;
                      playClick();
                      setWireStartSlotId(null);
                      setSelectedPartId((cur) => (cur === part.id ? null : part.id));
                    }}
                    className={`group flex items-center gap-2 rounded-xl border p-2 text-start transition ${
                      isPlaced
                        ? 'cursor-default border-emerald-300/60 bg-emerald-50/60 opacity-65 dark:border-emerald-500/30 dark:bg-emerald-950/25'
                        : isSelected
                          ? 'border-sky-500 bg-sky-50 ring-2 ring-sky-400/40 dark:border-sky-400 dark:bg-sky-950/50'
                          : 'cursor-grab border-slate-200 bg-slate-50/80 hover:border-sky-300 hover:bg-white active:cursor-grabbing dark:border-slate-700/80 dark:bg-slate-800/70 dark:hover:border-sky-500/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-xs font-bold ${badge.accent}`}
                    >
                      {part.symbol ?? badge.glyph}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-bold text-slate-900 dark:text-slate-100">
                        {part.label[lang]}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                        {isPlaced ? (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                            <Check className="h-3 w-3" />
                            {isAr ? 'مُركّب' : 'Placé'}
                          </span>
                        ) : (
                          <span className="truncate font-mono">{part.spec ?? ''}</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      {/* Kept mounted so the student's circuit survives a visit to the guided tab */}
      <div className={activeTab === 'sandbox' ? 'flex min-h-0 flex-1 flex-col' : 'hidden'}>
        <FreeSandbox
          lang={lang}
          discipline={sandboxDiscipline}
          onDisciplineChange={setSandboxDiscipline}
        />
      </div>
    </div>
  );
}
