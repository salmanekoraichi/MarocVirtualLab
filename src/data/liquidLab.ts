import type { BilingualText } from '../types/lab';
import { CHEM_REAGENTS, ChemistrySandboxResult, solveChemistrySandbox } from './sandboxOpticsChemEngine';

// ============================================================================
// A. LIQUID IDENTITY CARDS (approximate values at 20 °C)
// ============================================================================

export type LiquidId =
  | 'h2o'
  | 'oil'
  | 'ethanol'
  | 'glycerol'
  | 'honey'
  | 'hcl'
  | 'naoh'
  | 'ch3cooh'
  | 'cuso4'
  | 'fecl3'
  | 'agno3'
  | 'nacl'
  | 'bbt'
  | 'caco3';

export interface Liquid {
  id: LiquidId;
  name: BilingualText;
  formula: string;
  colorHex: string;
  /** 0 = colourless, 1 = strongly coloured */
  tint: number;
  /** g/mL */
  density: number;
  /** mPa·s */
  viscosity: number;
  /** Refractive index: how much a rod looks bent in it */
  ior: number;
  mixesWithWater: boolean;
  /** Food colouring used in the density tower, where clear liquids would be hard to tell apart */
  towerColorHex?: string;
  dose: number;
  unit: 'mL' | 'g';
  hint: BilingualText;
  care: BilingualText;
}

const reagent = (id: LiquidId) => {
  const found = CHEM_REAGENTS.find((r) => r.id === id);
  if (!found) throw new Error(`Unknown reagent ${id}`);
  return { id, name: found.name, formula: found.formula, colorHex: found.colorHex, unit: found.unit };
};

const WATERY = { viscosity: 1, ior: 1.334, mixesWithWater: true, dose: 10 };

export const LIQUIDS: Liquid[] = [
  {
    ...reagent('h2o'),
    ...WATERY,
    tint: 0.05,
    density: 1,
    ior: 1.333,
    towerColorHex: '#3b82f6',
    hint: {
      fr: 'Le solvant de référence : 1 mL pèse 1 g, et on compare tous les autres liquides à elle.',
      ar: 'المذيب المرجعي: كتلة 1 mL منه هي 1 g، ونقارن به جميع السوائل الأخرى.',
    },
    care: { fr: 'Sans danger.', ar: 'غير خطير.' },
  },
  {
    id: 'oil',
    name: { fr: 'Huile végétale', ar: 'زيت نباتي' },
    formula: 'Triglycérides',
    colorHex: '#e3b341',
    tint: 0.75,
    density: 0.92,
    viscosity: 70,
    ior: 1.47,
    mixesWithWater: false,
    dose: 20,
    unit: 'mL',
    hint: {
      fr: 'Elle ne se mélange pas à l’eau et flotte dessus, car elle est moins dense.',
      ar: 'لا يمتزج مع الماء ويطفو فوقه لأن كثافته أصغر.',
    },
    care: {
      fr: 'Ne jamais verser d’eau sur de l’huile en feu.',
      ar: 'لا تسكب الماء أبداً على زيت مشتعل.',
    },
  },
  {
    id: 'ethanol',
    name: { fr: 'Éthanol (alcool)', ar: 'الإيثانول (كحول)' },
    formula: 'C₂H₅OH',
    colorHex: '#eef2ff',
    tint: 0.04,
    density: 0.79,
    viscosity: 1.2,
    ior: 1.361,
    mixesWithWater: true,
    towerColorHex: '#ec4899',
    dose: 20,
    unit: 'mL',
    hint: {
      fr: 'Très fluide et plus léger que l’huile. Il se mélange à l’eau et bout à 78 °C.',
      ar: 'سائل جداً وأخف من الزيت. يمتزج مع الماء ويغلي عند 78 °C.',
    },
    care: {
      fr: 'Très inflammable : jamais près d’une flamme.',
      ar: 'شديد الاشتعال: أبعده دائماً عن اللهب.',
    },
  },
  {
    id: 'glycerol',
    name: { fr: 'Glycérol', ar: 'الغليسيرول' },
    formula: 'C₃H₈O₃',
    colorHex: '#f8fafc',
    tint: 0.05,
    density: 1.26,
    viscosity: 1400,
    ior: 1.473,
    mixesWithWater: true,
    towerColorHex: '#10b981',
    dose: 20,
    unit: 'mL',
    hint: {
      fr: 'Transparent comme l’eau, mais environ 1400 fois plus visqueux. On le trouve dans les savons et les crèmes.',
      ar: 'شفاف كالماء لكنه ألزج منه بحوالي 1400 مرة. نجده في الصابون والكريمات.',
    },
    care: { fr: 'Peu dangereux, mais il rend le sol glissant.', ar: 'قليل الخطورة، لكنه يجعل الأرض زلقة.' },
  },
  {
    id: 'honey',
    name: { fr: 'Miel', ar: 'العسل' },
    formula: 'Sucres + eau',
    colorHex: '#d97706',
    tint: 0.95,
    density: 1.42,
    viscosity: 10000,
    ior: 1.5,
    mixesWithWater: true,
    dose: 20,
    unit: 'mL',
    hint: {
      fr: 'Le plus lourd et le plus visqueux ici : il coule en fil épais et tombe au fond.',
      ar: 'الأثقل والألزج هنا: ينساب كخيط سميك وينزل إلى القعر.',
    },
    care: {
      fr: 'Sans danger, mais on ne goûte jamais rien au laboratoire.',
      ar: 'غير خطير، لكن لا نتذوق أي شيء في المختبر.',
    },
  },
  {
    ...reagent('hcl'),
    ...WATERY,
    tint: 0.03,
    density: 1,
    hint: {
      fr: 'Un acide fort : son pH vaut environ 1. Il attaque la craie en libérant du CO₂.',
      ar: 'حمض قوي: قيمة pH حوالي 1. يتفاعل مع الطبشور فيتصاعد غاز CO₂.',
    },
    care: { fr: 'Irritant : lunettes et gants.', ar: 'مهيّج: استعمل النظارات والقفازات.' },
  },
  {
    ...reagent('naoh'),
    ...WATERY,
    tint: 0.03,
    density: 1,
    hint: {
      fr: 'Une base forte : son pH vaut environ 13. Elle révèle les ions métalliques par des précipités colorés.',
      ar: 'قاعدة قوية: قيمة pH حوالي 13. تكشف الأيونات الفلزية برواسب ملونة.',
    },
    care: { fr: 'Corrosive : lunettes et gants.', ar: 'أكّالة: استعمل النظارات والقفازات.' },
  },
  {
    ...reagent('ch3cooh'),
    ...WATERY,
    tint: 0.05,
    density: 1,
    hint: {
      fr: 'L’acide du vinaigre. Acide faible : à la même concentration, son pH (2,9) est plus élevé que celui de HCl (1).',
      ar: 'حمض الخل. حمض ضعيف: عند نفس التركيز، قيمة pH له (2,9) أكبر من قيمة HCl (1).',
    },
    care: { fr: 'Odeur piquante : bien aérer.', ar: 'رائحة نفّاذة: هوِّ القاعة جيداً.' },
  },
  {
    ...reagent('cuso4'),
    ...WATERY,
    tint: 0.9,
    density: 1.01,
    hint: {
      fr: 'Sa couleur bleue vient des ions cuivre Cu²⁺. Avec la soude, il donne un précipité bleu.',
      ar: 'لونه الأزرق راجع لأيونات النحاس Cu²⁺. مع الصودا يعطي راسباً أزرق.',
    },
    care: { fr: 'Nocif pour l’eau : ne pas jeter à l’évier.', ar: 'مضر بالمياه: لا ترمه في المغسلة.' },
  },
  {
    ...reagent('fecl3'),
    ...WATERY,
    tint: 0.9,
    density: 1.01,
    hint: {
      fr: 'Sa couleur orangée vient des ions fer Fe³⁺. Avec la soude, il donne un précipité rouille.',
      ar: 'لونه البرتقالي راجع لأيونات الحديد Fe³⁺. مع الصودا يعطي راسباً بلون الصدأ.',
    },
    care: { fr: 'Tache la peau et les vêtements.', ar: 'يلطخ الجلد والملابس.' },
  },
  {
    ...reagent('agno3'),
    ...WATERY,
    tint: 0.03,
    density: 1.01,
    hint: {
      fr: 'Le détecteur d’ions chlorure Cl⁻ : il donne un précipité blanc qui noircit à la lumière.',
      ar: 'كاشف أيونات الكلورور Cl⁻: يعطي راسباً أبيض يسودّ تحت الضوء.',
    },
    care: { fr: 'Tache la peau en noir.', ar: 'يترك بقعاً سوداء على الجلد.' },
  },
  {
    ...reagent('nacl'),
    ...WATERY,
    tint: 0.03,
    density: 1,
    hint: {
      fr: 'De l’eau salée. Elle ressemble à l’eau pure, mais le nitrate d’argent révèle ses ions Cl⁻.',
      ar: 'ماء مالح. يشبه الماء الخالص، لكن نترات الفضة تكشف أيونات Cl⁻ فيه.',
    },
    care: { fr: 'Sans danger.', ar: 'غير خطير.' },
  },
  {
    ...reagent('bbt'),
    ...WATERY,
    tint: 1,
    density: 1,
    dose: 2,
    hint: {
      fr: 'Un indicateur coloré : jaune en milieu acide, vert en milieu neutre, bleu en milieu basique.',
      ar: 'كاشف ملوّن: أصفر في الوسط الحمضي، أخضر في المحايد، أزرق في القاعدي.',
    },
    care: { fr: 'Quelques gouttes suffisent.', ar: 'بضع قطرات تكفي.' },
  },
  {
    ...reagent('caco3'),
    ...WATERY,
    tint: 1,
    density: 2.7,
    dose: 5,
    hint: {
      fr: 'Un solide, le même que dans le calcaire et les coquilles d’œuf. Il pétille au contact d’un acide.',
      ar: 'مادة صلبة، نفسها الموجودة في الكلس وقشور البيض. تفور عند ملامسة حمض.',
    },
    care: {
      fr: 'Ne pas remplir le bécher : la mousse peut déborder.',
      ar: 'لا تملأ الكأس كثيراً: قد تفيض الرغوة.',
    },
  },
];

const BY_ID = Object.fromEntries(LIQUIDS.map((l) => [l.id, l])) as Record<LiquidId, Liquid>;
export const getLiquid = (id: LiquidId): Liquid => BY_ID[id];

export const TOWER_LIQUIDS: LiquidId[] = ['honey', 'glycerol', 'h2o', 'oil', 'ethanol'];
/** All colourless, so the eye alone cannot tell them apart */
export const MYSTERY_LIQUIDS: LiquidId[] = [
  'h2o',
  'hcl',
  'naoh',
  'ch3cooh',
  'nacl',
  'agno3',
  'ethanol',
  'glycerol',
];

/** mL/s leaving a fully tilted bottle: thick liquids take their time */
export function pourRate(id: LiquidId): number {
  if (id === 'bbt') return 1.5;
  if (id === 'caco3') return 5;
  const log = Math.max(0, Math.log10(getLiquid(id).viscosity));
  return 34 / (1 + 0.4 * log * log);
}

// ============================================================================
// B. LAYERS: what floats, what sinks, what mixes
// ============================================================================

export type Parts = Partial<Record<LiquidId, number>>;
/** One homogeneous layer. Layers are ordered from the bottom up. */
export interface Phase {
  parts: Parts;
}

const entries = (parts: Parts) => Object.entries(parts) as [LiquidId, number][];
export const phaseVolume = (p: Phase) => entries(p.parts).reduce((sum, [, ml]) => sum + ml, 0);

export function phaseDensity(p: Phase): number {
  const volume = phaseVolume(p);
  if (volume <= 0) return 0;
  const mean = entries(p.parts).reduce((sum, [id, ml]) => sum + getLiquid(id).density * ml, 0) / volume;
  // Water and ethanol shrink a little when mixed, which makes the mixture denser than the average
  const x = (p.parts.ethanol ?? 0) / volume;
  return p.parts.ethanol && x < 1 ? mean + 0.14 * x * (1 - x) : mean;
}

export function phaseViscosity(p: Phase): number {
  const volume = phaseVolume(p);
  if (volume <= 0) return 1;
  return Math.exp(
    entries(p.parts).reduce((sum, [id, ml]) => sum + Math.log(getLiquid(id).viscosity) * ml, 0) / volume
  );
}

export function phaseIor(p: Phase): number {
  const volume = phaseVolume(p);
  if (volume <= 0) return 1;
  return entries(p.parts).reduce((sum, [id, ml]) => sum + getLiquid(id).ior * ml, 0) / volume;
}

const THICK = 100;
const mixes = (p: Phase) => entries(p.parts).every(([id]) => getLiquid(id).mixesWithWater);

function mergeParts(a: Phase, b: Phase): Phase {
  const parts: Parts = { ...a.parts };
  for (const [id, ml] of entries(b.parts)) parts[id] = (parts[id] ?? 0) + ml;
  return { parts };
}

/** Sorts layers by density and blends neighbours that mix on contact (thick ones wait to be stirred) */
function settle(phases: Phase[]): Phase[] {
  const sorted = phases.filter((p) => phaseVolume(p) > 0).sort((a, b) => phaseDensity(b) - phaseDensity(a));
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const [a, b] = [sorted[i], sorted[i + 1]];
    if (mixes(a) && mixes(b) && phaseViscosity(a) < THICK && phaseViscosity(b) < THICK) {
      return settle([...sorted.slice(0, i), mergeParts(a, b), ...sorted.slice(i + 2)]);
    }
  }
  return sorted;
}

export function pourInto(phases: Phase[], id: LiquidId, ml: number): Phase[] {
  const same = phases.findIndex((p) => entries(p.parts).length === 1 && p.parts[id]);
  const added: Phase = { parts: { [id]: ml } };
  if (same >= 0) return settle(phases.map((p, i) => (i === same ? mergeParts(p, added) : p)));
  return settle([...phases, added]);
}

/** Stirring blends everything that can mix; oil separates again afterwards */
export function stirPhases(phases: Phase[]): Phase[] {
  const blend = phases.filter(mixes);
  const rest = phases.filter((p) => !mixes(p));
  return settle(blend.length ? [...rest, blend.reduce(mergeParts)] : rest);
}

// ============================================================================
// C. OBJECTS TO DROP (Archimedes)
// ============================================================================

export type ObjectId = 'cork' | 'candle' | 'brick' | 'egg' | 'coin';

export interface DropObject {
  id: ObjectId;
  name: BilingualText;
  density: number;
  /** Height in the 3D scene */
  size: number;
}

export const DROP_OBJECTS: DropObject[] = [
  { id: 'cork', name: { fr: 'Bouchon', ar: 'سدادة فلين' }, density: 0.24, size: 0.16 },
  { id: 'candle', name: { fr: 'Bougie', ar: 'شمعة' }, density: 0.9, size: 0.16 },
  { id: 'brick', name: { fr: 'Brique plastique', ar: 'لبنة بلاستيك' }, density: 1.05, size: 0.15 },
  { id: 'egg', name: { fr: 'Œuf', ar: 'بيضة' }, density: 1.08, size: 0.2 },
  { id: 'coin', name: { fr: 'Pièce de 1 DH', ar: 'قطعة درهم' }, density: 8.9, size: 0.05 },
];
export const getObject = (id: ObjectId) => DROP_OBJECTS.find((o) => o.id === id)!;

export interface FluidSlab {
  density: number;
  /** Thickness, in the same unit as the object's size */
  height: number;
}

/** Mean fluid density seen by an object whose bottom is at `bottom` */
export function fluidDensityAt(slabs: FluidSlab[], bottom: number, size: number): number {
  let y = 0;
  let mass = 0;
  for (const slab of slabs) {
    const overlap = Math.min(bottom + size, y + slab.height) - Math.max(bottom, y);
    if (overlap > 0) mass += overlap * slab.density;
    y += slab.height;
  }
  return mass / size;
}

/** Height at which the object comes to rest: 0 when it sinks to the bottom */
export function restingHeight(slabs: FluidSlab[], density: number, size: number): number {
  if (fluidDensityAt(slabs, 0, size) <= density) return 0;
  let low = 0;
  let high = slabs.reduce((sum, s) => sum + s.height, 0);
  for (let i = 0; i < 40; i += 1) {
    const mid = (low + high) / 2;
    if (fluidDensityAt(slabs, mid, size) > density) low = mid;
    else high = mid;
  }
  return low;
}

export type RestingPlace = 'bottom' | 'between' | 'surface';

export function restingPlace(slabs: FluidSlab[], object: DropObject): RestingPlace {
  const y = restingHeight(slabs, object.density, object.size);
  const surface = slabs.reduce((sum, s) => sum + s.height, 0);
  if (y <= 0.001) return 'bottom';
  return y + object.size < surface - 0.02 ? 'between' : 'surface';
}

// ============================================================================
// D. THE BENCH
// ============================================================================

export type BenchMode = 'mix' | 'tower' | 'mystery';
export type AccidentId = 'overflow' | 'foam' | 'fire' | 'crack';

export const CAPACITY_ML = 250;
const ROOM_TEMP = 20;
/** Effervescence above this level makes the foam run over */
const FOAM_LEVEL_ML = 190;
/** Scene height of 1 mL in the tower's measuring cylinder */
export const TOWER_ML_TO_HEIGHT = 1.9 / CAPACITY_ML;

export interface BenchState {
  mode: BenchMode;
  phases: Phase[];
  chalkG: number;
  objects: ObjectId[];
  tempC: number;
  heating: boolean;
  /** Recent gas release in mL; fades away by itself */
  fizz: number;
  stirs: number;
  accident: AccidentId | null;
  /** Ready-made examples do not count for missions */
  fromExample: boolean;
  mysteryId: LiquidId | null;
  /** How much of the mystery bottle has been poured */
  mysteryMl: number;
  guess: 'right' | 'wrong' | null;
}

export type BenchAction =
  | { type: 'mode'; mode: BenchMode; mysteryId?: LiquidId }
  | { type: 'pour'; id: LiquidId; amount: number; fromMystery?: boolean }
  | { type: 'example'; mix: Parts }
  | { type: 'stir' }
  | { type: 'empty' }
  | { type: 'heat'; on: boolean }
  | { type: 'tick'; seconds: number }
  | { type: 'drop'; object: ObjectId }
  | { type: 'takeOut' }
  | { type: 'guess'; id: LiquidId }
  | { type: 'dismissAccident' };

const EMPTY_BENCH = {
  phases: [] as Phase[],
  chalkG: 0,
  objects: [] as ObjectId[],
  tempC: ROOM_TEMP,
  heating: false,
  fizz: 0,
  accident: null,
  fromExample: false,
};

export function createBench(mode: BenchMode = 'mix', mysteryId: LiquidId | null = null): BenchState {
  return { ...EMPTY_BENCH, mode, stirs: 0, mysteryId, mysteryMl: 0, guess: null };
}

export const benchVolume = (s: BenchState) => s.phases.reduce((sum, p) => sum + phaseVolume(p), 0);

const WATER_BASED = new Set<LiquidId>([
  'h2o',
  'hcl',
  'naoh',
  'ch3cooh',
  'cuso4',
  'fecl3',
  'agno3',
  'nacl',
  'bbt',
]);

/** pH, reactions and colours of the water-based layer; null when there is no water in the vessel */
export function solveBench(s: BenchState): ChemistrySandboxResult | null {
  const amounts: Record<string, number> = { caco3: s.chalkG };
  let hasWater = false;
  for (const phase of s.phases) {
    if (!entries(phase.parts).some(([id]) => WATER_BASED.has(id))) continue;
    hasWater = true;
    for (const [id, ml] of entries(phase.parts)) {
      // Other solvents only dilute the solution
      const key = WATER_BASED.has(id) ? id : 'h2o';
      amounts[key] = (amounts[key] ?? 0) + ml;
    }
  }
  return hasWater ? solveChemistrySandbox(amounts) : null;
}

export function boilingPoint(s: BenchState): number {
  const volume = benchVolume(s);
  const ethanol = s.phases.reduce((sum, p) => sum + (p.parts.ethanol ?? 0), 0);
  return volume > 0 && ethanol / volume > 0.5 ? 78 : 100;
}
export const isBoiling = (s: BenchState) =>
  s.heating && benchVolume(s) > 0 && s.tempC >= boilingPoint(s) - 0.5;

const canIgnite = (s: BenchState) =>
  s.phases.some((p) => (p.parts.ethanol ?? 0) / Math.max(phaseVolume(p), 1e-9) > 0.4);

/** Anything that changed the contents: gas given off, heat of neutralization, foam, fire */
function react(before: BenchState, after: BenchState): BenchState {
  const was = solveBench(before);
  const now = solveBench(after);
  const gas = Math.max(0, (now?.gasMl ?? 0) - (was?.gasMl ?? 0));
  const neutralized = Math.max(0, (now?.neutralizedMmol ?? 0) - (was?.neutralizedMmol ?? 0));
  const volume = benchVolume(after);
  const next: BenchState = {
    ...after,
    fizz: Math.min(60, after.fizz + gas),
    tempC: after.tempC + (neutralized > 0 ? (57 * neutralized) / (4.18 * Math.max(volume, 10)) : 0),
  };
  if (next.accident) return next;
  if (next.fizz > 10 && volume > FOAM_LEVEL_ML) return { ...next, accident: 'foam' };
  if (next.heating && canIgnite(next)) return { ...next, accident: 'fire' };
  return next;
}

export function benchReducer(s: BenchState, a: BenchAction): BenchState {
  // An accident has to be dealt with before anything else
  if (s.accident && !['dismissAccident', 'mode', 'tick'].includes(a.type)) return s;

  switch (a.type) {
    case 'mode':
      return createBench(a.mode, a.mysteryId ?? null);

    case 'pour': {
      if (a.amount <= 0) return s;
      if (a.id === 'caco3') return react(s, { ...s, chalkG: Math.min(50, s.chalkG + a.amount) });
      const volume = benchVolume(s);
      if (volume === 0 && s.tempC > 150) {
        return { ...s, ...EMPTY_BENCH, accident: 'crack' };
      }
      const amount = Math.min(a.amount, CAPACITY_ML - volume);
      const spilled = a.amount > amount + 1e-6;
      const phases = amount > 0 ? pourInto(s.phases, a.id, amount) : s.phases;
      return react(s, {
        ...s,
        phases,
        tempC: amount > 0 ? (s.tempC * volume + ROOM_TEMP * amount) / (volume + amount) : s.tempC,
        mysteryMl: s.mysteryMl + (a.fromMystery ? amount : 0),
        accident: spilled ? 'overflow' : null,
      });
    }

    case 'example': {
      const cleared = { ...s, ...EMPTY_BENCH, mysteryMl: 0 };
      const { caco3 = 0, ...liquids } = a.mix;
      const phases = entries(liquids).reduce((acc, [id, ml]) => pourInto(acc, id, ml), [] as Phase[]);
      return react(cleared, { ...cleared, phases, chalkG: caco3, fromExample: true });
    }

    case 'stir':
      return react(s, { ...s, phases: stirPhases(s.phases), stirs: s.stirs + 1 });

    case 'empty':
      return { ...s, ...EMPTY_BENCH, mysteryMl: 0 };

    case 'heat':
      return react(s, { ...s, heating: a.on });

    case 'tick': {
      const fizz = s.fizz < 0.3 ? 0 : s.fizz * Math.exp(-a.seconds / 2.8);
      const volume = benchVolume(s);
      let tempC = s.tempC;
      if (s.heating) {
        // Time is sped up: 100 mL of water boils in about 15 s. An empty beaker heats much faster.
        const limit = volume > 0 ? boilingPoint(s) : 320;
        const rate = volume > 0 ? 2300 / (4.18 * Math.max(volume, 20)) : 45;
        tempC = Math.min(limit, tempC + rate * a.seconds);
      } else if (Math.abs(tempC - ROOM_TEMP) > 0.05) {
        tempC = ROOM_TEMP + (tempC - ROOM_TEMP) * Math.exp(-a.seconds / 30);
      } else {
        tempC = ROOM_TEMP;
      }
      return fizz === s.fizz && tempC === s.tempC ? s : { ...s, fizz, tempC };
    }

    case 'drop':
      return s.objects.includes(a.object) ? s : { ...s, objects: [...s.objects, a.object] };
    case 'takeOut':
      return { ...s, objects: [] };

    case 'guess':
      return { ...s, guess: a.id === s.mysteryId ? 'right' : 'wrong' };

    case 'dismissAccident':
      if (s.accident === 'fire') return { ...s, accident: null, heating: false, tempC: 30 };
      // The foam carried some liquid away, so the same pour does not overflow at once again
      if (s.accident === 'foam') {
        return {
          ...s,
          accident: null,
          fizz: 0,
          phases: s.phases.map((p) => ({
            parts: Object.fromEntries(entries(p.parts).map(([id, ml]) => [id, ml * 0.8])) as Parts,
          })),
        };
      }
      return { ...s, accident: null };
  }
}

export const towerSlabs = (s: BenchState): FluidSlab[] =>
  s.phases.map((p) => ({ density: phaseDensity(p), height: phaseVolume(p) * TOWER_ML_TO_HEIGHT }));

// ============================================================================
// E. WHAT THE EYE SEES: colour of each layer
// ============================================================================

const toRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export interface LayerLook {
  colorHex: string;
  /** 0 = clear, 1 = opaque */
  tint: number;
}

export function layerLook(phase: Phase, mode: BenchMode, chem: ChemistrySandboxResult | null): LayerLook {
  const volume = Math.max(phaseVolume(phase), 1e-9);
  const colours: { rgb: number[]; weight: number }[] = [];
  let tint = 0;
  const add = (hex: string, strength: number, ml: number) => {
    colours.push({ rgb: toRgb(hex), weight: ml * (0.08 + strength) });
    tint += (strength * ml) / volume;
  };

  let waterMl = 0;
  for (const [id, ml] of entries(phase.parts)) {
    const liquid = getLiquid(id);
    if (mode === 'tower') add(liquid.towerColorHex ?? liquid.colorHex, liquid.towerColorHex ? 0.7 : liquid.tint, ml);
    else if (WATER_BASED.has(id)) waterMl += ml;
    else add(liquid.colorHex, liquid.tint, ml);
  }
  if (waterMl > 0 && chem) {
    // Ions and indicators colour the whole solution, more or less strongly
    const share = (ids: LiquidId[]) => ids.reduce((sum, id) => sum + (phase.parts[id] ?? 0), 0) / volume;
    const strength = Math.min(0.9, share(['cuso4', 'fecl3']) * 1.6 + share(['bbt']) * 22);
    const coloured = chem.solutionColorHex !== CLEAR_SOLUTION;
    add(chem.solutionColorHex, coloured ? Math.max(0.18, strength) : 0.05, waterMl);
  }

  const total = colours.reduce((sum, c) => sum + c.weight, 0) || 1;
  const rgb = [0, 1, 2].map((i) => Math.round(colours.reduce((sum, c) => sum + c.rgb[i] * c.weight, 0) / total));
  return { colorHex: `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`, tint: Math.min(1, tint) };
}

const CLEAR_SOLUTION = '#e0f2fe';

// ============================================================================
// F. ACCIDENTS (safe ones)
// ============================================================================

export const ACCIDENTS: Record<AccidentId, { title: BilingualText; why: BilingualText; fix: BilingualText }> = {
  overflow: {
    title: { fr: 'Ça déborde !', ar: 'لقد فاض الإناء!' },
    why: {
      fr: 'Le récipient contient 250 mL au maximum. Au laboratoire, on le remplit au plus aux deux tiers.',
      ar: 'سعة الإناء القصوى 250 mL. في المختبر لا نملأه بأكثر من الثلثين.',
    },
    fix: { fr: 'Essuyer la paillasse', ar: 'مسح الطاولة' },
  },
  foam: {
    title: { fr: 'La mousse s’échappe !', ar: 'الرغوة تفيض!' },
    why: {
      fr: 'L’acide et la craie libèrent du CO₂. Dans un bécher trop plein, la mousse n’a plus de place.',
      ar: 'تفاعل الحمض مع الطبشور يحرر غاز CO₂. في كأس ممتلئة لا تجد الرغوة مكاناً.',
    },
    fix: { fr: 'Nettoyer la mousse', ar: 'تنظيف الرغوة' },
  },
  fire: {
    title: { fr: 'L’alcool a pris feu !', ar: 'اشتعل الكحول!' },
    why: {
      fr: 'Les vapeurs d’éthanol s’enflamment près d’un bec Bunsen. On le chauffe toujours au bain-marie, loin des flammes.',
      ar: 'أبخرة الإيثانول تشتعل قرب موقد بنزن. نسخنه دائماً في حمام مائي بعيداً عن اللهب.',
    },
    fix: { fr: 'Couvrir et couper le gaz', ar: 'تغطية الكأس وإغلاق الغاز' },
  },
  crack: {
    title: { fr: 'Le verre a éclaté !', ar: 'انكسر الزجاج!' },
    why: {
      fr: 'Un liquide froid dans un verre brûlant : le verre se contracte trop vite et casse. On ne chauffe jamais un bécher vide.',
      ar: 'سائل بارد في زجاج ساخن جداً: يتقلص الزجاج بسرعة فينكسر. لا نسخن كأساً فارغة أبداً.',
    },
    fix: { fr: 'Prendre un bécher neuf', ar: 'أخذ كأس جديدة' },
  },
};

// ============================================================================
// G. MISSIONS
// ============================================================================

export type MissionId =
  | 'blue'
  | 'rust'
  | 'white'
  | 'fizz'
  | 'neutral'
  | 'boil'
  | 'tower3'
  | 'between'
  | 'tower5'
  | 'detective';

export interface Mission {
  id: MissionId;
  mode: BenchMode;
  title: BilingualText;
  hint: BilingualText;
}

export const MISSIONS: Mission[] = [
  {
    id: 'blue',
    mode: 'mix',
    title: { fr: 'Fabriquer un précipité bleu', ar: 'تكوين راسب أزرق' },
    hint: { fr: 'Un liquide déjà bleu, et une base.', ar: 'سائل أزرق أصلاً، وقاعدة.' },
  },
  {
    id: 'rust',
    mode: 'mix',
    title: { fr: 'Fabriquer un précipité couleur rouille', ar: 'تكوين راسب بلون الصدأ' },
    hint: { fr: 'La rouille vient du fer. Ajoutez une base.', ar: 'الصدأ يأتي من الحديد. أضف قاعدة.' },
  },
  {
    id: 'white',
    mode: 'mix',
    title: { fr: 'Troubler un liquide clair en blanc', ar: 'تعكير سائل شفاف باللون الأبيض' },
    hint: { fr: 'L’argent et les ions chlorure ne s’aiment pas.', ar: 'أيونات الفضة وأيونات الكلورور لا يبقيان ذائبين معاً.' },
  },
  {
    id: 'fizz',
    mode: 'mix',
    title: { fr: 'Faire pétiller le bécher', ar: 'إحداث فوران في الكأس' },
    hint: { fr: 'Un acide attaque la craie.', ar: 'الحمض يتفاعل مع الطبشور.' },
  },
  {
    id: 'neutral',
    mode: 'mix',
    title: {
      fr: 'Atteindre un pH neutre avec un acide, une base et du BBT',
      ar: 'بلوغ وسط محايد باستعمال حمض وقاعدة وكاشف BBT',
    },
    hint: {
      fr: 'Mêmes volumes de HCl et de soude : le BBT doit devenir vert.',
      ar: 'نفس الحجم من HCl والصودا: يجب أن يصبح BBT أخضر.',
    },
  },
  {
    id: 'boil',
    mode: 'mix',
    title: { fr: 'Faire bouillir de l’eau', ar: 'غلي الماء' },
    hint: { fr: 'Versez d’abord l’eau, puis allumez le bec Bunsen.', ar: 'اسكب الماء أولاً ثم أشعل موقد بنزن.' },
  },
  {
    id: 'tower3',
    mode: 'tower',
    title: { fr: 'Empiler 3 liquides sans les mélanger', ar: 'تكديس 3 سوائل دون أن تمتزج' },
    hint: { fr: 'Essayez le miel, l’eau et l’huile.', ar: 'جرّب العسل والماء والزيت.' },
  },
  {
    id: 'between',
    mode: 'tower',
    title: { fr: 'Faire flotter un objet entre deux liquides', ar: 'جعل جسم يطفو بين سائلين' },
    hint: {
      fr: 'Plus dense que le liquide du dessus, moins dense que celui du dessous : l’œuf, le glycérol et beaucoup d’eau.',
      ar: 'أكثف من السائل العلوي وأقل كثافة من السفلي: البيضة والغليسيرول وكثير من الماء.',
    },
  },
  {
    id: 'tower5',
    mode: 'tower',
    title: { fr: 'Empiler les 5 liquides', ar: 'تكديس السوائل الخمسة' },
    hint: {
      fr: 'L’éthanol se mélange à l’eau : il faut une couche d’huile entre les deux.',
      ar: 'الإيثانول يمتزج مع الماء: يجب وضع طبقة زيت بينهما.',
    },
  },
  {
    id: 'detective',
    mode: 'mystery',
    title: { fr: 'Identifier le liquide mystère', ar: 'التعرف على السائل المجهول' },
    hint: {
      fr: 'Regardez d’abord le pH et la masse volumique, puis testez avec le nitrate d’argent ou l’eau salée.',
      ar: 'لاحظ أولاً قيمة pH والكتلة الحجمية، ثم اختبر بنترات الفضة أو الماء المالح.',
    },
  },
];
export const getMission = (id: MissionId) => MISSIONS.find((m) => m.id === id)!;

const hasObjectBetween = (s: BenchState) =>
  s.mode === 'tower' && s.objects.some((id) => restingPlace(towerSlabs(s), getObject(id)) === 'between');

/** Missions fulfilled by what is on the bench right now */
export function completedMissions(s: BenchState): MissionId[] {
  if (s.fromExample) return [];
  if (s.mode === 'mystery') return s.guess === 'right' ? ['detective'] : [];
  if (s.mode === 'tower') {
    const done: MissionId[] = [];
    if (s.phases.length >= 3) done.push('tower3');
    if (s.phases.length >= 5) done.push('tower5');
    if (hasObjectBetween(s)) done.push('between');
    return done;
  }
  const chem = solveBench(s);
  const has = (id: string) => Boolean(chem?.reactions.some((r) => r.id === id));
  const ml = (id: LiquidId) => s.phases.reduce((sum, p) => sum + (p.parts[id] ?? 0), 0);
  const done: MissionId[] = [];
  if (has('cu-oh')) done.push('blue');
  if (has('fe-oh')) done.push('rust');
  if (has('ag-cl')) done.push('white');
  if (has('caco3-acid')) done.push('fizz');
  if (chem && ml('hcl') + ml('ch3cooh') >= 9 && ml('naoh') >= 9 && ml('bbt') > 0 && Math.abs(chem.pH - 7) <= 0.5) {
    done.push('neutral');
  }
  if (isBoiling(s) && ml('h2o') > 0) done.push('boil');
  return done;
}

// ============================================================================
// H. DISCOVERY NOTEBOOK
// ============================================================================

export type DiscoveryId =
  | 'cu-oh'
  | 'fe-oh'
  | 'ag-cl'
  | 'caco3-acid'
  | 'neutralization'
  | 'indicator'
  | 'oil-floats'
  | 'honey-sinks'
  | 'alcohol-mixes'
  | 'between'
  | 'boiling'
  | AccidentId;

export const DISCOVERIES: { id: DiscoveryId; title: BilingualText; note: BilingualText }[] = [
  {
    id: 'cu-oh',
    title: { fr: 'Hydroxyde de cuivre', ar: 'هيدروكسيد النحاس' },
    note: { fr: 'Cu²⁺ + 2 HO⁻ → Cu(OH)₂ : précipité bleu.', ar: 'Cu²⁺ + 2 HO⁻ → Cu(OH)₂: راسب أزرق.' },
  },
  {
    id: 'fe-oh',
    title: { fr: 'Hydroxyde de fer III', ar: 'هيدروكسيد الحديد III' },
    note: { fr: 'Fe³⁺ + 3 HO⁻ → Fe(OH)₃ : précipité rouille.', ar: 'Fe³⁺ + 3 HO⁻ → Fe(OH)₃: راسب بلون الصدأ.' },
  },
  {
    id: 'ag-cl',
    title: { fr: 'Chlorure d’argent', ar: 'كلورور الفضة' },
    note: { fr: 'Ag⁺ + Cl⁻ → AgCl : précipité blanc.', ar: 'Ag⁺ + Cl⁻ → AgCl: راسب أبيض.' },
  },
  {
    id: 'caco3-acid',
    title: { fr: 'Effervescence', ar: 'الفوران' },
    note: { fr: 'Un acide sur la craie libère du CO₂.', ar: 'تفاعل الحمض مع الطبشور يحرر CO₂.' },
  },
  {
    id: 'neutralization',
    title: { fr: 'Neutralisation', ar: 'المعايرة حمض-قاعدة' },
    note: { fr: 'H₃O⁺ + HO⁻ → 2 H₂O, avec un peu de chaleur.', ar: 'H₃O⁺ + HO⁻ → 2 H₂O مع انتشار قليل من الحرارة.' },
  },
  {
    id: 'indicator',
    title: { fr: 'Indicateur coloré', ar: 'الكاشف الملوّن' },
    note: { fr: 'BBT : jaune acide, vert neutre, bleu basique.', ar: 'BBT: أصفر حمضي، أخضر محايد، أزرق قاعدي.' },
  },
  {
    id: 'oil-floats',
    title: { fr: 'L’huile flotte', ar: 'الزيت يطفو' },
    note: { fr: '0,92 g/mL contre 1,00 pour l’eau.', ar: '0,92 g/mL مقابل 1,00 للماء.' },
  },
  {
    id: 'honey-sinks',
    title: { fr: 'Lourd et visqueux', ar: 'ثقيل ولزج' },
    note: {
      fr: 'Le miel et le glycérol restent sous l’eau tant qu’on ne mélange pas.',
      ar: 'يبقى العسل والغليسيرول تحت الماء ما لم نحرّك الخليط.',
    },
  },
  {
    id: 'alcohol-mixes',
    title: { fr: 'Alcool et eau', ar: 'الكحول والماء' },
    note: { fr: 'Ils se mélangent en toutes proportions.', ar: 'يمتزجان بجميع النسب.' },
  },
  {
    id: 'between',
    title: { fr: 'Entre deux eaux', ar: 'بين سائلين' },
    note: {
      fr: 'Un objet s’arrête là où les densités s’équilibrent.',
      ar: 'يتوقف الجسم حيث تتوازن الكثافات.',
    },
  },
  {
    id: 'boiling',
    title: { fr: 'Ébullition', ar: 'الغليان' },
    note: { fr: 'L’eau bout à 100 °C et n’en dépasse pas.', ar: 'يغلي الماء عند 100 °C ولا يتجاوزها.' },
  },
  ...(['overflow', 'foam', 'fire', 'crack'] as AccidentId[]).map((id) => ({
    id,
    title: ACCIDENTS[id].title,
    note: ACCIDENTS[id].why,
  })),
];

export function currentDiscoveries(s: BenchState): DiscoveryId[] {
  const found = new Set<DiscoveryId>();
  const chem = solveBench(s);
  for (const r of chem?.reactions ?? []) found.add(r.id);
  if (s.phases.some((p) => p.parts.bbt)) found.add('indicator');
  const at = (test: (p: Phase) => boolean) => s.phases.findIndex(test);
  const water = at((p) => Boolean(p.parts.h2o));
  if (water >= 0) {
    if (at((p) => Boolean(p.parts.oil)) > water) found.add('oil-floats');
    const thick = at((p) => !p.parts.h2o && Boolean(p.parts.honey || p.parts.glycerol));
    if (thick >= 0 && thick < water) found.add('honey-sinks');
    if (s.phases[water].parts.ethanol) found.add('alcohol-mixes');
  }
  if (hasObjectBetween(s)) found.add('between');
  if (isBoiling(s)) found.add('boiling');
  if (s.accident) found.add(s.accident);
  return [...found];
}

export interface Notebook {
  /** Stars per mission: 3, or 2 when the hint was opened */
  stars: Partial<Record<MissionId, number>>;
  found: DiscoveryId[];
}

const NOTEBOOK_KEY = 'maroc-virtuallab-chem-notebook';

export function loadNotebook(): Notebook {
  try {
    const saved = JSON.parse(localStorage.getItem(NOTEBOOK_KEY) ?? '{}') as Partial<Notebook>;
    return {
      stars: Object.fromEntries(
        MISSIONS.map((m) => [m.id, Number(saved.stars?.[m.id])] as const).filter(([, n]) => n >= 1 && n <= 3)
      ),
      found: DISCOVERIES.map((d) => d.id).filter((id) => Array.isArray(saved.found) && saved.found.includes(id)),
    };
  } catch {
    return { stars: {}, found: [] };
  }
}

export function saveNotebook(notebook: Notebook): void {
  try {
    localStorage.setItem(NOTEBOOK_KEY, JSON.stringify(notebook));
  } catch {
    // storage may be unavailable: the notebook then lasts as long as the page
  }
}

// ============================================================================
// I. TEACHER CHALLENGE, carried entirely by the link
// ============================================================================

export interface Challenge {
  missions: MissionId[];
  /** Same mystery bottle for the whole class */
  mysteryId: LiquidId | null;
}

/** One letter per mystery liquid, so the link does not give the answer away */
const MYSTERY_CODES = 'kqvztmxr';
export const MAX_CHALLENGE_MISSIONS = 4;

export function challengeQuery({ missions, mysteryId }: Challenge): string {
  const query = new URLSearchParams({ defi: missions.join('.') });
  const code = mysteryId ? MYSTERY_CODES[MYSTERY_LIQUIDS.indexOf(mysteryId)] : undefined;
  if (code && missions.includes('detective')) query.set('m', code);
  return query.toString();
}

export function parseChallenge(search: string): Challenge | null {
  const query = new URLSearchParams(search);
  const wanted = (query.get('defi') ?? '').split('.');
  const missions = MISSIONS.map((m) => m.id)
    .filter((id) => wanted.includes(id))
    .slice(0, MAX_CHALLENGE_MISSIONS);
  if (missions.length === 0) return null;
  const code = query.get('m');
  const index = code?.length === 1 ? MYSTERY_CODES.indexOf(code) : -1;
  return { missions, mysteryId: missions.includes('detective') && index >= 0 ? MYSTERY_LIQUIDS[index] : null };
}
