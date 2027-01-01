export type ElementCategory =
  | 'nonmetal'
  | 'noble-gas'
  | 'alkali'
  | 'alkaline-earth'
  | 'metalloid'
  | 'halogen'
  | 'transition'
  | 'post-transition'
  | 'actinide';

export interface PeriodicElement {
  z: number;
  symbol: string;
  name: {
    fr: string;
    ar: string;
  };
  molarMass: number; // g/mol (IUPAC standard)
  period: number;
  group: number; // 1..18
  category: ElementCategory;
  electronConfig: string; // Moroccan K/L/M shells for Z <= 18 + standard notation
  commonIon?: string;
}

export const ELEMENT_CATEGORY_LABELS: Record<
  ElementCategory,
  { fr: string; ar: string }
> = {
  nonmetal: { fr: 'Non-métal', ar: 'لا فلز' },
  'noble-gas': { fr: 'Gaz noble', ar: 'غاز نبيل' },
  alkali: { fr: 'Métal alcalin', ar: 'فلز قلوي' },
  'alkaline-earth': { fr: 'Alcalino-terreux', ar: 'فلز قلوي ترابي' },
  metalloid: { fr: 'Métalloïde', ar: 'شبه فلز' },
  halogen: { fr: 'Halogène', ar: 'هالوجين' },
  transition: { fr: 'Métal de transition', ar: 'فلز انتقالي' },
  'post-transition': { fr: 'Métal pauvre', ar: 'فلز بعد انتقالي' },
  actinide: { fr: 'Actinide', ar: 'أكتينيد' },
};

/**
 * 46 key elements for Moroccan curricula (1AC -> 2BAC):
 * - Complete Z = 1..36 (H through Kr)
 * - Key Lycée & Bac elements: Ag (47), Sn (50), I (53), Ba (56), Pt (78), Au (79), Hg (80), Pb (82), Ra (88), U (92)
 */
export const PERIODIC_ELEMENTS: PeriodicElement[] = [
  // Period 1
  {
    z: 1,
    symbol: 'H',
    name: { fr: 'Hydrogène', ar: 'الهيدروجين' },
    molarMass: 1.008,
    period: 1,
    group: 1,
    category: 'nonmetal',
    electronConfig: '(K)¹ · 1s¹',
    commonIon: 'H⁺',
  },
  {
    z: 2,
    symbol: 'He',
    name: { fr: 'Hélium', ar: 'الهيليوم' },
    molarMass: 4.0026,
    period: 1,
    group: 18,
    category: 'noble-gas',
    electronConfig: '(K)² · 1s²',
  },

  // Period 2
  {
    z: 3,
    symbol: 'Li',
    name: { fr: 'Lithium', ar: 'الليثيوم' },
    molarMass: 6.94,
    period: 2,
    group: 1,
    category: 'alkali',
    electronConfig: '(K)²(L)¹ · 1s² 2s¹',
    commonIon: 'Li⁺',
  },
  {
    z: 4,
    symbol: 'Be',
    name: { fr: 'Béryllium', ar: 'البيريليوم' },
    molarMass: 9.0122,
    period: 2,
    group: 2,
    category: 'alkaline-earth',
    electronConfig: '(K)²(L)² · 1s² 2s²',
    commonIon: 'Be²⁺',
  },
  {
    z: 5,
    symbol: 'B',
    name: { fr: 'Bore', ar: 'البورون' },
    molarMass: 10.81,
    period: 2,
    group: 13,
    category: 'metalloid',
    electronConfig: '(K)²(L)³ · 1s² 2s² 2p¹',
  },
  {
    z: 6,
    symbol: 'C',
    name: { fr: 'Carbone', ar: 'الكربون' },
    molarMass: 12.011,
    period: 2,
    group: 14,
    category: 'nonmetal',
    electronConfig: '(K)²(L)⁴ · 1s² 2s² 2p²',
  },
  {
    z: 7,
    symbol: 'N',
    name: { fr: 'Azote', ar: 'الأزوت (النيتروجين)' },
    molarMass: 14.007,
    period: 2,
    group: 15,
    category: 'nonmetal',
    electronConfig: '(K)²(L)⁵ · 1s² 2s² 2p³',
    commonIon: 'N³⁻ / NH₄⁺',
  },
  {
    z: 8,
    symbol: 'O',
    name: { fr: 'Oxygène', ar: 'الأكسجين' },
    molarMass: 15.999,
    period: 2,
    group: 16,
    category: 'nonmetal',
    electronConfig: '(K)²(L)⁶ · 1s² 2s² 2p⁴',
    commonIon: 'O²⁻',
  },
  {
    z: 9,
    symbol: 'F',
    name: { fr: 'Fluor', ar: 'الفلور' },
    molarMass: 18.998,
    period: 2,
    group: 17,
    category: 'halogen',
    electronConfig: '(K)²(L)⁷ · 1s² 2s² 2p⁵',
    commonIon: 'F⁻',
  },
  {
    z: 10,
    symbol: 'Ne',
    name: { fr: 'Néon', ar: 'النيون' },
    molarMass: 20.18,
    period: 2,
    group: 18,
    category: 'noble-gas',
    electronConfig: '(K)²(L)⁸ · 1s² 2s² 2p⁶',
  },

  // Period 3
  {
    z: 11,
    symbol: 'Na',
    name: { fr: 'Sodium', ar: 'الصوديوم' },
    molarMass: 22.99,
    period: 3,
    group: 1,
    category: 'alkali',
    electronConfig: '(K)²(L)⁸(M)¹ · [Ne] 3s¹',
    commonIon: 'Na⁺',
  },
  {
    z: 12,
    symbol: 'Mg',
    name: { fr: 'Magnésium', ar: 'المغنيسيوم' },
    molarMass: 24.305,
    period: 3,
    group: 2,
    category: 'alkaline-earth',
    electronConfig: '(K)²(L)⁸(M)² · [Ne] 3s²',
    commonIon: 'Mg²⁺',
  },
  {
    z: 13,
    symbol: 'Al',
    name: { fr: 'Aluminium', ar: 'الألومنيوم' },
    molarMass: 26.982,
    period: 3,
    group: 13,
    category: 'post-transition',
    electronConfig: '(K)²(L)⁸(M)³ · [Ne] 3s² 3p¹',
    commonIon: 'Al³⁺',
  },
  {
    z: 14,
    symbol: 'Si',
    name: { fr: 'Silicium', ar: 'السيليكون' },
    molarMass: 28.085,
    period: 3,
    group: 14,
    category: 'metalloid',
    electronConfig: '(K)²(L)⁸(M)⁴ · [Ne] 3s² 3p²',
  },
  {
    z: 15,
    symbol: 'P',
    name: { fr: 'Phosphore', ar: 'الفوسفور' },
    molarMass: 30.974,
    period: 3,
    group: 15,
    category: 'nonmetal',
    electronConfig: '(K)²(L)⁸(M)⁵ · [Ne] 3s² 3p³',
    commonIon: 'PO₄³⁻',
  },
  {
    z: 16,
    symbol: 'S',
    name: { fr: 'Soufre', ar: 'الكبريت' },
    molarMass: 32.065,
    period: 3,
    group: 16,
    category: 'nonmetal',
    electronConfig: '(K)²(L)⁸(M)⁶ · [Ne] 3s² 3p⁴',
    commonIon: 'S²⁻ / SO₄²⁻',
  },
  {
    z: 17,
    symbol: 'Cl',
    name: { fr: 'Chlore', ar: 'الكلور' },
    molarMass: 35.453,
    period: 3,
    group: 17,
    category: 'halogen',
    electronConfig: '(K)²(L)⁸(M)⁷ · [Ne] 3s² 3p⁵',
    commonIon: 'Cl⁻',
  },
  {
    z: 18,
    symbol: 'Ar',
    name: { fr: 'Argon', ar: 'الأرغون' },
    molarMass: 39.948,
    period: 3,
    group: 18,
    category: 'noble-gas',
    electronConfig: '(K)²(L)⁸(M)⁸ · [Ne] 3s² 3p⁶',
  },

  // Period 4
  {
    z: 19,
    symbol: 'K',
    name: { fr: 'Potassium', ar: 'البوتاسيوم' },
    molarMass: 39.098,
    period: 4,
    group: 1,
    category: 'alkali',
    electronConfig: '[Ar] 4s¹',
    commonIon: 'K⁺',
  },
  {
    z: 20,
    symbol: 'Ca',
    name: { fr: 'Calcium', ar: 'الكالسيوم' },
    molarMass: 40.078,
    period: 4,
    group: 2,
    category: 'alkaline-earth',
    electronConfig: '[Ar] 4s²',
    commonIon: 'Ca²⁺',
  },
  {
    z: 21,
    symbol: 'Sc',
    name: { fr: 'Scandium', ar: 'السكانديوم' },
    molarMass: 44.956,
    period: 4,
    group: 3,
    category: 'transition',
    electronConfig: '[Ar] 3d¹ 4s²',
    commonIon: 'Sc³⁺',
  },
  {
    z: 22,
    symbol: 'Ti',
    name: { fr: 'Titane', ar: 'التيتانيوم' },
    molarMass: 47.867,
    period: 4,
    group: 4,
    category: 'transition',
    electronConfig: '[Ar] 3d² 4s²',
    commonIon: 'Ti⁴⁺',
  },
  {
    z: 23,
    symbol: 'V',
    name: { fr: 'Vanadium', ar: 'الفاناديوم' },
    molarMass: 50.942,
    period: 4,
    group: 5,
    category: 'transition',
    electronConfig: '[Ar] 3d³ 4s²',
  },
  {
    z: 24,
    symbol: 'Cr',
    name: { fr: 'Chrome', ar: 'الكروم' },
    molarMass: 51.996,
    period: 4,
    group: 6,
    category: 'transition',
    electronConfig: '[Ar] 3d⁵ 4s¹',
    commonIon: 'Cr³⁺ / Cr₂O₇²⁻',
  },
  {
    z: 25,
    symbol: 'Mn',
    name: { fr: 'Manganèse', ar: 'المنغنيز' },
    molarMass: 54.938,
    period: 4,
    group: 7,
    category: 'transition',
    electronConfig: '[Ar] 3d⁵ 4s²',
    commonIon: 'Mn²⁺ / MnO₄⁻',
  },
  {
    z: 26,
    symbol: 'Fe',
    name: { fr: 'Fer', ar: 'الحديد' },
    molarMass: 55.845,
    period: 4,
    group: 8,
    category: 'transition',
    electronConfig: '[Ar] 3d⁶ 4s²',
    commonIon: 'Fe²⁺ / Fe³⁺',
  },
  {
    z: 27,
    symbol: 'Co',
    name: { fr: 'Cobalt', ar: 'الكوبالت' },
    molarMass: 58.933,
    period: 4,
    group: 9,
    category: 'transition',
    electronConfig: '[Ar] 3d⁷ 4s²',
    commonIon: 'Co²⁺',
  },
  {
    z: 28,
    symbol: 'Ni',
    name: { fr: 'Nickel', ar: 'النيكل' },
    molarMass: 58.693,
    period: 4,
    group: 10,
    category: 'transition',
    electronConfig: '[Ar] 3d⁸ 4s²',
    commonIon: 'Ni²⁺',
  },
  {
    z: 29,
    symbol: 'Cu',
    name: { fr: 'Cuivre', ar: 'النحاس' },
    molarMass: 63.546,
    period: 4,
    group: 11,
    category: 'transition',
    electronConfig: '[Ar] 3d¹⁰ 4s¹',
    commonIon: 'Cu²⁺',
  },
  {
    z: 30,
    symbol: 'Zn',
    name: { fr: 'Zinc', ar: 'الزنك' },
    molarMass: 65.38,
    period: 4,
    group: 12,
    category: 'transition',
    electronConfig: '[Ar] 3d¹⁰ 4s²',
    commonIon: 'Zn²⁺',
  },
  {
    z: 31,
    symbol: 'Ga',
    name: { fr: 'Gallium', ar: 'الغاليوم' },
    molarMass: 69.723,
    period: 4,
    group: 13,
    category: 'post-transition',
    electronConfig: '[Ar] 3d¹⁰ 4s² 4p¹',
    commonIon: 'Ga³⁺',
  },
  {
    z: 32,
    symbol: 'Ge',
    name: { fr: 'Germanium', ar: 'الجرمانيوم' },
    molarMass: 72.63,
    period: 4,
    group: 14,
    category: 'metalloid',
    electronConfig: '[Ar] 3d¹⁰ 4s² 4p²',
  },
  {
    z: 33,
    symbol: 'As',
    name: { fr: 'Arsenic', ar: 'الزرنيخ' },
    molarMass: 74.922,
    period: 4,
    group: 15,
    category: 'metalloid',
    electronConfig: '[Ar] 3d¹⁰ 4s² 4p³',
  },
  {
    z: 34,
    symbol: 'Se',
    name: { fr: 'Sélénium', ar: 'السيلينيوم' },
    molarMass: 78.971,
    period: 4,
    group: 16,
    category: 'nonmetal',
    electronConfig: '[Ar] 3d¹⁰ 4s² 4p⁴',
    commonIon: 'Se²⁻',
  },
  {
    z: 35,
    symbol: 'Br',
    name: { fr: 'Brome', ar: 'البروم' },
    molarMass: 79.904,
    period: 4,
    group: 17,
    category: 'halogen',
    electronConfig: '[Ar] 3d¹⁰ 4s² 4p⁵',
    commonIon: 'Br⁻',
  },
  {
    z: 36,
    symbol: 'Kr',
    name: { fr: 'Krypton', ar: 'الكريبتون' },
    molarMass: 83.798,
    period: 4,
    group: 18,
    category: 'noble-gas',
    electronConfig: '[Ar] 3d¹⁰ 4s² 4p⁶',
  },

  // Key Lycée / Bac elements (Periods 5-7)
  {
    z: 47,
    symbol: 'Ag',
    name: { fr: 'Argent', ar: 'الفضة' },
    molarMass: 107.868,
    period: 5,
    group: 11,
    category: 'transition',
    electronConfig: '[Kr] 4d¹⁰ 5s¹',
    commonIon: 'Ag⁺',
  },
  {
    z: 50,
    symbol: 'Sn',
    name: { fr: 'Étain', ar: 'القصدير' },
    molarMass: 118.71,
    period: 5,
    group: 14,
    category: 'post-transition',
    electronConfig: '[Kr] 4d¹⁰ 5s² 5p²',
    commonIon: 'Sn²⁺ / Sn⁴⁺',
  },
  {
    z: 53,
    symbol: 'I',
    name: { fr: 'Iode', ar: 'اليود' },
    molarMass: 126.904,
    period: 5,
    group: 17,
    category: 'halogen',
    electronConfig: '[Kr] 4d¹⁰ 5s² 5p⁵',
    commonIon: 'I⁻',
  },
  {
    z: 56,
    symbol: 'Ba',
    name: { fr: 'Baryum', ar: 'الباريوم' },
    molarMass: 137.327,
    period: 6,
    group: 2,
    category: 'alkaline-earth',
    electronConfig: '[Xe] 6s²',
    commonIon: 'Ba²⁺',
  },
  {
    z: 78,
    symbol: 'Pt',
    name: { fr: 'Platine', ar: 'البلاتين' },
    molarMass: 195.084,
    period: 6,
    group: 10,
    category: 'transition',
    electronConfig: '[Xe] 4f¹⁴ 5d⁹ 6s¹',
  },
  {
    z: 79,
    symbol: 'Au',
    name: { fr: 'Or', ar: 'الذهب' },
    molarMass: 196.967,
    period: 6,
    group: 11,
    category: 'transition',
    electronConfig: '[Xe] 4f¹⁴ 5d¹⁰ 6s¹',
    commonIon: 'Au³⁺',
  },
  {
    z: 80,
    symbol: 'Hg',
    name: { fr: 'Mercure', ar: 'الزئبق' },
    molarMass: 200.592,
    period: 6,
    group: 12,
    category: 'transition',
    electronConfig: '[Xe] 4f¹⁴ 5d¹⁰ 6s²',
    commonIon: 'Hg²⁺',
  },
  {
    z: 82,
    symbol: 'Pb',
    name: { fr: 'Plomb', ar: 'الرصاص' },
    molarMass: 207.2,
    period: 6,
    group: 14,
    category: 'post-transition',
    electronConfig: '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²',
    commonIon: 'Pb²⁺',
  },
  {
    z: 88,
    symbol: 'Ra',
    name: { fr: 'Radium', ar: 'الراديوم' },
    molarMass: 226.0,
    period: 7,
    group: 2,
    category: 'alkaline-earth',
    electronConfig: '[Rn] 7s²',
    commonIon: 'Ra²⁺',
  },
  {
    z: 92,
    symbol: 'U',
    name: { fr: 'Uranium', ar: 'اليورانيوم' },
    molarMass: 238.029,
    period: 7,
    group: 3,
    category: 'actinide',
    electronConfig: '[Rn] 5f³ 6d¹ 7s²',
    commonIon: 'UO₂²⁺',
  },
];

export const ELEMENTS_BY_SYMBOL: ReadonlyMap<string, PeriodicElement> = new Map(
  PERIODIC_ELEMENTS.map((el) => [el.symbol, el])
);

/** Electron shells from the nucleus outwards (n = 1..7) */
export const SHELL_NAMES = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'] as const;

const NOBLE_GAS_SHELLS: Record<string, number[]> = {
  He: [2],
  Ne: [2, 8],
  Ar: [2, 8, 8],
  Kr: [2, 8, 18, 8],
  Xe: [2, 8, 18, 18, 8],
  Rn: [2, 8, 18, 32, 18, 8],
};

const SUPERSCRIPT_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** Electrons per shell (K, L, M…), derived from the element's electronConfig. */
export function getElectronShells(element: PeriodicElement): number[] {
  // "(K)²(L)⁴ · 1s² 2s² 2p²" and "[Ar] 3d⁶ 4s²" both end with the subshell notation
  const notation = element.electronConfig.split('·').pop() ?? '';
  const core = notation.match(/\[(\w+)\]/)?.[1];
  const shells = core ? [...NOBLE_GAS_SHELLS[core]] : [];
  for (const [, n, count] of notation.matchAll(/(\d)[spdf]([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g)) {
    const index = Number(n) - 1;
    const electrons = Number([...count].map((c) => SUPERSCRIPT_DIGITS.indexOf(c)).join(''));
    shells[index] = (shells[index] ?? 0) + electrons;
  }
  return shells;
}

export interface MolarMassBreakdownItem {
  symbol: string;
  count: number;
  atomicMass: number;
  subtotal: number;
}

export interface MolarMassResult {
  valid: boolean;
  totalMass: number;
  breakdown: MolarMassBreakdownItem[];
  error?: string;
}

const SUBSCRIPT_DIGIT_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
};

function normalizeFormulaInput(raw: string): string {
  return raw
    .trim()
    .replace(/[₀-₉]/g, (ch) => SUBSCRIPT_DIGIT_MAP[ch] ?? ch)
    .replace(/\s+/g, '');
}

/**
 * Pure chemical formula parser supporting nested parenthesized/bracketed groups
 * (e.g. H2O, H2SO4, CH3COOH, Fe2O3, Ca(OH)2, Al2(SO4)3, C6H12O6, CuSO4, CuSO4·5H2O).
 * Never throws; returns { valid: false, totalMass: 0, breakdown: [], error } on invalid input.
 */
export function computeMolarMass(formula: string): MolarMassResult {
  const cleaned = normalizeFormulaInput(formula);
  if (!cleaned) {
    return {
      valid: false,
      totalMass: 0,
      breakdown: [],
      error: 'Formule vide',
    };
  }

  // Support optional hydrate dot separators (· or .)
  const segments = cleaned.split(/[·.]/);
  const totalCounts = new Map<string, number>();

  for (let segIdx = 0; segIdx < segments.length; segIdx++) {
    const seg = segments[segIdx];
    if (!seg) {
      return {
        valid: false,
        totalMass: 0,
        breakdown: [],
        error: 'Séparateur de formule invalide',
      };
    }

    let i = 0;
    let segmentMultiplier = 1;

    // Allow leading coefficient only on hydrate segments (e.g. CuSO4·5H2O)
    if (segIdx > 0 && /^[0-9]/.test(seg)) {
      let numStr = '';
      while (i < seg.length && seg[i] >= '0' && seg[i] <= '9') {
        numStr += seg[i];
        i++;
      }
      segmentMultiplier = Number.parseInt(numStr, 10);
      if (!Number.isFinite(segmentMultiplier) || segmentMultiplier <= 0) {
        return {
          valid: false,
          totalMass: 0,
          breakdown: [],
          error: `Coefficient invalide: "${numStr}"`,
        };
      }
      if (i >= seg.length) {
        return {
          valid: false,
          totalMass: 0,
          breakdown: [],
          error: 'Formule incomplète après le coefficient',
        };
      }
    }

    const stack: Array<{ counts: Map<string, number>; openBracket: string | null }> = [
      { counts: new Map<string, number>(), openBracket: null },
    ];

    const readCount = (): { ok: boolean; value: number } => {
      if (i >= seg.length || seg[i] < '0' || seg[i] > '9') {
        return { ok: true, value: 1 };
      }
      let digits = '';
      while (i < seg.length && seg[i] >= '0' && seg[i] <= '9') {
        digits += seg[i];
        i++;
      }
      const parsed = Number.parseInt(digits, 10);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        return { ok: false, value: 0 };
      }
      return { ok: true, value: parsed };
    };

    while (i < seg.length) {
      const ch = seg[i];

      if (ch === '(' || ch === '[') {
        stack.push({ counts: new Map<string, number>(), openBracket: ch });
        i++;
        continue;
      }

      if (ch === ')' || ch === ']') {
        if (stack.length <= 1) {
          return {
            valid: false,
            totalMass: 0,
            breakdown: [],
            error: `Parenthèse fermante inattendue "${ch}"`,
          };
        }
        const top = stack.pop()!;
        const expectedOpen = ch === ')' ? '(' : '[';
        if (top.openBracket !== expectedOpen) {
          return {
            valid: false,
            totalMass: 0,
            breakdown: [],
            error: 'Parenthèses ou crochets mal appariés',
          };
        }
        if (top.counts.size === 0) {
          return {
            valid: false,
            totalMass: 0,
            breakdown: [],
            error: 'Groupe entre parenthèses vide',
          };
        }
        i++;
        const mult = readCount();
        if (!mult.ok) {
          return {
            valid: false,
            totalMass: 0,
            breakdown: [],
            error: 'Indice stœchiométrique nul ou invalide',
          };
        }
        const parent = stack[stack.length - 1].counts;
        for (const [sym, cnt] of top.counts.entries()) {
          parent.set(sym, (parent.get(sym) ?? 0) + cnt * mult.value);
        }
        continue;
      }

      if (ch >= 'A' && ch <= 'Z') {
        let symbol = ch;
        i++;
        if (i < seg.length && seg[i] >= 'a' && seg[i] <= 'z') {
          symbol += seg[i];
          i++;
        }
        if (!ELEMENTS_BY_SYMBOL.has(symbol)) {
          return {
            valid: false,
            totalMass: 0,
            breakdown: [],
            error: `Élément inconnu : "${symbol}"`,
          };
        }
        const mult = readCount();
        if (!mult.ok) {
          return {
            valid: false,
            totalMass: 0,
            breakdown: [],
            error: `Indice invalide pour "${symbol}"`,
          };
        }
        const current = stack[stack.length - 1].counts;
        current.set(symbol, (current.get(symbol) ?? 0) + mult.value);
        continue;
      }

      return {
        valid: false,
        totalMass: 0,
        breakdown: [],
        error: `Caractère invalide : "${ch}"`,
      };
    }

    if (stack.length !== 1) {
      return {
        valid: false,
        totalMass: 0,
        breakdown: [],
        error: 'Parenthèse non fermée',
      };
    }

    const segCounts = stack[0].counts;
    if (segCounts.size === 0) {
      return {
        valid: false,
        totalMass: 0,
        breakdown: [],
        error: 'Aucun élément reconnu',
      };
    }

    for (const [sym, cnt] of segCounts.entries()) {
      totalCounts.set(sym, (totalCounts.get(sym) ?? 0) + cnt * segmentMultiplier);
    }
  }

  const breakdown: MolarMassBreakdownItem[] = [];
  let totalMass = 0;

  for (const [symbol, count] of totalCounts.entries()) {
    const el = ELEMENTS_BY_SYMBOL.get(symbol)!;
    const subtotal = el.molarMass * count;
    totalMass += subtotal;
    breakdown.push({
      symbol,
      count,
      atomicMass: el.molarMass,
      subtotal,
    });
  }

  return {
    valid: true,
    totalMass,
    breakdown,
  };
}

export const MOLAR_MASS_PRESETS: Array<{
  formula: string;
  label: { fr: string; ar: string };
}> = [
  { formula: 'H2O', label: { fr: 'Eau', ar: 'الماء' } },
  { formula: 'H2SO4', label: { fr: 'Acide sulfurique', ar: 'حمض الكبريتيك' } },
  { formula: 'CH3COOH', label: { fr: 'Acide éthanoïque', ar: 'حمض الإيثانويك' } },
  { formula: 'Fe2O3', label: { fr: 'Oxyde de fer(III)', ar: 'أكسيد الحديد III' } },
  { formula: 'Ca(OH)2', label: { fr: 'Hydroxyde de calcium', ar: 'هيدروكسيد الكالسيوم' } },
  { formula: 'C6H12O6', label: { fr: 'Glucose', ar: 'الغلوكوز' } },
  { formula: 'Al2(SO4)3', label: { fr: 'Sulfate d’aluminium', ar: 'كبريتات الألومنيوم' } },
  { formula: 'CuSO4', label: { fr: 'Sulfate de cuivre(II)', ar: 'كبريتات النحاس II' } },
];

// ============================================================================
// SI Unit Converter (7 Categories)
// ============================================================================

export type SiCategoryId =
  | 'length'
  | 'mass'
  | 'volume'
  | 'temperature'
  | 'pressure'
  | 'energy'
  | 'frequency';

export interface SiUnitDef {
  id: string;
  symbol: string;
  label: { fr: string; ar: string };
  /** Factor to base SI unit (for linear categories). For temperature, unused. */
  toBase: number;
}

export interface SiConversionCategory {
  id: SiCategoryId;
  name: { fr: string; ar: string };
  baseUnit: string;
  defaultFrom: string;
  defaultTo: string;
  units: SiUnitDef[];
}

export const SI_CONVERSION_CATEGORIES: SiConversionCategory[] = [
  {
    id: 'length',
    name: { fr: 'Longueur', ar: 'الطول' },
    baseUnit: 'm',
    defaultFrom: 'km',
    defaultTo: 'm',
    units: [
      { id: 'nm', symbol: 'nm', label: { fr: 'Nanomètre', ar: 'نانومتر' }, toBase: 1e-9 },
      { id: 'µm', symbol: 'µm', label: { fr: 'Micromètre', ar: 'ميكرومتر' }, toBase: 1e-6 },
      { id: 'mm', symbol: 'mm', label: { fr: 'Millimètre', ar: 'ميليمتر' }, toBase: 1e-3 },
      { id: 'cm', symbol: 'cm', label: { fr: 'Centimètre', ar: 'سنتيمتر' }, toBase: 1e-2 },
      { id: 'm', symbol: 'm', label: { fr: 'Mètre (SI)', ar: 'متر (SI)' }, toBase: 1 },
      { id: 'km', symbol: 'km', label: { fr: 'Kilomètre', ar: 'كيلومتر' }, toBase: 1e3 },
    ],
  },
  {
    id: 'mass',
    name: { fr: 'Masse', ar: 'الكتلة' },
    baseUnit: 'kg',
    defaultFrom: 'g',
    defaultTo: 'kg',
    units: [
      { id: 'mg', symbol: 'mg', label: { fr: 'Milligramme', ar: 'ميليغرام' }, toBase: 1e-6 },
      { id: 'g', symbol: 'g', label: { fr: 'Gramme', ar: 'غرام' }, toBase: 1e-3 },
      { id: 'kg', symbol: 'kg', label: { fr: 'Kilogramme (SI)', ar: 'كيلوغرام (SI)' }, toBase: 1 },
      { id: 't', symbol: 't', label: { fr: 'Tonne', ar: 'طن' }, toBase: 1e3 },
      {
        id: 'u',
        symbol: 'u',
        label: { fr: 'Unité de masse atomique', ar: 'وحدة الكتلة الذرية' },
        toBase: 1.6605390666e-27,
      },
    ],
  },
  {
    id: 'volume',
    name: { fr: 'Volume', ar: 'الحجم' },
    baseUnit: 'm³',
    defaultFrom: 'L',
    defaultTo: 'm³',
    units: [
      { id: 'mL', symbol: 'mL', label: { fr: 'Millilitre', ar: 'ميليلتر' }, toBase: 1e-6 },
      { id: 'cm³', symbol: 'cm³', label: { fr: 'Centimètre cube', ar: 'سنتيمتر مكعب' }, toBase: 1e-6 },
      { id: 'L', symbol: 'L', label: { fr: 'Litre', ar: 'لتر' }, toBase: 1e-3 },
      { id: 'dm³', symbol: 'dm³', label: { fr: 'Décimètre cube', ar: 'ديسيمتر مكعب' }, toBase: 1e-3 },
      { id: 'm³', symbol: 'm³', label: { fr: 'Mètre cube (SI)', ar: 'متر مكعب (SI)' }, toBase: 1 },
    ],
  },
  {
    id: 'temperature',
    name: { fr: 'Température', ar: 'درجة الحرارة' },
    baseUnit: 'K',
    defaultFrom: '°C',
    defaultTo: 'K',
    units: [
      { id: '°C', symbol: '°C', label: { fr: 'Degré Celsius', ar: 'درجة سيلسيوس' }, toBase: 1 },
      { id: 'K', symbol: 'K', label: { fr: 'Kelvin (SI)', ar: 'كلفن (SI)' }, toBase: 1 },
    ],
  },
  {
    id: 'pressure',
    name: { fr: 'Pression', ar: 'الضغط' },
    baseUnit: 'Pa',
    defaultFrom: 'atm',
    defaultTo: 'Pa',
    units: [
      { id: 'Pa', symbol: 'Pa', label: { fr: 'Pascal (SI)', ar: 'باسكال (SI)' }, toBase: 1 },
      { id: 'hPa', symbol: 'hPa', label: { fr: 'Hectopascal', ar: 'هيكتوباسكال' }, toBase: 100 },
      { id: 'kPa', symbol: 'kPa', label: { fr: 'Kilopascal', ar: 'كيلوباسكال' }, toBase: 1000 },
      { id: 'bar', symbol: 'bar', label: { fr: 'Bar', ar: 'بار' }, toBase: 1e5 },
      { id: 'atm', symbol: 'atm', label: { fr: 'Atmosphère', ar: 'جو قياسي' }, toBase: 101325 },
    ],
  },
  {
    id: 'energy',
    name: { fr: 'Énergie', ar: 'الطاقة' },
    baseUnit: 'J',
    defaultFrom: 'MeV',
    defaultTo: 'J',
    units: [
      { id: 'J', symbol: 'J', label: { fr: 'Joule (SI)', ar: 'جول (SI)' }, toBase: 1 },
      { id: 'kJ', symbol: 'kJ', label: { fr: 'Kilojoule', ar: 'كيلوجول' }, toBase: 1e3 },
      { id: 'Wh', symbol: 'Wh', label: { fr: 'Watt-heure', ar: 'واط-ساعة' }, toBase: 3600 },
      { id: 'kWh', symbol: 'kWh', label: { fr: 'Kilowatt-heure', ar: 'كيلوواط-ساعة' }, toBase: 3.6e6 },
      {
        id: 'eV',
        symbol: 'eV',
        label: { fr: 'Électron-volt', ar: 'إلكترون-فولط' },
        toBase: 1.602176634e-19,
      },
      {
        id: 'MeV',
        symbol: 'MeV',
        label: { fr: 'Mégaélectron-volt', ar: 'ميغاإلكترون-فولط' },
        toBase: 1.602176634e-13,
      },
    ],
  },
  {
    id: 'frequency',
    name: { fr: 'Fréquence', ar: 'التردد' },
    baseUnit: 'Hz',
    defaultFrom: 'MHz',
    defaultTo: 'Hz',
    units: [
      { id: 'Hz', symbol: 'Hz', label: { fr: 'Hertz (SI)', ar: 'هرتز (SI)' }, toBase: 1 },
      { id: 'kHz', symbol: 'kHz', label: { fr: 'Kilohertz', ar: 'كيلوهرتز' }, toBase: 1e3 },
      { id: 'MHz', symbol: 'MHz', label: { fr: 'Mégahertz', ar: 'ميغاهرتز' }, toBase: 1e6 },
      { id: 'GHz', symbol: 'GHz', label: { fr: 'Gigahertz', ar: 'غيغاهرتز' }, toBase: 1e9 },
    ],
  },
];

const CATEGORIES_BY_ID: ReadonlyMap<SiCategoryId, SiConversionCategory> = new Map(
  SI_CONVERSION_CATEGORIES.map((cat) => [cat.id, cat])
);

export function convertSiUnit(
  categoryId: SiCategoryId,
  fromUnit: string,
  toUnit: string,
  value: number
): number {
  if (!Number.isFinite(value)) return Number.NaN;

  const category = CATEGORIES_BY_ID.get(categoryId);
  if (!category) {
    throw new Error(`Unknown SI conversion category: "${categoryId}"`);
  }

  const fromDef = category.units.find((u) => u.id === fromUnit || u.symbol === fromUnit);
  const toDef = category.units.find((u) => u.id === toUnit || u.symbol === toUnit);

  if (!fromDef || !toDef) {
    throw new Error(
      `Unknown unit(s) for category "${categoryId}": from="${fromUnit}", to="${toUnit}"`
    );
  }

  if (fromDef.id === toDef.id) {
    return value;
  }

  if (categoryId === 'temperature') {
    if (fromDef.id === '°C' && toDef.id === 'K') {
      return value + 273.15;
    }
    if (fromDef.id === 'K' && toDef.id === '°C') {
      return value - 273.15;
    }
  }

  return (value * fromDef.toBase) / toDef.toBase;
}

/**
 * Formats a number into a clean scientific notation string (e.g. "1.6022 × 10⁻¹³")
 * or standard decimal when in a readable range.
 */
export function formatSiValue(value: number): {
  standard: string;
  scientific: string;
} {
  if (!Number.isFinite(value)) {
    return { standard: '—', scientific: '—' };
  }
  if (value === 0) {
    return { standard: '0', scientific: '0 × 10⁰' };
  }

  const abs = Math.abs(value);
  const standard =
    abs >= 1e-4 && abs < 1e7
      ? Number(value.toPrecision(7)).toString()
      : value.toExponential(4);

  const expStr = value.toExponential(4);
  const [mantissaRaw, exponentRaw] = expStr.split('e');
  const mantissa = Number(mantissaRaw).toString();
  const exponent = Number.parseInt(exponentRaw, 10);
  const superscriptMap: Record<string, string> = {
    '-': '⁻',
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
  };
  const supExp = String(exponent)
    .split('')
    .map((c) => superscriptMap[c] ?? c)
    .join('');

  return {
    standard,
    scientific: `${mantissa} × 10${supExp}`,
  };
}
