import type { ElementCategory } from './periodicTableData';

interface Bilingual {
  fr: string;
  ar: string;
}

export interface ElementCategoryInfo {
  /** What the elements of the family have in common */
  summary: Bilingual;
  /** Electrons on the outer shell */
  outerShell: Bilingual;
  /** Ions they usually form */
  ions: Bilingual;
  /** Where we meet them in everyday life */
  uses: Bilingual;
  /** "Le saviez-vous ?" */
  funFact: Bilingual;
}

export const ELEMENT_CATEGORY_INFO: Record<ElementCategory, ElementCategoryInfo> = {
  alkali: {
    summary: {
      fr: 'Métaux du groupe 1, si mous qu’on peut les couper au couteau. Ils réagissent vivement avec l’eau en libérant du dihydrogène.',
      ar: 'فلزات المجموعة 1، لينة لدرجة أنه يمكن قطعها بالسكين. تتفاعل بشدة مع الماء وتحرر غاز ثنائي الهيدروجين.',
    },
    outerShell: { fr: '1 électron, perdu très facilement', ar: 'إلكترون واحد، تفقده بسهولة كبيرة' },
    ions: { fr: 'Li⁺, Na⁺, K⁺', ar: 'Li⁺, Na⁺, K⁺' },
    uses: {
      fr: 'Lithium des batteries, sodium du sel de cuisine, potassium des engrais.',
      ar: 'الليثيوم في البطاريات، الصوديوم في ملح الطعام، البوتاسيوم في الأسمدة.',
    },
    funFact: {
      fr: 'Ils colorent la flamme : rouge pour le lithium, jaune pour le sodium, violet pour le potassium.',
      ar: 'تلوّن اللهب: أحمر لليثيوم، أصفر للصوديوم، بنفسجي للبوتاسيوم.',
    },
  },
  'alkaline-earth': {
    summary: {
      fr: 'Métaux du groupe 2, réactifs mais moins que les alcalins. On ne les trouve jamais purs dans la nature.',
      ar: 'فلزات المجموعة 2، نشيطة لكن أقل من الفلزات القلوية. لا توجد أبداً نقية في الطبيعة.',
    },
    outerShell: { fr: '2 électrons, perdus ensemble', ar: 'إلكترونان، تفقدهما معاً' },
    ions: { fr: 'Mg²⁺, Ca²⁺, Ba²⁺', ar: 'Mg²⁺, Ca²⁺, Ba²⁺' },
    uses: {
      fr: 'Calcium des os et de la craie, magnésium des alliages légers et des feux d’artifice.',
      ar: 'الكالسيوم في العظام والطباشير، المغنيزيوم في السبائك الخفيفة والألعاب النارية.',
    },
    funFact: {
      fr: 'Le radium, très radioactif, a été découvert en 1898 par Marie et Pierre Curie.',
      ar: 'الراديوم، وهو شديد النشاط الإشعاعي، اكتشفه ماري وبيير كوري سنة 1898.',
    },
  },
  transition: {
    summary: {
      fr: 'Métaux du centre du tableau (groupes 3 à 12) : souvent durs, denses, et bons conducteurs de la chaleur et de l’électricité.',
      ar: 'فلزات وسط الجدول (المجموعات 3 إلى 12): غالباً صلبة وكثيفة وموصلة جيدة للحرارة والكهرباء.',
    },
    outerShell: { fr: '1 ou 2 électrons', ar: 'إلكترون واحد أو إلكترونان' },
    ions: {
      fr: 'Souvent colorés en solution : Cu²⁺ bleu, Fe²⁺ vert pâle, Fe³⁺ rouille',
      ar: 'غالباً ملونة في المحلول: Cu²⁺ أزرق، Fe²⁺ أخضر فاتح، Fe³⁺ لون الصدأ',
    },
    uses: {
      fr: 'Fer de l’acier, cuivre des fils électriques, or et argent des bijoux.',
      ar: 'الحديد في الفولاذ، النحاس في الأسلاك الكهربائية، الذهب والفضة في الحلي.',
    },
    funFact: {
      fr: 'Le mercure est le seul métal liquide à 20 °C.',
      ar: 'الزئبق هو الفلز الوحيد السائل عند 20 °C.',
    },
  },
  'post-transition': {
    summary: {
      fr: 'Métaux situés à droite des métaux de transition : plus mous, et ils fondent en général à plus basse température.',
      ar: 'فلزات تقع على يمين الفلزات الانتقالية: أكثر ليونة، وتنصهر عموماً عند درجة حرارة أقل.',
    },
    outerShell: { fr: '3 ou 4 électrons', ar: '3 أو 4 إلكترونات' },
    ions: { fr: 'Al³⁺, Sn²⁺, Pb²⁺', ar: 'Al³⁺, Sn²⁺, Pb²⁺' },
    uses: {
      fr: 'Aluminium des canettes et des avions, étain des soudures, plomb des batteries de voiture.',
      ar: 'الألومنيوم في العلب والطائرات، القصدير في اللحام، الرصاص في بطاريات السيارات.',
    },
    funFact: {
      fr: 'Le gallium fond à environ 30 °C : il devient liquide dans la main !',
      ar: 'ينصهر الغاليوم عند حوالي 30 °C: يصبح سائلاً في راحة اليد!',
    },
  },
  metalloid: {
    summary: {
      fr: 'Entre métaux et non-métaux : souvent brillants mais cassants, plusieurs sont des semi-conducteurs.',
      ar: 'بين الفلزات واللافلزات: غالباً لامعة لكنها هشة، والعديد منها أشباه موصلات.',
    },
    outerShell: { fr: '3 à 5 électrons', ar: 'من 3 إلى 5 إلكترونات' },
    ions: {
      fr: 'Rarement : ils préfèrent partager leurs électrons (liaisons covalentes)',
      ar: 'نادراً: تفضل تشارك إلكتروناتها (روابط تساهمية)',
    },
    uses: {
      fr: 'Silicium des puces électroniques et des panneaux solaires, bore du verre résistant à la chaleur.',
      ar: 'السيليسيوم في الرقائق الإلكترونية والألواح الشمسية، البور في الزجاج المقاوم للحرارة.',
    },
    funFact: {
      fr: 'Le silicium est le 2ᵉ élément le plus abondant de la croûte terrestre, après l’oxygène : on le trouve dans le sable.',
      ar: 'السيليسيوم هو ثاني أكثر العناصر وفرة في القشرة الأرضية بعد الأكسجين: نجده في الرمل.',
    },
  },
  nonmetal: {
    summary: {
      fr: 'Éléments de la vie : ils forment l’eau, l’air et les molécules organiques. Ils conduisent mal l’électricité, sauf le carbone graphite.',
      ar: 'عناصر الحياة: تكوّن الماء والهواء والجزيئات العضوية. توصل الكهرباء بشكل رديء، باستثناء كربون الغرافيت.',
    },
    outerShell: { fr: '4 à 6 électrons (1 seul pour l’hydrogène)', ar: 'من 4 إلى 6 إلكترونات (واحد فقط للهيدروجين)' },
    ions: { fr: 'H⁺, O²⁻, S²⁻', ar: 'H⁺, O²⁻, S²⁻' },
    uses: {
      fr: 'Oxygène que l’on respire, azote des engrais, carbone des plastiques et des carburants.',
      ar: 'الأكسجين الذي نتنفسه، الآزوت في الأسمدة، الكربون في البلاستيك والوقود.',
    },
    funFact: {
      fr: 'Le diamant et la mine de crayon (graphite) sont faits du même élément : le carbone.',
      ar: 'الألماس والغرافيت في قلم الرصاص مكوّنان من العنصر نفسه: الكربون.',
    },
  },
  halogen: {
    summary: {
      fr: 'Groupe 17, très réactifs. Ils existent sous forme de molécules à deux atomes (F₂, Cl₂, Br₂, I₂), toxiques à l’état pur.',
      ar: 'المجموعة 17، شديدة النشاط. توجد على شكل جزيئات ثنائية الذرة (F₂, Cl₂, Br₂, I₂)، سامة في حالتها النقية.',
    },
    outerShell: { fr: '7 électrons : il en manque 1 pour la saturer', ar: '7 إلكترونات: ينقصها واحد لتصبح مشبعة' },
    ions: { fr: 'F⁻, Cl⁻, Br⁻, I⁻', ar: 'F⁻, Cl⁻, Br⁻, I⁻' },
    uses: {
      fr: 'Chlore pour désinfecter l’eau, fluor des dentifrices, iode des antiseptiques.',
      ar: 'الكلور لتعقيم الماء، الفلور في معجون الأسنان، اليود في المطهرات.',
    },
    funFact: {
      fr: 'À 20 °C, la famille montre les trois états : dichlore gazeux, dibrome liquide, diiode solide.',
      ar: 'عند 20 °C تُظهر هذه العائلة الحالات الثلاث: ثنائي الكلور غاز، ثنائي البروم سائل، ثنائي اليود صلب.',
    },
  },
  'noble-gas': {
    summary: {
      fr: 'Groupe 18 : gaz incolores et inodores, presque totalement inertes. Leurs atomes restent seuls.',
      ar: 'المجموعة 18: غازات عديمة اللون والرائحة، شبه خاملة تماماً. تبقى ذراتها منفردة.',
    },
    outerShell: {
      fr: 'Saturée : 8 électrons (2 pour l’hélium), d’où leur stabilité',
      ar: 'مشبعة: 8 إلكترونات (2 للهيليوم)، ومن هنا استقرارها',
    },
    ions: { fr: 'Aucun', ar: 'لا تكوّن أيونات' },
    uses: {
      fr: 'Hélium des ballons, néon des enseignes lumineuses, argon des ampoules et de la soudure.',
      ar: 'الهيليوم في البالونات، النيون في اللافتات المضيئة، الأرغون في المصابيح واللحام.',
    },
    funFact: {
      fr: 'L’hélium a été repéré dans la lumière du Soleil en 1868, avant d’être trouvé sur Terre.',
      ar: 'رُصد الهيليوم في ضوء الشمس سنة 1868، قبل العثور عليه على الأرض.',
    },
  },
  actinide: {
    summary: {
      fr: 'Éléments très lourds (Z = 89 à 103), tous radioactifs. L’uranium est le plus connu.',
      ar: 'عناصر ثقيلة جداً (Z = 89 إلى 103)، كلها مشعة. أشهرها الأورانيوم.',
    },
    outerShell: { fr: '2 électrons pour l’uranium', ar: 'إلكترونان بالنسبة للأورانيوم' },
    ions: { fr: 'U⁴⁺, UO₂²⁺', ar: 'U⁴⁺, UO₂²⁺' },
    uses: {
      fr: 'Uranium 235, combustible des centrales nucléaires (fission).',
      ar: 'الأورانيوم 235، وقود المحطات النووية (الانشطار).',
    },
    funFact: {
      fr: 'Henri Becquerel a découvert la radioactivité en 1896 grâce à des sels d’uranium.',
      ar: 'اكتشف هنري بيكريل النشاط الإشعاعي سنة 1896 بفضل أملاح الأورانيوم.',
    },
  },
};
