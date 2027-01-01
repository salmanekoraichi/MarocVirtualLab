import { BilingualText } from '../types/lab';

// ============================================================================
// A. FREE OPTICS BENCH SOLVER (Descartes Thin-Lens & Mirror Engine)
// ============================================================================

export interface OpticsSandboxInput {
  /** Object position along the optical bench (cm, e.g. 5..60). */
  objectX: number;
  /** Object height AB (cm, 1..6). */
  objectHeight: number;
  /** Lens or mirror center O position along the bench (cm, 20..70). */
  lensX: number;
  /** Focal length f' (cm): +5..+25 converging, -25..-5 diverging. */
  focalLengthCm: number;
  /** Screen position along the bench (cm, 40..100). */
  screenX: number;
  /** Optional spherical mirror mode instead of thin lens. */
  useMirror?: boolean;
}

export interface OpticsRayPoint {
  x: number;
  y: number;
}

export interface OpticsRayPath {
  id: 'parallel' | 'center' | 'focus';
  color: string;
  /** Solid physical light ray segments. */
  solid: OpticsRayPoint[];
  /** Optional dashed virtual backward extension. */
  virtual?: OpticsRayPoint[];
}

export type OpticsImageKind = 'real' | 'virtual' | 'at-infinity';

export interface OpticsSandboxResult {
  lensType: 'converging' | 'diverging';
  /** Algebraic object distance OA = x_obj - x_lens (cm). */
  oaCm: number;
  /** Algebraic image distance OA' (cm), or null when image is at infinity. */
  oaPrimeCm: number | null;
  /** Image position on the bench x_A' = lensX + OA' (cm), or null at infinity. */
  imageX: number | null;
  /** Image algebraic height A'B' (cm), or null at infinity. */
  imageHeight: number | null;
  /** Linear magnification gamma = A'B' / AB, or null at infinity. */
  magnification: number | null;
  /** Optical vergence C = 1 / f' (in diopters δ = m⁻¹). */
  vergenceDiopters: number;
  /** Object focal point F position on the bench (cm). */
  focusObjectX: number;
  /** Image focal point F' position on the bench (cm). */
  focusImageX: number;
  imageKind: OpticsImageKind;
  orientation: 'upright' | 'inverted' | 'none';
  /** True when a real image forms within ±2.5 cm of the screen. */
  sharpOnScreen: boolean;
  /** Distance |imageX - screenX| in cm, or null if not real. */
  screenErrorCm: number | null;
  /** 3 principal rays in bench coordinates (x: 0..100 cm, y: -10..10 cm). */
  rays: OpticsRayPath[];
  summary: BilingualText;
}

const BENCH_MIN_X = 0;
const BENCH_MAX_X = 100;

export function solveOpticsSandbox(input: OpticsSandboxInput): OpticsSandboxResult {
  const {
    objectX,
    objectHeight,
    lensX,
    focalLengthCm,
    screenX,
    useMirror = false,
  } = input;

  const safeF = Math.abs(focalLengthCm) < 0.5 ? (focalLengthCm >= 0 ? 5 : -5) : focalLengthCm;
  const lensType: 'converging' | 'diverging' = safeF > 0 ? 'converging' : 'diverging';
  const vergenceDiopters = Number((100 / safeF).toFixed(2));

  // Algebraic object position OA = x_obj - x_lens (negative when object is left of lens)
  const oaCm = objectX - lensX;
  const focusObjectX = lensX - safeF;
  const focusImageX = lensX + safeF;

  // Descartes formula:
  // Thin lens: 1/OA' - 1/OA = 1/f'  =>  1/OA' = 1/f' + 1/OA
  // Mirror:    1/OA' + 1/OA = 1/f'  =>  1/OA' = 1/f' - 1/OA
  const invOa = Math.abs(oaCm) < 1e-6 ? 0 : 1 / oaCm;
  const invOaPrime = useMirror ? 1 / safeF - invOa : 1 / safeF + invOa;

  const isAtInfinity = Math.abs(invOaPrime) < 1e-5 || Math.abs(oaCm) < 1e-6;

  let oaPrimeCm: number | null = null;
  let imageX: number | null = null;
  let magnification: number | null = null;
  let imageHeight: number | null = null;
  let imageKind: OpticsImageKind = 'at-infinity';
  let orientation: 'upright' | 'inverted' | 'none' = 'none';
  let sharpOnScreen = false;
  let screenErrorCm: number | null = null;

  if (!isAtInfinity) {
    oaPrimeCm = 1 / invOaPrime;
    imageX = lensX + oaPrimeCm;
    magnification = useMirror ? -oaPrimeCm / oaCm : oaPrimeCm / oaCm;
    imageHeight = objectHeight * magnification;

    const isReal = useMirror ? oaPrimeCm < 0 : oaPrimeCm > 0;
    imageKind = isReal ? 'real' : 'virtual';
    orientation = magnification >= 0 ? 'upright' : 'inverted';

    if (isReal) {
      screenErrorCm = Math.abs(imageX - screenX);
      sharpOnScreen = screenErrorCm <= 2.5;
    }
  }

  // Build 3 exact principal rays for SVG rendering
  const rays: OpticsRayPath[] = [];

  // Ray 1: Parallel to optical axis -> refracts through F' (or diverges from F')
  {
    const slopeAfter = (0 - objectHeight) / (focusImageX - lensX); // = -objectHeight / safeF
    const yAtRight = objectHeight + slopeAfter * (BENCH_MAX_X - lensX);
    const solid: OpticsRayPoint[] = [
      { x: objectX, y: objectHeight },
      { x: lensX, y: objectHeight },
      { x: BENCH_MAX_X, y: yAtRight },
    ];
    let virtual: OpticsRayPoint[] | undefined;
    if (imageKind === 'virtual' && imageX !== null && imageHeight !== null) {
      virtual = [
        { x: lensX, y: objectHeight },
        { x: imageX, y: imageHeight },
      ];
    }
    rays.push({ id: 'parallel', color: '#f59e0b', solid, virtual });
  }

  // Ray 2: Passes straight through optical center O (undeviated for thin lens)
  {
    const slopeCenter = Math.abs(oaCm) < 1e-6 ? 0 : (0 - objectHeight) / (lensX - objectX);
    const yAtRight = 0 + slopeCenter * (BENCH_MAX_X - lensX);
    const solid: OpticsRayPoint[] = [
      { x: objectX, y: objectHeight },
      { x: lensX, y: 0 },
      { x: BENCH_MAX_X, y: yAtRight },
    ];
    let virtual: OpticsRayPoint[] | undefined;
    if (imageKind === 'virtual' && imageX !== null && imageHeight !== null) {
      virtual = [
        { x: objectX, y: objectHeight },
        { x: imageX, y: imageHeight },
      ];
    }
    rays.push({ id: 'center', color: '#38bdf8', solid, virtual });
  }

  // Ray 3: Passes through (or aims at) object focus F -> exits parallel to optical axis
  if (Math.abs(objectX - focusObjectX) > 0.5) {
    const slopeToF = (0 - objectHeight) / (focusObjectX - objectX);
    const yAtLens = objectHeight + slopeToF * (lensX - objectX);
    const solid: OpticsRayPoint[] = [
      { x: objectX, y: objectHeight },
      { x: lensX, y: yAtLens },
      { x: BENCH_MAX_X, y: yAtLens },
    ];
    let virtual: OpticsRayPoint[] | undefined;
    if (imageKind === 'virtual' && imageX !== null && imageHeight !== null) {
      virtual = [
        { x: lensX, y: yAtLens },
        { x: Math.max(BENCH_MIN_X, imageX), y: yAtLens },
      ];
    }
    rays.push({ id: 'focus', color: '#10b981', solid, virtual });
  }

  // Bilingual diagnostic summary
  let summary: BilingualText;
  if (imageKind === 'at-infinity') {
    summary = {
      fr: "Objet placé au foyer objet F : les rayons émergent parallèles, l'image se forme à l'infini.",
      ar: 'الجسم موضوع في البؤرة الشيئية F : تنبثق الأشعة متوازية وتتكون الصورة في اللانهاية.',
    };
  } else if (imageKind === 'virtual') {
    const sizeFr = Math.abs(magnification ?? 1) > 1 ? 'agrandie (effet loupe)' : 'réduite';
    const sizeAr = Math.abs(magnification ?? 1) > 1 ? 'مكبّرة (تأثير المكبّرة)' : 'مصغّرة';
    summary = {
      fr: `Image virtuelle, droite et ${sizeFr} (non projetable sur l'écran).`,
      ar: `صورة وهمية، معتدلة و${sizeAr} (لا يمكن استقبالها على الشاشة).`,
    };
  } else if (sharpOnScreen) {
    summary = {
      fr: `Image réelle, renversée et NETTE sur l'écran (γ = ${magnification?.toFixed(2)}).`,
      ar: `صورة حقيقية، مقلوبة وواضحة على الشاشة (γ = ${magnification?.toFixed(2)}).`,
    };
  } else {
    summary = {
      fr: `Image réelle et renversée à x = ${imageX?.toFixed(1)} cm — déplacez l'écran pour la rendre nette.`,
      ar: `صورة حقيقية ومقلوبة عند x = ${imageX?.toFixed(1)} cm — حرّك الشاشة لضبط الوضوح.`,
    };
  }

  return {
    lensType,
    oaCm: Number(oaCm.toFixed(2)),
    oaPrimeCm: oaPrimeCm !== null ? Number(oaPrimeCm.toFixed(2)) : null,
    imageX: imageX !== null ? Number(imageX.toFixed(2)) : null,
    imageHeight: imageHeight !== null ? Number(imageHeight.toFixed(2)) : null,
    magnification: magnification !== null ? Number(magnification.toFixed(2)) : null,
    vergenceDiopters,
    focusObjectX: Number(focusObjectX.toFixed(2)),
    focusImageX: Number(focusImageX.toFixed(2)),
    imageKind,
    orientation,
    sharpOnScreen,
    screenErrorCm: screenErrorCm !== null ? Number(screenErrorCm.toFixed(2)) : null,
    rays,
    summary,
  };
}

// ============================================================================
// B. FREE CHEMISTRY BEAKER MIXER (Acid-Base, Precipitates, Gas & BBT)
// ============================================================================

export type ChemReagentType =
  | 'strong-acid'
  | 'strong-base'
  | 'weak-acid'
  | 'solvent'
  | 'salt'
  | 'solid'
  | 'indicator';

export interface ChemReagent {
  id: string;
  formula: string;
  name: BilingualText;
  colorHex: string;
  type: ChemReagentType;
  concentrationM: number;
  defaultDoseMl: number;
  unit: 'mL' | 'g';
}

export const CHEM_REAGENTS: ChemReagent[] = [
  {
    id: 'hcl',
    formula: 'HCl (0,1 M)',
    name: { fr: 'Acide chlorhydrique', ar: 'حمض الكلوريدريك' },
    colorHex: '#f8fafc',
    type: 'strong-acid',
    concentrationM: 0.1,
    defaultDoseMl: 10,
    unit: 'mL',
  },
  {
    id: 'naoh',
    formula: 'NaOH (0,1 M)',
    name: { fr: 'Soude (Hydroxyde de sodium)', ar: 'هيدروكسيد الصوديوم (الصودا)' },
    colorHex: '#f1f5f9',
    type: 'strong-base',
    concentrationM: 0.1,
    defaultDoseMl: 10,
    unit: 'mL',
  },
  {
    id: 'ch3cooh',
    formula: 'CH₃COOH (0,1 M)',
    name: { fr: 'Acide éthanoïque', ar: 'حمض الإيثانويك' },
    colorHex: '#fefce8',
    type: 'weak-acid',
    concentrationM: 0.1,
    defaultDoseMl: 10,
    unit: 'mL',
  },
  {
    id: 'h2o',
    formula: 'H₂O',
    name: { fr: 'Eau distillée', ar: 'ماء مقطّر' },
    colorHex: '#e0f2fe',
    type: 'solvent',
    concentrationM: 0,
    defaultDoseMl: 20,
    unit: 'mL',
  },
  {
    id: 'cuso4',
    formula: 'CuSO₄ (0,1 M)',
    name: { fr: 'Sulfate de cuivre II', ar: 'كبريتات النحاس II' },
    colorHex: '#38bdf8',
    type: 'salt',
    concentrationM: 0.1,
    defaultDoseMl: 10,
    unit: 'mL',
  },
  {
    id: 'fecl3',
    formula: 'FeCl₃ (0,1 M)',
    name: { fr: 'Chlorure de fer III', ar: 'كلورور الحديد III' },
    colorHex: '#f59e0b',
    type: 'salt',
    concentrationM: 0.1,
    defaultDoseMl: 10,
    unit: 'mL',
  },
  {
    id: 'agno3',
    formula: 'AgNO₃ (0,1 M)',
    name: { fr: "Nitrate d'argent", ar: 'نترات الفضة' },
    colorHex: '#e2e8f0',
    type: 'salt',
    concentrationM: 0.1,
    defaultDoseMl: 10,
    unit: 'mL',
  },
  {
    id: 'nacl',
    formula: 'NaCl (0,1 M)',
    name: { fr: 'Chlorure de sodium', ar: 'كلورور الصوديوم' },
    colorHex: '#f1f5f9',
    type: 'salt',
    concentrationM: 0.1,
    defaultDoseMl: 10,
    unit: 'mL',
  },
  {
    id: 'caco3',
    formula: 'CaCO₃ (s)',
    name: { fr: 'Craie (Carbonate de calcium)', ar: 'طبشور (كربونات الكالسيوم)' },
    colorHex: '#ffffff',
    type: 'solid',
    concentrationM: 0,
    defaultDoseMl: 5,
    unit: 'g',
  },
  {
    id: 'bbt',
    formula: 'BBT',
    name: { fr: 'Bleu de bromothymol', ar: 'أزرق البروموتيمول (كاشف)' },
    colorHex: '#22c55e',
    type: 'indicator',
    concentrationM: 0,
    defaultDoseMl: 2,
    unit: 'mL',
  },
];

export type ChemReactionKind = 'precipitate' | 'gas' | 'neutralization';

export interface ChemReaction {
  id: 'cu-oh' | 'fe-oh' | 'ag-cl' | 'caco3-acid' | 'neutralization';
  kind: ChemReactionKind;
  equation: string;
  observation: BilingualText;
  precipitateColorHex?: string;
}

export interface ChemistrySandboxResult {
  isEmpty: boolean;
  totalVolumeMl: number;
  pH: number;
  pHLabel: BilingualText;
  solutionColorHex: string;
  reactions: ChemReaction[];
  hasBubbles: boolean;
  precipitateColors: string[];
  /** Exothermic temperature rise ΔT (°C). */
  deltaTempC: number;
  /** CO₂ released in total, in mL at room temperature. */
  gasMl: number;
  /** Acid and base that have neutralized each other, in mmol. */
  neutralizedMmol: number;
  /** Solids formed, in mmol, same order as precipitateColors. */
  precipitateMmol: number[];
  /** Chalk the acid has not dissolved, in g. */
  chalkLeftG: number;
}

const KA_CH3COOH = 1.8e-5; // pKa = 4.745
const PKA_CH3COOH = -Math.log10(KA_CH3COOH);

export function solveChemistrySandbox(
  amountsMl: Record<string, number>,
): ChemistrySandboxResult {
  const getAmt = (id: string): number => Math.max(0, Math.min(250, amountsMl[id] ?? 0));

  const hcl = getAmt('hcl');
  const naoh = getAmt('naoh');
  const ch3cooh = getAmt('ch3cooh');
  const h2o = getAmt('h2o');
  const cuso4 = getAmt('cuso4');
  const fecl3 = getAmt('fecl3');
  const agno3 = getAmt('agno3');
  const nacl = getAmt('nacl');
  const caco3 = getAmt('caco3');
  const bbt = getAmt('bbt');

  const liquidVolumeMl = hcl + naoh + ch3cooh + h2o + cuso4 + fecl3 + agno3 + nacl + bbt;
  const totalVolumeMl = Number(liquidVolumeMl.toFixed(1));
  const isEmpty = liquidVolumeMl <= 0 && caco3 <= 0;

  if (isEmpty) {
    return {
      isEmpty: true,
      totalVolumeMl: 0,
      pH: 7.0,
      pHLabel: { fr: 'Bécher vide', ar: 'كأس فارغة' },
      solutionColorHex: '#e0f2fe',
      reactions: [],
      hasBubbles: false,
      precipitateColors: [],
      deltaTempC: 0,
      gasMl: 0,
      neutralizedMmol: 0,
      precipitateMmol: [],
      chalkLeftG: 0,
    };
  }

  // Volume in Liters (use at least 10 mL effective volume if only solid CaCO3 is added)
  const volL = Math.max(liquidVolumeMl, 10) / 1000;

  // Moles of acids & bases (0.1 M = 0.1 mol/L)
  const nHCl = (hcl / 1000) * 0.1;
  const nNaOH = (naoh / 1000) * 0.1;
  const nWeak = (ch3cooh / 1000) * 0.1;

  // 1. Acid and base neutralize first, strong acid before weak acid
  let strongLeft = nHCl;
  let weakLeft = nWeak;
  const useAcid = (n: number): number => {
    const fromStrong = Math.min(strongLeft, n);
    const fromWeak = Math.min(weakLeft, n - fromStrong);
    strongLeft -= fromStrong;
    weakLeft -= fromWeak;
    return fromStrong + fromWeak;
  };
  const neutralizedMol = useAcid(nNaOH);
  let baseLeft = nNaOH - neutralizedMol;

  // 2. Remaining base precipitates the metal ions, Fe³⁺ before Cu²⁺
  const nFe = (fecl3 / 1000) * 0.1;
  const nCu = (cuso4 / 1000) * 0.1;
  const nFeOH = Math.min(nFe, baseLeft / 3);
  baseLeft -= 3 * nFeOH;
  const nCuOH = Math.min(nCu, baseLeft / 2);
  baseLeft -= 2 * nCuOH;

  // 3. Remaining acid dissolves the chalk (100 g/mol, 2 H⁺ each)
  const nChalk = caco3 / 100;
  const nChalkUsed = useAcid(2 * nChalk) / 2;
  const chalkLeft = nChalk - nChalkUsed;

  // 4. pH of what is left
  const EPS = 1e-9;
  const acidConcentration = (ka: number, c: number): number => (-ka + Math.sqrt(ka * ka + 4 * ka * c)) / 2;
  const nAcetate = nWeak - weakLeft;
  let pH = 7.0;
  if (strongLeft > EPS) {
    pH = -Math.log10(strongLeft / volL);
  } else if (baseLeft > EPS) {
    pH = 14 + Math.log10(baseLeft / volL);
  } else if (weakLeft > EPS) {
    const pHWeak = -Math.log10(acidConcentration(KA_CH3COOH, weakLeft / volL));
    // Buffer region: Henderson-Hasselbalch
    pH = nAcetate > EPS ? Math.max(pHWeak, PKA_CH3COOH + Math.log10(nAcetate / weakLeft)) : pHWeak;
  } else if (nFe - nFeOH > EPS) {
    // Fe³⁺ and Cu²⁺ solutions are acidic by themselves
    pH = -Math.log10(acidConcentration(6.3e-3, (nFe - nFeOH) / volL));
  } else if (nCu - nCuOH > EPS) {
    pH = -Math.log10(acidConcentration(1e-8, (nCu - nCuOH) / volL));
  } else if (nAcetate > EPS && chalkLeft <= EPS) {
    // Equivalence point of CH3COOH + NaOH -> CH3COONa (weakly basic)
    pH = 14 + Math.log10(Math.sqrt((1e-14 / KA_CH3COOH) * (nAcetate / volL)));
  }

  pH = Number(Math.max(0.5, Math.min(13.5, pH)).toFixed(2));

  // Detect authentic Moroccan curriculum chemical reactions
  const reactions: ChemReaction[] = [];
  const precipitateColors: string[] = [];
  const precipitateMmol: number[] = [];

  if (nCuOH > EPS) {
    reactions.push({
      id: 'cu-oh',
      kind: 'precipitate',
      equation: 'Cu²⁺ + 2 HO⁻ → Cu(OH)₂(s)',
      observation: {
        fr: 'Précipité bleu gélatineux d’hydroxyde de cuivre II !',
        ar: 'تكون راسب أزرق هلامي من هيدروكسيد النحاس II !',
      },
      precipitateColorHex: '#2563eb',
    });
    precipitateColors.push('#2563eb');
    precipitateMmol.push(nCuOH * 1000);
  }

  if (nFeOH > EPS) {
    reactions.push({
      id: 'fe-oh',
      kind: 'precipitate',
      equation: 'Fe³⁺ + 3 HO⁻ → Fe(OH)₃(s)',
      observation: {
        fr: 'Précipité couleur rouille d’hydroxyde de fer III !',
        ar: 'تكون راسب صدئي اللون من هيدروكسيد الحديد III !',
      },
      precipitateColorHex: '#b45309',
    });
    precipitateColors.push('#b45309');
    precipitateMmol.push(nFeOH * 1000);
  }

  const nAgCl = (Math.min(agno3, nacl + hcl + 3 * fecl3) / 1000) * 0.1;
  if (nAgCl > EPS) {
    reactions.push({
      id: 'ag-cl',
      kind: 'precipitate',
      equation: 'Ag⁺ + Cl⁻ → AgCl(s)',
      observation: {
        fr: 'Précipité blanc de chlorure d’argent qui noircit à la lumière !',
        ar: 'تكون راسب أبيض من كلورور الفضة يسودّ تحت تأثير الضوء !',
      },
      precipitateColorHex: '#f8fafc',
    });
    precipitateColors.push('#f8fafc');
    precipitateMmol.push(nAgCl * 1000);
  }

  const hasBubbles = nChalkUsed > EPS;
  if (hasBubbles) {
    reactions.push({
      id: 'caco3-acid',
      kind: 'gas',
      equation: 'CaCO₃(s) + 2 H⁺ → Ca²⁺ + CO₂(g)↑ + H₂O',
      observation: {
        fr: 'Effervescence gazeuse : dégagement de dioxyde de carbone CO₂ !',
        ar: 'فوران غازي : تصاعد غاز ثنائي أكسيد الكربون CO₂ !',
      },
    });
  }

  let deltaTempC = 0;
  if (neutralizedMol > EPS) {
    // ΔH° ≈ -57 kJ/mol -> ΔT ≈ (57000 * n) / (4.18 * mass_g)
    deltaTempC = Number(Math.min(12, Math.max(0.4, (57000 * neutralizedMol) / (4.18 * Math.max(liquidVolumeMl, 10)))).toFixed(1));
    reactions.push({
      id: 'neutralization',
      kind: 'neutralization',
      equation: 'H₃O⁺ + HO⁻ → 2 H₂O',
      observation: {
        fr: `Neutralisation acido-basique exothermique (ΔT = +${deltaTempC} °C) !`,
        ar: `تفاعل حمض-قاعدة ناشر للحرارة (ΔT = +${deltaTempC} °C) !`,
      },
    });
  }

  // Solution color: BBT indicator takes visual priority, then colored ions (Fe3+, Cu2+)
  let solutionColorHex = '#e0f2fe';
  if (bbt > 0) {
    if (pH < 6.0) {
      solutionColorHex = '#facc15'; // Yellow (acidic)
    } else if (pH <= 7.6) {
      solutionColorHex = '#22c55e'; // Green (neutral)
    } else {
      solutionColorHex = '#2563eb'; // Blue (basic)
    }
  } else if (nFe - nFeOH > EPS && nCu - nCuOH > EPS) {
    solutionColorHex = '#65a30d';
  } else if (nFe - nFeOH > EPS) {
    solutionColorHex = '#f59e0b';
  } else if (nCu - nCuOH > EPS) {
    solutionColorHex = '#38bdf8';
  }

  const pHLabel: BilingualText =
    pH < 6.5
      ? { fr: 'Milieu acide', ar: 'وسط حمضي' }
      : pH > 7.5
        ? { fr: 'Milieu basique', ar: 'وسط قاعدي' }
        : { fr: 'Milieu neutre', ar: 'وسط محايد' };

  return {
    isEmpty: false,
    totalVolumeMl,
    pH,
    pHLabel,
    solutionColorHex,
    reactions,
    hasBubbles,
    precipitateColors,
    deltaTempC,
    gasMl: nChalkUsed * 24000,
    neutralizedMmol: neutralizedMol * 1000,
    precipitateMmol,
    chalkLeftG: chalkLeft * 100,
  };
}
