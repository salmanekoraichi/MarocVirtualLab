import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  BookOpenCheck,
  Calculator,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Compass,
  Download,
  FlaskConical,
  Globe2,
  GraduationCap,
  Languages,
  Maximize2,
  Menu,
  MessageCircle,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  Search,
  Share2,
  Sliders,
  Sun,
  Target,
  Timer,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import type { AssemblyBlueprint } from './types/assembly';
import type { LabPedagogy } from './labs/lazyLoaders';
import {
  TOTAL_LABS_COUNT,
  createSceneForLabLazy,
  loadLabDefinitionById,
  loadLabPedagogyById,
} from './labs/lazyLoaders';
import { LabDefinition, LabMode, Lang } from './types/lab';
import type { StudentProfile, UserRole } from './components/WelcomeScreen';
import { BrandLogo } from './components/BrandLogo';
import type { SandboxDiscipline } from './components/FreeSandbox';
import { HeaderIconButton } from './components/HeaderIconButton';
import { InspectorSheet, useSmallScreen } from './components/InspectorSheet';
import { ToolsMenu } from './components/ToolsMenu';
import type { CoachToastMessage, LabObjectivePlan } from './data/pedagogicalCoach';
import { isSoundEnabled, playClick, playSuccess, playVictory, setSoundEnabled } from './utils/soundFx';

// Lazy-loaded components
const CoachingToast = lazy(() => import('./components/CoachingToast').then((m) => ({ default: m.CoachingToast })));
const VirtualMeasureOverlay = lazy(() => import('./components/VirtualMeasureOverlay').then((m) => ({ default: m.VirtualMeasureOverlay })));
const ChartPanel = lazy(() => import('./components/ChartPanel').then((m) => ({ default: m.ChartPanel })));
const FreeSandbox = lazy(() => import('./components/FreeSandbox').then((m) => ({ default: m.FreeSandbox })));
const WelcomeScreen = lazy(() => import('./components/WelcomeScreen').then((m) => ({ default: m.WelcomeScreen })));
const ClassCoursesView = lazy(() => import('./components/ClassCoursesView').then((m) => ({ default: m.ClassCoursesView })));
const CurriculumOverview = lazy(() => import('./components/CurriculumOverview').then((m) => ({ default: m.CurriculumOverview })));
const LabViewport = lazy(() => import('./components/LabViewport').then((m) => ({ default: m.LabViewport })));
const CourseModal = lazy(() => import('./components/CourseModal').then((m) => ({ default: m.CourseModal })));
const ExamModeModal = lazy(() => import('./components/ExamModeModal').then((m) => ({ default: m.ExamModeModal })));
const BacAnnalesModal = lazy(() => import('./components/BacAnnalesModal').then((m) => ({ default: m.BacAnnalesModal })));
const FormulaireBiofModal = lazy(() => import('./components/FormulaireBiofModal').then((m) => ({ default: m.FormulaireBiofModal })));
const PeriodicConverterModal = lazy(() => import('./components/PeriodicConverterModal').then((m) => ({ default: m.PeriodicConverterModal })));
const FlashcardsModal = lazy(() => import('./components/FlashcardsModal').then((m) => ({ default: m.FlashcardsModal })));
const LabAssemblyWorkbench = lazy(() => import('./components/LabAssemblyWorkbench').then((m) => ({ default: m.LabAssemblyWorkbench })));
const GlobalSearchModal = lazy(() => import('./components/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal })));
const ProgressModal = lazy(() => import('./components/ProgressModal').then((m) => ({ default: m.ProgressModal })));
// Chargée à la première ouverture (éditeur mathématique MathLive)
const SciCalculator = lazy(() => import('./components/SciCalculator').then((m) => ({ default: m.SciCalculator })));
const TeacherPanel = lazy(() => import('./components/TeacherPanel').then((m) => ({ default: m.TeacherPanel })));
const LabNotebook = lazy(() => import('./components/LabNotebook').then((m) => ({ default: m.LabNotebook })));
const MathFormula = lazy(() => import('./components/MathFormula').then((m) => ({ default: m.MathFormula })));
const MathText = lazy(() => import('./components/MathFormula').then((m) => ({ default: m.MathText })));

const PROFILE_KEY = 'maroc-virtuallab-profile';
const PROGRESS_KEY = 'maroc-virtuallab-completed';
const THEME_KEY = 'maroc-virtuallab-theme';

const VALID_LEVELS = new Set([
  '1AP', '2AP', '3AP', '4AP', '5AP', '6AP',
  '1AC', '2AC', '3AC',
  'TC', '1BAC', '2BAC',
]);

type AppScreen = 'welcome' | 'courses' | 'lab' | 'overview' | 'freelab';
type InspectorTab = 'manipulate' | 'course' | 'notebook';
type AppTheme = 'light' | 'dark';

type PendingLabRoute = {
  labId: string;
  mode: LabMode;
  hide?: boolean;
  sharedParams?: Record<string, number>;
};

type ParsedRoute =
  | { screen: 'welcome'; invalid?: true }
  | { screen: 'courses'; level: string }
  | ({ screen: 'lab' } & PendingLabRoute)
  | { screen: 'overview' }
  | { screen: 'freelab'; discipline: SandboxDiscipline };

/** /labo-libre/<slug> */
const FREE_LAB_SLUGS: Record<SandboxDiscipline, string> = {
  electricity: 'electricite',
  optics: 'optique',
  chemistry: 'chimie',
};

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return '';
  }
}

function normalizeLevel(raw: string): string | null {
  const upper = raw.trim().toUpperCase();
  return VALID_LEVELS.has(upper) ? upper : null;
}

function defaultStreamForLevel(level: string): string {
  if (level.endsWith('AP') || level.endsWith('AC')) return 'Commun';
  if (level === 'TC') return 'TCS';
  if (level === '1BAC') return 'Sc. Ex';
  return 'PC';
}

function parseBrowserRoute(pathname: string, search: string): ParsedRoute {
  const trimmed = pathname.replace(/\/+$/, '') || '/';
  const lower = trimmed.toLowerCase();

  if (lower === '/' || lower === '/home') {
    return { screen: 'welcome' };
  }
  if (lower === '/programme' || lower === '/officiel') {
    return { screen: 'overview' };
  }
  if (lower === '/labo-libre' || lower.startsWith('/labo-libre/')) {
    const slug = lower.split('/')[2];
    const match = (Object.keys(FREE_LAB_SLUGS) as SandboxDiscipline[]).find((d) => FREE_LAB_SLUGS[d] === slug);
    return { screen: 'freelab', discipline: match ?? 'electricity' };
  }
  if (lower.startsWith('/cours/')) {
    const rawLevel = safeDecode(trimmed.slice('/cours/'.length).split('/')[0] || '');
    const level = normalizeLevel(rawLevel);
    if (level) return { screen: 'courses', level };
  }
  if (lower.startsWith('/lab/')) {
    const rawId = safeDecode(trimmed.slice('/lab/'.length).split('/')[0] || '');
    if (rawId) {
      const qs = new URLSearchParams(search);
      const rawMode = qs.get('mode');
      const mode: LabMode = rawMode === 'real' ? 'real' : rawMode === 'build' ? 'build' : 'lab';
      const hide = qs.get('hide') === '1';
      let sharedParams: Record<string, number> | undefined;
      const rawP = qs.get('p');
      if (rawP) {
        try {
          const parsed = JSON.parse(rawP) as Record<string, unknown>;
          const clean: Record<string, number> = {};
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === 'number' && Number.isFinite(v)) clean[k] = v;
          }
          if (Object.keys(clean).length > 0) sharedParams = clean;
        } catch {
          // ignore invalid shared params
        }
      }
      return { screen: 'lab', labId: rawId, mode, hide, sharedParams };
    }
  }
  return { screen: 'welcome', invalid: true };
}

function pushBrowserUrl(url: string, replace = false) {
  if (typeof window === 'undefined') return;
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === url) return;
  if (replace) {
    window.history.replaceState(null, '', url);
  } else {
    window.history.pushState(null, '', url);
  }
}

function PageLoader({ lang }: { lang: Lang }) {
  return (
    <div className="flex h-full min-h-[200px] w-full flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600 dark:bg-[#0b1020] dark:text-slate-300">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-sky-500/30 border-t-sky-500" />
      <span className="text-xs font-medium">
        {lang === 'ar' ? 'جاري التحميل...' : 'Chargement...'}
      </span>
    </div>
  );
}

function loadTheme(): AppTheme {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    return raw === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function loadProfile(): StudentProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentProfile>;
    if (!parsed.level || !parsed.cycle) return null;
    return {
      name: parsed.name || 'Élève',
      role: parsed.role === 'teacher' ? 'teacher' : 'student',
      cycle: parsed.cycle,
      level: parsed.level,
      stream: parsed.stream || 'Commun',
    };
  } catch {
    return null;
  }
}

function loadCompleted(): string[] {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function getDefaultParams(lab: LabDefinition): Record<string, number> {
  const out: Record<string, number> = {};
  lab.params.forEach((p) => {
    out[p.key] = p.defaultValue;
  });
  return out;
}

function inferCycle(level: string): 'Primaire' | 'Collège' | 'Lycée' {
  if (level.endsWith('AP')) return 'Primaire';
  if (level.endsWith('AC')) return 'Collège';
  return 'Lycée';
}

function getOfficialFileFallback(lab: LabDefinition): string {
  const lv = lab.levels[lab.levels.length - 1]?.toLowerCase() || '2bac';
  if (['1ap', '2ap', '3ap', '4ap', '5ap', '6ap'].includes(lv)) return `docs/curriculum/primaire/${lv}.md`;
  if (['1ac', '2ac', '3ac'].includes(lv)) return `docs/curriculum/college/${lv}.md`;
  return `docs/curriculum/lycee/${lv}.md`;
}

type CoachModule = typeof import('./data/pedagogicalCoach');
let coachModulePromise: Promise<CoachModule> | null = null;
let cachedCoachModule: CoachModule | null = null;

function loadCoachModule(): Promise<CoachModule> {
  if (!coachModulePromise) {
    coachModulePromise = import('./data/pedagogicalCoach').then((mod) => {
      cachedCoachModule = mod;
      return mod;
    });
  }
  return coachModulePromise;
}

const cachedLabPedagogy = new Map<string, LabPedagogy>();

function buildFallbackPedagogy(lab: LabDefinition): LabPedagogy {
  return {
    courseSheet: {
      officialFile: getOfficialFileFallback(lab),
      stream: lab.levels.join(' / '),
      objectives: [{ fr: lab.hypothesis.fr, ar: lab.hypothesis.ar }],
      summary: {
        fr: `Fiche officielle du cours « ${lab.title.fr} » (${lab.curriculumId}). ${lab.hypothesis.fr}`,
        ar: `البطاقة الرسمية لدرس « ${lab.title.ar} » (${lab.curriculumId}). ${lab.hypothesis.ar}`,
      },
      keyPoints: lab.equations.map((eq) => ({ fr: eq, ar: eq })),
      observations: [
        {
          fr: 'Observer la variation des grandeurs mesurables en modifiant un seul paramètre à la fois.',
          ar: 'ملاحظة تغير المقادير الفيزيائية بتغيير متغير واحد في كل مرة.',
        },
      ],
      interpretations: [{ fr: lab.hypothesis.fr, ar: lab.hypothesis.ar }],
      toTest: [
        {
          fr: 'Tester les scénarios préconfigurés et vérifier les lois en unités SI.',
          ar: 'اختبار السيناريوهات الجاهزة والتحقق من القوانين بالوحدات العالمية.',
        },
      ],
    },
    realWorld: {
      title: { fr: `Application réelle : ${lab.title.fr}`, ar: `تطبيق واقعي : ${lab.title.ar}` },
      context: { fr: lab.hypothesis.fr, ar: lab.hypothesis.ar },
      challenge: {
        fr: 'Ajustez les paramètres pour tester le comportement en conditions réelles.',
        ar: 'اضبط المتغيرات لاختبار السلوك في ظروف واقعية.',
      },
      presetParams: getDefaultParams(lab),
    },
  };
}

export default function App() {
  const initialRoute = useMemo<ParsedRoute>(
    () =>
      typeof window !== 'undefined'
        ? parseBrowserRoute(window.location.pathname, window.location.search)
        : { screen: 'welcome' },
    []
  );

  const [lang, setLang] = useState<Lang>('fr');
  const [theme, setTheme] = useState<AppTheme>(() => loadTheme());
  const [profile, setProfile] = useState<StudentProfile | null>(() => {
    const saved = loadProfile();
    if (initialRoute.screen === 'courses') {
      if (!saved || saved.level !== initialRoute.level) {
        return {
          name: saved?.name || 'Élève',
          role: saved?.role ?? 'student',
          cycle: inferCycle(initialRoute.level),
          level: initialRoute.level,
          stream:
            saved?.level === initialRoute.level
              ? saved.stream
              : defaultStreamForLevel(initialRoute.level),
        };
      }
    }
    return saved;
  });
  const [role, setRole] = useState<UserRole>(() => loadProfile()?.role ?? 'student');
  const [completedIds, setCompletedIds] = useState<string[]>(() => loadCompleted());

  useEffect(() => {
    if (initialRoute.screen === 'welcome' && initialRoute.invalid && typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/');
    }
  }, [initialRoute]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));

  const [screen, setScreen] = useState<AppScreen>(initialRoute.screen);
  const [freeLab, setFreeLab] = useState<SandboxDiscipline>(
    initialRoute.screen === 'freelab' ? initialRoute.discipline : 'electricity'
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('manipulate');
  // Phones: the inspector is a bottom sheet, closed at first to leave room for the simulation
  const smallScreen = useSmallScreen();
  const [sheetOpen, setSheetOpen] = useState(false);
  const shownInspectorTab = smallScreen && !sheetOpen ? null : inspectorTab;

  const [labMode, setLabMode] = useState<LabMode>(
    initialRoute.screen === 'lab' ? initialRoute.mode : 'lab'
  );
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [showExamModal, setShowExamModal] = useState(false);
  const [bacAnnalesTrack, setBacAnnalesTrack] = useState<'2BAC' | '1BAC' | 'TC' | '3AC' | null>(null);
  const [showFormulaire, setShowFormulaire] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [showPeriodicModal, setShowPeriodicModal] = useState(false);
  const [showFlashcardsModal, setShowFlashcardsModal] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [showChrono, setShowChrono] = useState(false);
  const [chronoZero, setChronoZero] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showCalc, setShowCalc] = useState(false);
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [hideResults, setHideResults] = useState<boolean>(() =>
    initialRoute.screen === 'lab' ? Boolean(initialRoute.hide) : false
  );
  const [projectorMode, setProjectorMode] = useState(false);
  const [loadedPedagogy, setLoadedPedagogy] = useState<{ labId: string; data: LabPedagogy } | null>(null);
  const [activeBlueprint, setActiveBlueprint] = useState<AssemblyBlueprint | null>(null);
  const [coachMod, setCoachMod] = useState<CoachModule | null>(() => cachedCoachModule);
  const totalLabsCount = TOTAL_LABS_COUNT;
  const [measureTool, setMeasureTool] = useState<'ruler' | 'protractor' | null>(null);
  const [shareToast, setShareToast] = useState<{ text: string } | null>(null);
  const shareTimerRef = useRef<number | null>(null);
  const pendingRealPresetRef = useRef<{ labId: string; sharedParams?: Record<string, number> } | null>(null);

  const viewportBoxRef = useRef<HTMLDivElement>(null);
  const screenshotFnRef = useRef<(() => string | null) | null>(null);

  // Global Ctrl+K / Cmd+K quick search shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSearchModal((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleCapturePng = () => {
    const dataUrl = screenshotFnRef.current?.();
    if (!dataUrl || !activeLab) return;
    playClick();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `MarocVirtualLab-${activeLab.id}.png`;
    a.click();
  };

  const handleToggleFullscreen = () => {
    playClick();
    const el = viewportBoxRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
    if (next) playClick();
  };

  const [activeLab, setActiveLab] = useState<LabDefinition | null>(null);
  const [pendingLabRoute, setPendingLabRoute] = useState<PendingLabRoute | null>(() =>
    initialRoute.screen === 'lab'
      ? {
          labId: initialRoute.labId,
          mode: initialRoute.mode,
          hide: initialRoute.hide,
          sharedParams: initialRoute.sharedParams,
        }
      : null
  );
  const [params, setParams] = useState<Record<string, number>>(() =>
    initialRoute.screen === 'lab' && initialRoute.sharedParams
      ? { ...initialRoute.sharedParams }
      : {}
  );
  const [playing, setPlaying] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const [simTime, setSimTime] = useState(0);

  // Lab keyboard shortcuts: Space (Play/Pause), R (Reset), C (Recenter Camera)
  useEffect(() => {
    if (screen !== 'lab') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'math-field' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'r') {
        setResetSignal((n) => n + 1);
        setSimTime(0);
      } else if (e.key.toLowerCase() === 'c') {
        setCameraResetSignal((n) => n + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen]);

  const isAr = lang === 'ar';
  const currentLevel = profile?.level ?? '2BAC';
  const currentStream = profile?.stream ?? 'PC';

  // True per-lab lazy-loading of pedagogy & pedagogicalCoach ONLY when entering a 3D lab
  useEffect(() => {
    if (screen !== 'lab' || !activeLab) return;
    const cached = cachedLabPedagogy.get(activeLab.id);
    if (cached) {
      setLoadedPedagogy((curr) =>
        curr && curr.labId === activeLab.id && curr.data === cached
          ? curr
          : { labId: activeLab.id, data: cached }
      );
      return;
    }
    let cancelled = false;
    loadLabPedagogyById(activeLab).then((ped) => {
      cachedLabPedagogy.set(activeLab.id, ped);
      if (!cancelled) {
        setLoadedPedagogy({ labId: activeLab.id, data: ped });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [screen, activeLab]);

  useEffect(() => {
    if (screen !== 'lab' || labMode !== 'build' || !activeLab) return;
    if (activeBlueprint && activeBlueprint.labId === activeLab.id) return;
    let cancelled = false;
    import('./data/assemblyBlueprints')
      .then((m) => m.loadAssemblyBlueprint(activeLab))
      .then((bp) => {
        if (!cancelled) setActiveBlueprint(bp);
      });
    return () => {
      cancelled = true;
    };
  }, [screen, labMode, activeLab, activeBlueprint]);

  useEffect(() => {
    if (screen !== 'lab' || coachMod) return;
    let cancelled = false;
    loadCoachModule().then((mod) => {
      if (!cancelled) setCoachMod(mod);
    });
    return () => {
      cancelled = true;
    };
  }, [screen, coachMod]);

  // Apply realWorld presetParams once per-lab pedagogy finishes loading on a direct real-mode lab open
  useEffect(() => {
    if (!loadedPedagogy || !pendingRealPresetRef.current || !activeLab) return;
    if (loadedPedagogy.labId !== activeLab.id) return;
    const pending = pendingRealPresetRef.current;
    pendingRealPresetRef.current = null;
    if (pending.labId !== activeLab.id || labMode !== 'real') return;
    const ped = loadedPedagogy.data;
    setParams(
      pending.sharedParams
        ? { ...ped.realWorld.presetParams, ...pending.sharedParams }
        : { ...ped.realWorld.presetParams }
    );
  }, [loadedPedagogy, activeLab, labMode]);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
  }, []);

  const handleSharePlatform = async () => {
    playClick();
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    const shortText = isAr
      ? `المختبر الافتراضي 3D — ${totalLabsCount} تجربة مجانية في الفيزياء والكيمياء ثلاثية الأبعاد (1AP ← 2BAC)`
      : `Maroc VirtualLab 3D — ${totalLabsCount} expériences de Physique-Chimie en 3D gratuites (1AP → 2BAC BIOF)`;
    const fullMessage = `${shortText} : ${shareUrl}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Maroc VirtualLab 3D',
          text: shortText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard?.writeText(fullMessage);
    } catch {
      // ignore clipboard restrictions
    }
    setShareToast({ text: fullMessage });
    if (shareTimerRef.current !== null) window.clearTimeout(shareTimerRef.current);
    shareTimerRef.current = window.setTimeout(() => setShareToast(null), 5500);
  };

  const saveProfile = useCallback((next: StudentProfile) => {
    setProfile(next);
    setRole(next.role);
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const openLabInternal = useCallback(
    (
      lab: LabDefinition,
      mode: LabMode,
      syncUrl: boolean,
      opts?: { hide?: boolean; sharedParams?: Record<string, number> }
    ) => {
      setPendingLabRoute(null);
      setActiveLab(lab);
      setLabMode(mode);
      let baseParams = getDefaultParams(lab);
      if (mode === 'real') {
        const cachedPed = cachedLabPedagogy.get(lab.id);
        if (cachedPed) {
          baseParams = { ...cachedPed.realWorld.presetParams };
          pendingRealPresetRef.current = null;
        } else {
          pendingRealPresetRef.current = { labId: lab.id, sharedParams: opts?.sharedParams };
        }
      } else {
        pendingRealPresetRef.current = null;
      }
      setParams(opts?.sharedParams ? { ...baseParams, ...opts.sharedParams } : baseParams);
      setHideResults(Boolean(opts?.hide));
      setInspectorTab('manipulate');
      setSheetOpen(false);
      setPlaying(true);
      setSimTime(0);
      setResetSignal((n) => n + 1);
      setScreen('lab');
      if (syncUrl) {
        const qs = new URLSearchParams();
        if (mode === 'real' || mode === 'build') qs.set('mode', mode);
        if (opts?.hide) qs.set('hide', '1');
        const query = qs.toString();
        pushBrowserUrl(`/lab/${lab.id}${query ? `?${query}` : ''}`);
      }
    },
    []
  );

  // Lazily resolve direct /lab/:id visits or popstate lab routes by loading ONLY that single lab's chunk
  useEffect(() => {
    if (!pendingLabRoute) return;
    let cancelled = false;
    const target = pendingLabRoute;
    loadLabDefinitionById(target.labId).then((lab) => {
      if (cancelled) return;
      if (lab) {
        openLabInternal(lab, target.mode, false, {
          hide: target.hide,
          sharedParams: target.sharedParams,
        });
      } else {
        setPendingLabRoute(null);
        setActiveLab(null);
        setHideResults(false);
        setScreen('welcome');
        pushBrowserUrl('/', true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [pendingLabRoute, openLabInternal]);

  // Sync with Browser Back / Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const route = parseBrowserRoute(window.location.pathname, window.location.search);
      setProjectorMode(false);
      setShowCourseModal(false);
      setShowExamModal(false);
      setBacAnnalesTrack(null);
      setShowFormulaire(false);
      setShowPeriodicModal(false);
      setShowFlashcardsModal(false);
      setShowSearchModal(false);
      setShowProgressModal(false);
      if (route.screen === 'welcome') {
        setPendingLabRoute(null);
        setHideResults(false);
        setScreen('welcome');
      } else if (route.screen === 'overview') {
        setPendingLabRoute(null);
        setHideResults(false);
        setScreen('overview');
      } else if (route.screen === 'freelab') {
        setPendingLabRoute(null);
        setHideResults(false);
        setFreeLab(route.discipline);
        setScreen('freelab');
      } else if (route.screen === 'courses') {
        setPendingLabRoute(null);
        setHideResults(false);
        setProfile((prev) => {
          if (prev && prev.level === route.level) return prev;
          const updated: StudentProfile = {
            name: prev?.name || 'Élève',
            role: prev?.role ?? 'student',
            cycle: inferCycle(route.level),
            level: route.level,
            stream: defaultStreamForLevel(route.level),
          };
          try {
            localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
          } catch {
            // ignore
          }
          return updated;
        });
        setScreen('courses');
      } else if (route.screen === 'lab') {
        setScreen('lab');
        setPendingLabRoute({
          labId: route.labId,
          mode: route.mode,
          hide: route.hide,
          sharedParams: route.sharedParams,
        });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openFreeLab = (discipline: SandboxDiscipline) => {
    playClick();
    setPendingLabRoute(null);
    setHideResults(false);
    setProjectorMode(false);
    setFreeLab(discipline);
    setScreen('freelab');
    // Switching bench inside the page should not add a step to the Back button
    pushBrowserUrl(`/labo-libre/${FREE_LAB_SLUGS[discipline]}`, screen === 'freelab');
  };

  const handleStartFromWelcome = (nextProfile: StudentProfile) => {
    saveProfile(nextProfile);
    setPendingLabRoute(null);
    setHideResults(false);
    setProjectorMode(false);
    setScreen('courses');
    pushBrowserUrl(`/cours/${nextProfile.level.toLowerCase()}`);
  };

  const handleChangeLevel = (nextLevel: string, nextStream: string) => {
    const updated: StudentProfile = {
      name: profile?.name ?? (role === 'teacher' ? (isAr ? 'أستاذ' : 'Professeur') : isAr ? 'تلميذ' : 'Élève'),
      role,
      cycle: inferCycle(nextLevel),
      level: nextLevel,
      stream: nextStream,
    };
    saveProfile(updated);
    if (screen === 'courses') {
      pushBrowserUrl(`/cours/${nextLevel.toLowerCase()}`);
    }
  };

  const toggleRole = (nextRole: UserRole) => {
    setRole(nextRole);
    if (nextRole === 'student') {
      setHideResults(false);
      setProjectorMode(false);
    }
    if (profile) {
      saveProfile({ ...profile, role: nextRole });
    }
  };

  const pedagogy = useMemo<LabPedagogy | null>(() => {
    if (!activeLab) return null;
    if (loadedPedagogy && loadedPedagogy.labId === activeLab.id) {
      return loadedPedagogy.data;
    }
    const cached = cachedLabPedagogy.get(activeLab.id);
    if (cached) return cached;
    return buildFallbackPedagogy(activeLab);
  }, [activeLab, loadedPedagogy]);

  const handleOpenLabFromAnnales = useCallback(
    (labId: string, preset?: Record<string, number>) => {
      playClick();
      setBacAnnalesTrack(null);
      loadLabDefinitionById(labId).then((lab) => {
        if (!lab) return;
        openLabInternal(lab, 'lab', true, preset ? { sharedParams: preset } : undefined);
      });
    },
    [openLabInternal]
  );

  const launchLab = (lab: LabDefinition, mode: LabMode = 'lab') => {
    openLabInternal(lab, mode, true);
  };

  const switchLabMode = (mode: LabMode) => {
    if (!activeLab || !pedagogy) return;
    setLabMode(mode);
    setResetSignal((n) => n + 1);
    setSimTime(0);
    setParams(mode === 'real' ? { ...pedagogy.realWorld.presetParams } : getDefaultParams(activeLab));
    const qs = new URLSearchParams();
    if (mode === 'real' || mode === 'build') qs.set('mode', mode);
    if (hideResults) qs.set('hide', '1');
    const query = qs.toString();
    pushBrowserUrl(`/lab/${activeLab.id}${query ? `?${query}` : ''}`);
  };

  const safeParams = useMemo(
    () => (activeLab ? { ...getDefaultParams(activeLab), ...params } : {}),
    [activeLab, params]
  );

  const computed = useMemo(
    () => (activeLab ? activeLab.compute(safeParams, simTime) : null),
    [activeLab, safeParams, simTime]
  );
  const goalCheck =
    labMode === 'real' && pedagogy?.realWorld.checkGoal ? pedagogy.realWorld.checkGoal(safeParams) : null;

  // Guided Pedagogical Objectives & Non-Blocking Live Coaching Toasts
  const coachScopeKey = activeLab ? `${activeLab.id}:${labMode}` : '';
  const [activeCoachScope, setActiveCoachScope] = useState(coachScopeKey);
  const [touchedKeys, setTouchedKeys] = useState<Set<string>>(() => new Set());
  const [extremeHits, setExtremeHits] = useState<Set<string>>(() => new Set());
  const [achievedStepIds, setAchievedStepIds] = useState<Set<string>>(() => new Set());
  const [coachToast, setCoachToast] = useState<CoachToastMessage | null>(null);
  const lastToastIdRef = useRef<string>('');
  const toastTimerRef = useRef<number | null>(null);
  const debounceCoachRef = useRef<number | null>(null);
  const masteryCelebratedRef = useRef<string>('');

  // Reset coaching discovery state when switching lab or mode
  useEffect(() => {
    setTouchedKeys(new Set());
    setExtremeHits(new Set());
    setAchievedStepIds(new Set());
    setCoachToast(null);
    lastToastIdRef.current = '';
    masteryCelebratedRef.current = '';
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    if (debounceCoachRef.current) window.clearTimeout(debounceCoachRef.current);
    setActiveCoachScope(coachScopeKey);
  }, [coachScopeKey]);

  const showCoachToast = useCallback((msg: CoachToastMessage) => {
    if (lastToastIdRef.current === msg.id) return;
    lastToastIdRef.current = msg.id;
    setCoachToast(msg);
    if (msg.kind === 'discovery') playSuccess();
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setCoachToast((curr) => (curr?.id === msg.id ? null : curr));
      if (lastToastIdRef.current === msg.id) lastToastIdRef.current = '';
    }, 4500);
  }, []);

  const handleParamChange = useCallback(
    (key: string, value: number) => {
      if (!activeLab) return;
      const nextParams = { ...safeParams, [key]: value };
      setParams((prev) => ({ ...prev, [key]: value }));

      setTouchedKeys((prev) => {
        if (prev.has(key)) return prev;
        const next = new Set(prev);
        next.add(key);
        return next;
      });

      const pDef = activeLab.params.find((p) => p.key === key);
      if (pDef && pDef.type !== 'select' && pDef.max > pDef.min) {
        const ratio = (value - pDef.min) / (pDef.max - pDef.min);
        if (ratio <= 0.25 || ratio >= 0.75) {
          const tag = ratio <= 0.25 ? `${key}:low` : `${key}:high`;
          setExtremeHits((prev) => {
            if (prev.has(tag)) return prev;
            const next = new Set(prev);
            next.add(tag);
            return next;
          });
        }
      }

      if (debounceCoachRef.current) window.clearTimeout(debounceCoachRef.current);
      if (pDef?.type === 'select') {
        const coach = cachedCoachModule ?? coachMod;
        const msg = coach?.evaluateCoachingToast(activeLab, key, value, nextParams);
        if (msg) showCoachToast(msg);
      } else {
        debounceCoachRef.current = window.setTimeout(() => {
          const coach = cachedCoachModule ?? coachMod;
          const msg = coach?.evaluateCoachingToast(activeLab, key, value, nextParams);
          if (msg) showCoachToast(msg);
        }, 120);
      }
    },
    [activeLab, safeParams, coachMod, showCoachToast]
  );

  const handleApplyScenario = useCallback(
    (scenarioParams: Record<string, number>) => {
      if (!activeLab) return;
      const nextParams = { ...getDefaultParams(activeLab), ...scenarioParams };
      setParams({ ...scenarioParams });
      setResetSignal((n) => n + 1);
      const keys = Object.keys(scenarioParams);
      setTouchedKeys((prev) => {
        const next = new Set(prev);
        keys.forEach((k) => next.add(k));
        return next;
      });
      const newExtremeTags: string[] = [];
      for (const k of keys) {
        const pDef = activeLab.params.find((p) => p.key === k);
        if (pDef && pDef.type !== 'select' && pDef.max > pDef.min) {
          const ratio = (scenarioParams[k] - pDef.min) / (pDef.max - pDef.min);
          if (ratio <= 0.25 || ratio >= 0.75) {
            newExtremeTags.push(ratio <= 0.25 ? `${k}:low` : `${k}:high`);
          }
        }
      }
      if (newExtremeTags.length > 0) {
        setExtremeHits((prev) => {
          let changed = false;
          for (const tag of newExtremeTags) {
            if (!prev.has(tag)) {
              changed = true;
              break;
            }
          }
          if (!changed) return prev;
          const next = new Set(prev);
          newExtremeTags.forEach((tag) => next.add(tag));
          return next;
        });
      }
      const coach = cachedCoachModule ?? coachMod;
      for (const k of keys) {
        const msg = coach?.evaluateCoachingToast(activeLab, k, scenarioParams[k], nextParams);
        if (msg) {
          showCoachToast(msg);
          break;
        }
      }
    },
    [activeLab, coachMod, showCoachToast]
  );

  const objectivePlan = useMemo<LabObjectivePlan | null>(
    () => (activeLab && coachMod ? coachMod.getLabObjectivePlan(activeLab) : null),
    [activeLab, coachMod]
  );

  // Persist discovery steps cumulatively so visiting -12°C then 110°C keeps both checked!
  useEffect(() => {
    if (!activeLab || activeCoachScope !== coachScopeKey || labMode !== 'lab' || !objectivePlan) return;
    const newlyDone: string[] = [];
    for (const s of objectivePlan.steps) {
      if (!achievedStepIds.has(s.id) && s.check(safeParams, touchedKeys, extremeHits)) {
        newlyDone.push(s.id);
      }
    }
    if (newlyDone.length > 0) {
      setAchievedStepIds((prev) => {
        const next = new Set(prev);
        newlyDone.forEach((id) => next.add(id));
        return next;
      });
    }
  }, [activeLab, activeCoachScope, coachScopeKey, labMode, objectivePlan, safeParams, touchedKeys, extremeHits, achievedStepIds]);

  const stepStates = useMemo(
    () =>
      objectivePlan && activeCoachScope === coachScopeKey
        ? objectivePlan.steps.map((s) => ({
            ...s,
            done: achievedStepIds.has(s.id) || s.check(safeParams, touchedKeys, extremeHits),
          }))
        : objectivePlan
          ? objectivePlan.steps.map((s) => ({ ...s, done: false }))
          : [],
    [objectivePlan, activeCoachScope, coachScopeKey, safeParams, touchedKeys, extremeHits, achievedStepIds]
  );
  const doneStepsCount = stepStates.filter((s) => s.done).length;

  useEffect(() => {
    if (!activeLab || activeCoachScope !== coachScopeKey || labMode !== 'lab') return;
    if (doneStepsCount === stepStates.length && stepStates.length > 0) {
      if (masteryCelebratedRef.current !== coachScopeKey) {
        masteryCelebratedRef.current = coachScopeKey;
        showCoachToast({
          id: `mastery-${activeLab.id}`,
          kind: 'discovery',
          title: {
            fr: '🎯 Objectif du cours maîtrisé (3/3) !',
            ar: '🎯 تم إتقان هدف الدرس (3/3)!',
          },
          body: {
            fr: 'Bravo ! Tu as vérifié la loi de ce TP. Passe maintenant au mode « Application Réelle » pour relever le défi.',
            ar: 'أحسنت! لقد تحققت من قانون هذه التجربة. انتقل الآن إلى وضع «تطبيق واقعي» لخوض التحدي.',
          },
        });
      }
    }
  }, [activeLab, activeCoachScope, coachScopeKey, labMode, doneStepsCount, stepStates.length, showCoachToast]);

  useEffect(() => {
    if (activeLab && goalCheck?.passed && !completedIds.includes(activeLab.id)) {
      playVictory();
      const next = [...completedIds, activeLab.id];
      setCompletedIds(next);
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  }, [goalCheck?.passed, activeLab, completedIds]);

  if (screen === 'welcome') {
    return (
      <Suspense fallback={<div className="h-screen w-screen"><PageLoader lang={lang} /></div>}>
        <WelcomeScreen
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'fr' ? 'ar' : 'fr'))}
          theme={theme}
          onToggleTheme={toggleTheme}
          initialProfile={profile}
          onStart={handleStartFromWelcome}
          onOpenFreeLab={openFreeLab}
        />
      </Suspense>
    );
  }

  const accentClasses: Record<string, string> = {
    sky: 'text-sky-600 dark:text-sky-400',
    emerald: 'text-emerald-600 dark:text-emerald-400',
    amber: 'text-amber-600 dark:text-amber-400',
    rose: 'text-rose-600 dark:text-rose-400',
  };

  const selectInspectorTab = (tab: InspectorTab) => {
    // Tapping the tab already shown closes the sheet again
    setSheetOpen(shownInspectorTab !== tab);
    setInspectorTab(tab);
  };

  const goToCourses = () => {
    setPendingLabRoute(null);
    setProjectorMode(false);
    setScreen('courses');
    pushBrowserUrl(`/cours/${currentLevel.toLowerCase()}`);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex h-screen w-screen flex-col overflow-hidden bg-slate-50 text-slate-900 transition-colors duration-300 dark:bg-[#0b1020] dark:text-slate-100"
    >
      {/* Clean, Minimal Top Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-4 shadow-sm shadow-slate-200/50 backdrop-blur dark:border-slate-800/80 dark:bg-[#0d1426] dark:shadow-none">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              playClick();
              setShowToolsMenu(true);
            }}
            aria-haspopup="dialog"
            aria-expanded={showToolsMenu}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-100 text-slate-700 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700/80 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:border-sky-500/60 dark:hover:text-sky-300"
            title={isAr ? 'قائمة الأدوات' : 'Menu des outils'}
            aria-label={isAr ? 'قائمة الأدوات' : 'Menu des outils'}
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            onClick={() => {
              setPendingLabRoute(null);
              setScreen('welcome');
              pushBrowserUrl('/');
            }}
            className="shrink-0 rounded-xl transition hover:opacity-90"
            title={isAr ? 'المختبر الافتراضي 3D — الصفحة الرئيسية' : 'Maroc VirtualLab 3D — Accueil'}
            aria-label={isAr ? 'المختبر الافتراضي 3D — الصفحة الرئيسية' : 'Maroc VirtualLab 3D — Accueil'}
          >
            <BrandLogo size={36} className="shrink-0" />
          </button>

          {screen !== 'courses' ? (
            <button
              onClick={goToCourses}
              className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 sm:inline-flex sm:px-3 dark:border-slate-700/80 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:border-sky-500/60 dark:hover:bg-slate-800 dark:hover:text-sky-300"
            >
              <ArrowLeft className={`h-3.5 w-3.5 ${isAr ? 'rotate-180' : ''}`} />
              <span>{isAr ? `دروس ${currentLevel}` : `Mes cours (${currentLevel})`}</span>
            </button>
          ) : null}
        </div>

        {/* Global Quick Search (Ctrl+K): centred bar on wide screens, icon next to the others below */}
        <button
          onClick={() => {
            playClick();
            setShowSearchModal(true);
          }}
          className="inline-flex h-9 w-9 min-w-9 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-100/80 text-xs font-medium text-slate-600 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 lg:w-56 lg:justify-start lg:px-3 xl:w-96 2xl:w-[30rem] dark:border-slate-700/80 dark:bg-slate-800/40 dark:text-slate-300 dark:hover:border-sky-500/60 dark:hover:bg-slate-800"
          title={isAr ? 'بحث سريع في جميع الدروس (Ctrl+K)' : 'Recherche rapide (Ctrl+K)'}
          aria-label={isAr ? 'بحث سريع في جميع الدروس' : 'Recherche rapide'}
        >
          <Search className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <span className="hidden truncate lg:inline">
            {isAr ? 'ابحث عن درس أو تجربة…' : 'Rechercher un cours ou un TP…'}
          </span>
          <kbd className="ms-auto hidden shrink-0 rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[10px] text-slate-500 xl:inline dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400">
            Ctrl K
          </kbd>
        </button>

        <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2 lg:flex-1">
          {/* Mobile compact Role Toggle (< md) */}
          <button
            onClick={() => toggleRole(role === 'teacher' ? 'student' : 'teacher')}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition md:hidden ${
              role === 'teacher'
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-500/50 dark:bg-indigo-500/20 dark:text-indigo-200'
                : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-200'
            }`}
            title={role === 'teacher' ? (isAr ? 'تبديل إلى وضع التلميذ' : 'Passer en mode Élève') : isAr ? 'تبديل إلى وضع الأستاذ' : 'Passer en mode Professeur'}
          >
            {role === 'teacher' ? <GraduationCap className="h-3.5 w-3.5" /> : <BookOpenCheck className="h-3.5 w-3.5" />}
          </button>

          {/* Clean Role Switch (Desktop) */}
          <div className="hidden rounded-lg border border-slate-200 bg-slate-100 p-0.5 md:inline-flex dark:border-slate-700/80 dark:bg-[#0b1020]">
            <button
              onClick={() => toggleRole('student')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                role === 'student'
                  ? 'bg-white text-emerald-700 shadow-sm dark:bg-emerald-500/25 dark:text-emerald-200 dark:shadow-none'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <BookOpenCheck className="h-3.5 w-3.5" />
              {isAr ? 'تلميذ' : 'Élève'}
            </button>
            <button
              onClick={() => toggleRole('teacher')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                role === 'teacher'
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-indigo-500/25 dark:text-indigo-200 dark:shadow-none'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              {isAr ? 'أستاذ' : 'Professeur'}
            </button>
          </div>

          {/* Icon-only actions: the name is in the tooltip / aria-label */}
          {screen === 'lab' && (
            <HeaderIconButton
              label={isAr ? 'آلة حاسبة علمية SI' : 'Calculatrice SI'}
              pressed={showCalc}
              onClick={() => setShowCalc((v) => !v)}
            >
              <Calculator className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </HeaderIconButton>
          )}

          {/* Sound & share move into the tools menu on phones */}
          <HeaderIconButton
            className="hidden sm:inline-flex"
            label={soundOn ? (isAr ? 'كتم الصوت' : 'Couper les sons') : isAr ? 'تفعيل الصوت' : 'Activer les sons'}
            onClick={toggleSound}
          >
            {soundOn ? (
              <Volume2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-slate-400 dark:text-slate-500" />
            )}
          </HeaderIconButton>

          <HeaderIconButton
            className="hidden sm:inline-flex"
            label={isAr ? 'مشاركة المختبر الافتراضي' : 'Partager Maroc VirtualLab 3D'}
            onClick={handleSharePlatform}
          >
            <Share2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </HeaderIconButton>

          <HeaderIconButton
            label={
              theme === 'dark'
                ? isAr
                  ? 'التبديل إلى الوضع النهاري'
                  : 'Passer au mode clair'
                : isAr
                  ? 'التبديل إلى الوضع الليلي'
                  : 'Passer au mode sombre'
            }
            onClick={toggleTheme}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </HeaderIconButton>

          <HeaderIconButton
            label={isAr ? 'Passer en français' : 'التبديل إلى العربية (Arabe)'}
            onClick={() => setLang((l) => (l === 'fr' ? 'ar' : 'fr'))}
          >
            <Languages className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          </HeaderIconButton>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-h-0 flex-1 overflow-hidden">
        {screen === 'courses' && (
          <Suspense fallback={<PageLoader lang={lang} />}>
            <ClassCoursesView
              lang={lang}
              theme={theme}
              level={currentLevel}
              stream={currentStream}
              role={role}
              studentName={profile?.name}
              completedIds={completedIds}
              onChangeLevel={handleChangeLevel}
              onLaunchLab={(lab, mode) => launchLab(lab, mode ?? 'lab')}
              onOpenFullIndex={() => {
                setScreen('overview');
                pushBrowserUrl('/programme');
              }}
              onStartExam={() => {
                playClick();
                setShowExamModal(true);
              }}
              onOpenFreeLab={openFreeLab}
            />
          </Suspense>
        )}

        {screen === 'freelab' && (
          <div className="flex h-full flex-col">
            <Suspense fallback={<PageLoader lang={lang} />}>
              <FreeSandbox
                lang={lang}
                discipline={freeLab}
                onDisciplineChange={openFreeLab}
                isTeacher={role === 'teacher'}
              />
            </Suspense>
          </div>
        )}

        {screen === 'overview' && (
          <div className="h-full">
            <Suspense fallback={<PageLoader lang={lang} />}>
              <CurriculumOverview
                lang={lang}
                onSelectLab={(lab) => launchLab(lab, 'lab')}
                onSelectLevel={(lvl) => {
                  handleChangeLevel(lvl, defaultStreamForLevel(lvl));
                  setScreen('courses');
                  pushBrowserUrl(`/cours/${lvl.toLowerCase()}`);
                }}
              />
            </Suspense>
          </div>
        )}

        {screen === 'lab' && (!activeLab || !pedagogy || !computed || pendingLabRoute) && (
          <PageLoader lang={lang} />
        )}

        {screen === 'lab' && activeLab && pedagogy && computed && !pendingLabRoute && (
          <div className="flex h-full flex-col md:flex-row">
            {/* Spacious 3D Viewport (~65–72% width even on scaled laptops!) */}
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden md:min-h-[300px]">
              {/* Clean Lab Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-4 py-2 dark:border-slate-800/80 dark:bg-[#0f172a]/90">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[10px]">
                    <span className="rounded bg-sky-100 px-1.5 py-0.5 font-mono font-semibold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                      {activeLab.levels.join(' / ')} • {activeLab.semester}
                    </span>
                    <span className="truncate font-mono text-slate-500">{activeLab.curriculumId}</span>
                  </div>
                  <h1 className={`mt-0.5 truncate font-bold text-slate-900 dark:text-white ${projectorMode ? 'text-lg' : 'text-sm'}`}>
                    {activeLab.title[lang]}
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Triple Mode Switcher: Labo / Réel / Montage Libre */}
                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-[#0b1020]">
                    <button
                      onClick={() => switchLabMode('lab')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                        labMode === 'lab'
                          ? 'bg-white text-sky-700 shadow-sm dark:bg-sky-500/25 dark:text-sky-200 dark:shadow-none'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      <FlaskConical className="h-3 w-3" />
                      {isAr ? 'وضع المختبر' : 'Mode Labo'}
                    </button>
                    <button
                      onClick={() => switchLabMode('real')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                        labMode === 'real'
                          ? 'bg-white text-amber-700 shadow-sm dark:bg-amber-500/25 dark:text-amber-200 dark:shadow-none'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      <Globe2 className="h-3 w-3" />
                      {isAr ? 'تطبيق واقعي' : 'Application Réelle'}
                    </button>
                    <button
                      onClick={() => switchLabMode('build')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        labMode === 'build'
                          ? 'bg-white text-emerald-700 shadow-sm dark:bg-emerald-500/25 dark:text-emerald-200 dark:shadow-none'
                          : 'text-slate-600 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-300'
                      }`}
                      title={isAr ? 'ركّب التجربة بنفسك أو أنشئ دارة حرة' : 'Assembler les composants soi-même ou paillasse libre'}
                    >
                      <Wrench className="h-3 w-3" />
                      {isAr ? 'تركيب التجربة' : 'Mode Montage'}
                    </button>
                  </div>

                  {/* Playback Controls */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPlaying((p) => !p)}
                      className="rounded-lg border border-slate-200 bg-slate-100 p-1.5 text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:bg-slate-700"
                      title={playing ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل' : 'Play'}
                    >
                      {playing ? (
                        <Pause className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      ) : (
                        <Play className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      )}
                    </button>
                    <button
                      onClick={() => {
                        setResetSignal((n) => n + 1);
                        setSimTime(0);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-100 p-1.5 text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
                      title={isAr ? 'إعادة التجربة' : 'Réinitialiser'}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setCameraResetSignal((n) => n + 1)}
                      className="rounded-lg border border-slate-200 bg-slate-100 p-1.5 text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
                      title={isAr ? 'توسيط الكاميرا' : 'Recentrer la caméra'}
                    >
                      <Camera className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        playClick();
                        setShowChrono((v) => !v);
                        setChronoZero(simTime);
                      }}
                      className={`rounded-lg border p-1.5 transition ${
                        showChrono
                          ? 'border-sky-400 bg-sky-100 text-sky-700 dark:border-sky-500/60 dark:bg-sky-500/20 dark:text-sky-300'
                          : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700'
                      }`}
                      title={isAr ? 'كرونومتر افتراضي' : 'Chronomètre virtuel'}
                    >
                      <Timer className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        playClick();
                        setMeasureTool((t) => (t === 'ruler' ? null : 'ruler'));
                      }}
                      className={`rounded-lg border p-1.5 transition ${
                        measureTool === 'ruler'
                          ? 'border-sky-400 bg-sky-100 text-sky-700 dark:border-sky-500/60 dark:bg-sky-500/20 dark:text-sky-300'
                          : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700'
                      }`}
                      title={isAr ? 'مسطرة افتراضية مدرجة' : 'Règle graduée virtuelle'}
                    >
                      <Ruler className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => {
                        playClick();
                        setMeasureTool((t) => (t === 'protractor' ? null : 'protractor'));
                      }}
                      className={`rounded-lg border p-1.5 transition ${
                        measureTool === 'protractor'
                          ? 'border-sky-400 bg-sky-100 text-sky-700 dark:border-sky-500/60 dark:bg-sky-500/20 dark:text-sky-300'
                          : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700'
                      }`}
                      title={isAr ? 'منقلة افتراضية 180°' : 'Rapporteur optique 180°'}
                    >
                      <Compass className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={handleCapturePng}
                      className="rounded-lg border border-slate-200 bg-slate-100 p-1.5 text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
                      title={isAr ? 'التقاط صورة PNG للمختبر 3D' : 'Capturer en PNG 3D'}
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={handleToggleFullscreen}
                      className="rounded-lg border border-slate-200 bg-slate-100 p-1.5 text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
                      title={isFullscreen ? (isAr ? 'خروج من ملء الشاشة' : 'Quitter plein écran') : isAr ? 'ملء الشاشة 3D' : 'Plein écran 3D'}
                    >
                      {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* 3D Canvas OR Interactive Assembly Workbench (Mode Montage) */}
              <div ref={viewportBoxRef} className="relative min-w-0 flex-1 overflow-y-auto">
                {labMode === 'build' ? (
                  <Suspense fallback={<PageLoader lang={lang} />}>
                    {activeBlueprint && activeBlueprint.labId === activeLab.id ? (
                      <LabAssemblyWorkbench
                        lab={activeLab}
                        blueprint={activeBlueprint}
                        lang={lang}
                        onLaunchAssembledLab={() => {
                          playSuccess();
                          switchLabMode('lab');
                        }}
                      />
                    ) : (
                      <PageLoader lang={lang} />
                    )}
                  </Suspense>
                ) : (
                  <>
                    <Suspense
                      fallback={
                        <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#0a0f1f] text-slate-200">
                          <div className="h-8 w-8 animate-spin rounded-full border-2 border-sky-400/30 border-t-sky-400" />
                          <div className="text-xs font-medium tracking-wide text-sky-200">
                            {isAr ? 'جاري تحميل المختبر 3D...' : 'Chargement de la scène 3D...'}
                          </div>
                        </div>
                      }
                    >
                      <LabViewport
                        key={`${activeLab.id}-${labMode}`}
                        labId={`${activeLab.id}-${labMode}`}
                        lang={lang}
                        params={safeParams}
                        playing={playing}
                        hideLabels={hideResults}
                        resetSignal={resetSignal}
                        cameraResetSignal={cameraResetSignal}
                        createScene={() => createSceneForLabLazy(activeLab, labMode)}
                        onSimTime={setSimTime}
                        onScreenshotReady={(fn) => {
                          screenshotFnRef.current = fn;
                        }}
                      />
                    </Suspense>

                    {showChrono && (
                      <div className="absolute end-3 top-3 flex items-center gap-2 rounded-lg border border-sky-300/80 bg-white/92 px-3 py-1.5 font-mono text-xs font-bold text-slate-800 shadow-md backdrop-blur dark:border-sky-500/40 dark:bg-[#0b1020]/90 dark:text-sky-200">
                        <Timer className="h-3.5 w-3.5 text-sky-500" />
                        <span dir="ltr">{Math.max(0, simTime - chronoZero).toFixed(2)} s</span>
                        <button
                          onClick={() => setChronoZero(simTime)}
                          className="rounded bg-sky-100 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-sky-700 hover:bg-sky-200 dark:bg-sky-500/20 dark:text-sky-300"
                        >
                          0.00
                        </button>
                      </div>
                    )}

                    {computed.statusNote && !hideResults && (
                      <div className="pointer-events-none absolute start-3 top-3 max-w-[75%] rounded-lg border border-sky-300/80 bg-white/90 px-3 py-1.5 text-xs font-semibold text-sky-800 shadow-md backdrop-blur dark:border-sky-500/30 dark:bg-[#0b1020]/85 dark:text-sky-300 dark:shadow-lg">
                        {computed.statusNote[lang].replace(/\u20D7/g, '')}
                      </div>
                    )}

                    {measureTool && (
                      <Suspense fallback={null}>
                        <VirtualMeasureOverlay
                          mode={measureTool}
                          lang={lang}
                          onClose={() => setMeasureTool(null)}
                        />
                      </Suspense>
                    )}
                  </>
                )}

                {coachToast && (
                  <Suspense fallback={null}>
                    <CoachingToast
                      message={coachToast}
                      lang={lang}
                      onDismiss={() => setCoachToast(null)}
                    />
                  </Suspense>
                )}

                {labMode !== 'build' && (
                  <div className="pointer-events-none absolute bottom-2.5 end-3 rounded-lg bg-white/85 px-2.5 py-1 text-[10px] font-medium text-slate-600 shadow-sm backdrop-blur dark:bg-[#0b1020]/75 dark:text-slate-400 dark:shadow-none">
                    {isAr ? 'اسحب للدوران • عجلة الفأرة للتكبير' : 'Glisser : orbite • Molette : zoom'}
                  </div>
                )}
              </div>
            </div>

            {/* Clean, Decluttered 3-Tab Right Inspector Panel */}
            <InspectorSheet
              lang={lang}
              open={sheetOpen}
              onOpenChange={setSheetOpen}
              className={projectorMode ? 'md:w-[360px] lg:w-[400px]' : 'md:w-[335px] lg:w-[375px] xl:w-[400px]'}
              tabs={
                <div className="grid shrink-0 grid-cols-3 gap-1 px-1.5 pb-1.5 text-xs font-semibold md:pt-1.5">
                  <button
                    onClick={() => selectInspectorTab('manipulate')}
                    aria-pressed={shownInspectorTab === 'manipulate'}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                      shownInspectorTab === 'manipulate'
                        ? 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-transparent dark:hover:text-slate-200'
                    }`}
                  >
                    <Sliders className="h-3.5 w-3.5" />
                    {isAr ? 'المناولة' : 'Manipuler'}
                  </button>
                  <button
                    onClick={() => selectInspectorTab('course')}
                    aria-pressed={shownInspectorTab === 'course'}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                      shownInspectorTab === 'course'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-transparent dark:hover:text-slate-200'
                    }`}
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    {isAr ? 'الدرس' : 'Cours'}
                  </button>
                  <button
                    onClick={() => selectInspectorTab('notebook')}
                    aria-pressed={shownInspectorTab === 'notebook'}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                      shownInspectorTab === 'notebook'
                        ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-transparent dark:hover:text-slate-200'
                    }`}
                  >
                    <ClipboardList className="h-3.5 w-3.5" />
                    {role === 'teacher' ? (isAr ? 'الأستاذ' : 'Prof & TP') : isAr ? 'الدفتر' : 'Cahier TP'}
                  </button>
                </div>
              }
            >
                {inspectorTab === 'manipulate' && (
                  <>
                    {/* Guided Pedagogical Objective Card (Mode Labo) */}
                    {labMode === 'lab' && objectivePlan && (
                      <div className="space-y-2 rounded-xl border border-sky-200/90 bg-gradient-to-br from-sky-50/90 via-white to-emerald-50/60 p-3 text-xs shadow-sm dark:border-sky-500/30 dark:from-sky-500/10 dark:via-[#0d1426] dark:to-emerald-500/10">
                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-1.5 font-bold text-sky-800 dark:text-sky-300">
                            <Target className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                            <span>{isAr ? 'هدف التجربة في الدرس' : 'Objectif du cours'}</span>
                          </div>
                          <span
                            dir="ltr"
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              doneStepsCount === stepStates.length
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300'
                                : 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300'
                            }`}
                          >
                            {doneStepsCount}/{stepStates.length}
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-200">
                          {objectivePlan.mission[lang]}
                        </p>
                        <ul className="space-y-1">
                          {stepStates.map((st) => (
                            <li
                              key={st.id}
                              className={`flex items-start gap-1.5 text-[11px] transition-colors ${
                                st.done
                                  ? 'font-medium text-emerald-700 dark:text-emerald-300'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              <CheckCircle2
                                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                  st.done ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'
                                }`}
                              />
                              <span>{st.label[lang]}</span>
                            </li>
                          ))}
                        </ul>
                        {doneStepsCount === stepStates.length && (
                          <button
                            type="button"
                            onClick={() => switchLabMode('real')}
                            className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-1.5 text-[11px] font-bold text-white shadow-sm transition hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950"
                          >
                            <Globe2 className="h-3.5 w-3.5" />
                            {isAr ? 'ممتاز! جرّب الآن التطبيق الواقعي' : 'Bravo ! Passer au défi Application Réelle'}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Compact Real-World Challenge Banner (only in Application Réelle mode) */}
                    {labMode === 'real' && (
                      <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs dark:border-amber-500/40 dark:bg-amber-500/10">
                        <div className="font-semibold text-amber-800 dark:text-amber-300">{pedagogy.realWorld.title[lang]}</div>
                        <p className="text-slate-700 dark:text-slate-200">{pedagogy.realWorld.challenge[lang]}</p>
                        {goalCheck && (
                          <div
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 font-semibold ${
                              goalCheck.passed
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200'
                            }`}
                          >
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            <span>{goalCheck.message[lang]}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Live Measurements */}
                    <div className="grid grid-cols-2 gap-2">
                      {computed.outputs.map((out) => (
                        <div
                          key={out.symbol}
                          className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm shadow-slate-200/40 dark:border-slate-800/80 dark:bg-[#0d1426] dark:shadow-none"
                        >
                          <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                            <span className="truncate">{out.label[lang]}</span>
                            <span dir="ltr" className="font-mono text-slate-400 dark:text-slate-500">{out.symbol}</span>
                          </div>
                          <div
                            dir="ltr"
                            className={`mt-1 font-mono font-bold ${projectorMode ? 'text-lg' : 'text-base'} ${
                              hideResults ? 'select-none text-slate-400 blur-[4px] dark:text-slate-600' : accentClasses[out.accent || 'sky']
                            }`}
                          >
                            {hideResults ? '???' : out.value}{' '}
                            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">{out.unit}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Sliders */}
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-200/40 dark:border-slate-800/80 dark:bg-[#0d1426] dark:shadow-none">
                      {activeLab.params.map((p) => (
                        <div key={p.key} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-700 dark:text-slate-300">
                              {p.label[lang]} <span dir="ltr" className="font-mono text-slate-400 dark:text-slate-500">({p.symbol})</span>
                            </span>
                            <span
                              dir={p.type === 'select' ? undefined : 'ltr'}
                              className="font-mono font-semibold text-sky-700 dark:text-sky-300"
                            >
                              {p.type === 'select'
                                ? p.options?.find((o) => o.value === safeParams[p.key])?.label[lang]
                                : `${safeParams[p.key]} ${p.unit}`}
                            </span>
                          </div>
                          {p.type === 'select' && p.options ? (
                            <div className="flex flex-wrap gap-1">
                              {p.options.map((opt) => (
                                <button
                                  key={opt.value}
                                  onClick={() => handleParamChange(p.key, opt.value)}
                                  className={`flex-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                                    safeParams[p.key] === opt.value
                                      ? 'bg-sky-100 text-sky-800 ring-1 ring-sky-400/60 dark:bg-sky-500/25 dark:text-sky-200 dark:ring-sky-500/50'
                                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900 dark:bg-slate-800/70 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                                  }`}
                                >
                                  {opt.label[lang]}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <input
                              type="range"
                              className="lab-slider"
                              min={p.min}
                              max={p.max}
                              step={p.step}
                              value={safeParams[p.key]}
                              onChange={(e) => handleParamChange(p.key, parseFloat(e.target.value))}
                            />
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Compact Presets */}
                    <div className="flex flex-wrap gap-1.5">
                      {activeLab.scenarios.map((sc) => (
                        <button
                          key={sc.id}
                          onClick={() => handleApplyScenario(sc.params)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 shadow-sm shadow-slate-200/40 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700/80 dark:bg-[#0d1426] dark:text-slate-300 dark:shadow-none dark:hover:border-sky-500/50 dark:hover:bg-[#0d1426] dark:hover:text-sky-300"
                        >
                          {sc.label[lang]}
                        </button>
                      ))}
                    </div>

                    {/* Live Graph */}
                    {computed.graph && !hideResults && (
                      <div className="light-adaptive-panel rounded-xl">
                        <Suspense fallback={null}>
                          <ChartPanel graph={computed.graph} lang={lang} />
                        </Suspense>
                      </div>
                    )}
                  </>
                )}

                {inspectorTab === 'course' && (
                  <div className="space-y-3 text-xs">
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-[#0d1426] dark:shadow-none">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        {isAr ? 'ملخص الدرس الرسمي' : 'Synthèse officielle'}
                      </div>
                      <p className="leading-relaxed text-slate-700 dark:text-slate-200">
                        <Suspense fallback={pedagogy.courseSheet.summary[lang]}>
                          <MathText text={pedagogy.courseSheet.summary[lang]} />
                        </Suspense>
                      </p>
                    </div>

                    <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-[#0d1426] dark:shadow-none">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                        {isAr ? 'القوانين الأساسية (SI)' : 'Relations clés (SI)'}
                      </div>
                      <div dir="ltr" className="space-y-1.5 text-xs text-emerald-700 dark:text-emerald-300">
                        <Suspense fallback={<div className="font-mono text-[11px] text-slate-400">...</div>}>
                          {activeLab.equations.map((eq) => (
                            <div key={eq} className="flex items-baseline gap-1.5">
                              <span className="text-emerald-500">•</span>
                              <MathFormula expression={eq} />
                            </div>
                          ))}
                        </Suspense>
                      </div>
                    </div>

                    <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-[#0d1426] dark:shadow-none">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                        {isAr ? 'الملاحظات والتفسيرات' : 'Constats & Interprétations'}
                      </div>
                      <ul className="space-y-1.5 text-slate-700 dark:text-slate-300">
                        <Suspense fallback={null}>
                          {pedagogy.courseSheet.observations.map((o, i) => (
                            <li key={i}>• <MathText text={o[lang]} /></li>
                          ))}
                        </Suspense>
                      </ul>
                    </div>

                    <button
                      onClick={() => setShowCourseModal(true)}
                      className="btn-shimmer flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:shadow-emerald-500/20 dark:hover:bg-emerald-400"
                    >
                      <BookOpen className="h-4 w-4" />
                      {isAr ? 'فتح الدرس الكامل والاختبار التقييمي (Quiz)' : 'Ouvrir la Fiche complète & Quiz Examen'}
                    </button>
                  </div>
                )}

                {inspectorTab === 'notebook' && (
                  <div className="space-y-3">
                    <Suspense fallback={<PageLoader lang={lang} />}>
                      {role === 'teacher' && (
                        <div className="light-adaptive-panel rounded-xl">
                          <TeacherPanel
                            lab={activeLab}
                            sheet={pedagogy.courseSheet}
                            lang={lang}
                            hideResults={hideResults}
                            onToggleHideResults={() => setHideResults((h) => !h)}
                            projectorMode={projectorMode}
                            onToggleProjectorMode={() => setProjectorMode((p) => !p)}
                            params={safeParams}
                            labMode={labMode === 'real' ? 'real' : 'lab'}
                          />
                        </div>
                      )}
                      <div className="light-adaptive-panel rounded-xl">
                        <LabNotebook
                          lab={activeLab}
                          params={safeParams}
                          outputs={computed.outputs}
                          lang={lang}
                          studentName={profile?.name}
                        />
                      </div>
                    </Suspense>
                  </div>
                )}
            </InspectorSheet>
          </div>
        )}
      </main>

      {showToolsMenu && (
        <ToolsMenu
          lang={lang}
          completedCount={completedIds.length}
          totalCount={totalLabsCount}
          soundOn={soundOn}
          onClose={() => setShowToolsMenu(false)}
          coursesLabel={isAr ? `دروس ${currentLevel}` : `Mes cours (${currentLevel})`}
          onBackToCourses={screen !== 'courses' ? goToCourses : undefined}
          onOpenFreeLab={() => openFreeLab(freeLab)}
          onOpenPeriodic={() => {
            playClick();
            setShowPeriodicModal(true);
          }}
          onOpenFlashcards={() => {
            playClick();
            setShowFlashcardsModal(true);
          }}
          onOpenFormulaire={() => {
            playClick();
            setShowFormulaire(true);
          }}
          onOpenAnnales={() => {
            playClick();
            setBacAnnalesTrack(
              currentLevel === '3AC' || currentLevel === 'TC' || currentLevel === '1BAC'
                ? currentLevel
                : '2BAC'
            );
          }}
          onOpenProgress={() => {
            playClick();
            setShowProgressModal(true);
          }}
          onToggleSound={toggleSound}
          onShare={handleSharePlatform}
        />
      )}

      {showCourseModal && activeLab && pedagogy && (
        <div className="light-adaptive-panel contents">
          <Suspense fallback={null}>
            <CourseModal
              lab={activeLab}
              sheet={pedagogy.courseSheet}
              lang={lang}
              onClose={() => setShowCourseModal(false)}
            />
          </Suspense>
        </div>
      )}

      {showCalc && (
        <div className="light-adaptive-panel contents">
          <Suspense fallback={null}>
            <SciCalculator lang={lang} onClose={() => setShowCalc(false)} />
          </Suspense>
        </div>
      )}

      {showExamModal && (
        <Suspense fallback={null}>
          <ExamModeModal
            lang={lang}
            level={currentLevel}
            stream={currentStream}
            studentName={profile?.name}
            onClose={() => setShowExamModal(false)}
          />
        </Suspense>
      )}

      {bacAnnalesTrack && (
        <Suspense fallback={null}>
          <BacAnnalesModal
            lang={lang}
            initialTrack={bacAnnalesTrack}
            onClose={() => setBacAnnalesTrack(null)}
            onOpenLab={handleOpenLabFromAnnales}
          />
        </Suspense>
      )}

      {showFormulaire && (
        <Suspense fallback={null}>
          <FormulaireBiofModal
            lang={lang}
            onClose={() => setShowFormulaire(false)}
            onOpenLab={(labId) => {
              setShowFormulaire(false);
              handleOpenLabFromAnnales(labId);
            }}
          />
        </Suspense>
      )}

      {showPeriodicModal && (
        <Suspense fallback={null}>
          <PeriodicConverterModal
            lang={lang}
            onClose={() => setShowPeriodicModal(false)}
          />
        </Suspense>
      )}

      {showFlashcardsModal && (
        <Suspense fallback={null}>
          <FlashcardsModal
            lang={lang}
            initialLevel={currentLevel}
            onClose={() => setShowFlashcardsModal(false)}
            onOpenLab={(labId) => {
              setShowFlashcardsModal(false);
              handleOpenLabFromAnnales(labId);
            }}
          />
        </Suspense>
      )}

      {showSearchModal && (
        <Suspense fallback={null}>
          <GlobalSearchModal
            lang={lang}
            onClose={() => setShowSearchModal(false)}
            onSelectLab={(lab) => {
              setShowSearchModal(false);
              launchLab(lab, 'lab');
            }}
            onSelectLevel={(lvl) => {
              setShowSearchModal(false);
              handleChangeLevel(lvl, defaultStreamForLevel(lvl));
              setScreen('courses');
              pushBrowserUrl(`/cours/${lvl.toLowerCase()}`);
            }}
          />
        </Suspense>
      )}

      {showProgressModal && (
        <Suspense fallback={null}>
          <ProgressModal
            lang={lang}
            studentName={profile?.name}
            level={currentLevel}
            completedIds={completedIds}
            onClose={() => setShowProgressModal(false)}
            onSelectLab={(lab) => {
              setShowProgressModal(false);
              launchLab(lab, 'lab');
            }}
          />
        </Suspense>
      )}
      {shareToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 end-4 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border border-emerald-300/90 bg-white/95 px-3.5 py-2.5 text-xs font-semibold text-slate-800 shadow-xl shadow-slate-900/15 backdrop-blur-md dark:border-emerald-500/40 dark:bg-[#0f172a]/95 dark:text-slate-100 dark:shadow-black/50"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
            <Check className="h-3.5 w-3.5" />
          </span>
          <span className="truncate">{isAr ? 'تم نسخ الرابط!' : 'Lien copié !'}</span>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareToast.text)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#25D366] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm transition hover:bg-[#1ebe5d]"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={() => setShareToast(null)}
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label={isAr ? 'إغلاق' : 'Fermer'}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
