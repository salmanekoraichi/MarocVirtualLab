import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  GraduationCap,
  Languages,
  MessageCircle,
  Moon,
  Share2,
  Sun,
  User,
  X,
} from 'lucide-react';
import { Cycle, Lang } from '../types/lab';
import { BrandLogo } from './BrandLogo';
import { FreeLabShowcase } from './FreeLabShowcase';
import type { SandboxDiscipline } from './FreeSandbox';
import { PhysicsBackdrop } from './PhysicsBackdrop';

export type UserRole = 'student' | 'teacher';

export interface StudentProfile {
  name: string;
  role: UserRole;
  cycle: Cycle;
  level: string;
  stream: string;
}

interface WelcomeScreenProps {
  lang: Lang;
  onToggleLang: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  initialProfile?: StudentProfile | null;
  onStart: (profile: StudentProfile) => void;
  onOpenFreeLab: (discipline: SandboxDiscipline) => void;
}

interface CycleColumn {
  cycle: Cycle;
  titleFr: string;
  titleAr: string;
  subtitleFr: string;
  subtitleAr: string;
  levels: string[];
  accentBorder: string;
  accentBg: string;
  accentText: string;
  accentCheck: string;
  pillActive: string;
}

const CYCLE_COLUMNS: CycleColumn[] = [
  {
    cycle: 'Primaire',
    titleFr: 'Primaire',
    titleAr: 'السلك الابتدائي',
    subtitleFr: 'Éveil Scientifique',
    subtitleAr: 'النشاط العلمي',
    levels: ['1AP', '2AP', '3AP', '4AP', '5AP', '6AP'],
    accentBorder: 'border-emerald-400/80 dark:border-emerald-500/50',
    accentBg: 'bg-emerald-50/75 dark:bg-emerald-500/[0.07]',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    accentCheck: 'bg-emerald-600 text-white dark:bg-white/10 dark:text-white',
    pillActive:
      'border-emerald-500 bg-emerald-600 text-white shadow-sm shadow-emerald-600/25 dark:border-emerald-400 dark:bg-emerald-500/25 dark:text-emerald-100 dark:shadow-emerald-500/20',
  },
  {
    cycle: 'Collège',
    titleFr: 'Collège',
    titleAr: 'السلك الإعدادي',
    subtitleFr: 'Physique-Chimie',
    subtitleAr: 'الفيزياء والكيمياء',
    levels: ['1AC', '2AC', '3AC'],
    accentBorder: 'border-sky-400/80 dark:border-sky-500/50',
    accentBg: 'bg-sky-50/75 dark:bg-sky-500/[0.07]',
    accentText: 'text-sky-700 dark:text-sky-300',
    accentCheck: 'bg-sky-600 text-white dark:bg-white/10 dark:text-white',
    pillActive:
      'border-sky-500 bg-sky-600 text-white shadow-sm shadow-sky-600/25 dark:border-sky-400 dark:bg-sky-500/25 dark:text-sky-100 dark:shadow-sky-500/20',
  },
  {
    cycle: 'Lycée',
    titleFr: 'Lycée',
    titleAr: 'الثانوي التأهيلي',
    subtitleFr: 'Tronc Commun & Bac BIOF',
    subtitleAr: 'الجذع المشترك والباكالوريا',
    levels: ['TC', '1BAC', '2BAC'],
    accentBorder: 'border-indigo-400/80 dark:border-indigo-500/50',
    accentBg: 'bg-indigo-50/75 dark:bg-indigo-500/[0.08]',
    accentText: 'text-indigo-700 dark:text-indigo-300',
    accentCheck: 'bg-indigo-600 text-white dark:bg-white/10 dark:text-white',
    pillActive:
      'border-indigo-500 bg-indigo-600 text-white shadow-sm shadow-indigo-600/25 dark:border-indigo-400 dark:bg-indigo-500/25 dark:text-indigo-100 dark:shadow-indigo-500/20',
  },
];

const STREAMS_BY_LEVEL: Record<string, { value: string; shortFr: string; fr: string; ar: string }[]> = {
  TC: [
    { value: 'TCS', shortFr: 'TCS', fr: 'Tronc Commun Scientifique', ar: 'الجذع المشترك العلمي (TCS)' },
    { value: 'TCT', shortFr: 'TCT', fr: 'Tronc Commun Technologique', ar: 'الجذع المشترك التكنولوجي (TCT)' },
  ],
  '1BAC': [
    { value: 'Sc. Ex', shortFr: 'Sc. Ex', fr: 'Sciences Expérimentales', ar: 'العلوم التجريبية (Sc. Ex)' },
    { value: 'SM', shortFr: 'SM', fr: 'Sciences Mathématiques', ar: 'العلوم الرياضية (SM)' },
  ],
  '2BAC': [
    { value: 'PC', shortFr: 'PC', fr: 'Sciences Physiques', ar: 'العلوم الفيزيائية (PC)' },
    { value: 'SVT', shortFr: 'SVT', fr: 'Sciences de la Vie et de la Terre', ar: 'علوم الحياة والأرض (SVT)' },
    { value: 'SM', shortFr: 'SM', fr: 'Sciences Mathématiques', ar: 'العلوم الرياضية (SM)' },
  ],
};

function resolveInitialLevel(initialProfile?: StudentProfile | null): {
  cycle: Cycle;
  level: string;
  stream: string;
} {
  if (!initialProfile) {
    return { cycle: 'Lycée', level: '2BAC', stream: 'PC' };
  }
  const col = CYCLE_COLUMNS.find((c) => c.levels.includes(initialProfile.level));
  if (col) {
    const streams = STREAMS_BY_LEVEL[initialProfile.level];
    const validStream =
      streams?.find((s) => s.value === initialProfile.stream)?.value ??
      (streams ? streams[0].value : 'Commun');
    return { cycle: col.cycle, level: initialProfile.level, stream: validStream };
  }
  if (initialProfile.cycle === 'Primaire') {
    return { cycle: 'Primaire', level: '6AP', stream: 'Commun' };
  }
  if (initialProfile.cycle === 'Collège') {
    return { cycle: 'Collège', level: '3AC', stream: 'Commun' };
  }
  return { cycle: 'Lycée', level: '2BAC', stream: 'PC' };
}

/** Subtle Moroccan 5-point emerald-and-crimson emblem icon */
function MoroccanStarEmblem() {
  return (
    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#c1272d]/12 ring-1 ring-[#c1272d]/30 dark:bg-[#c1272d]/20 dark:ring-[#c1272d]/45">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
        <path
          d="M12 2.5L14.4 9.2L21.5 9.6L16 14L17.9 20.8L12 16.9L6.1 20.8L8 14L2.5 9.6L9.6 9.2L12 2.5Z"
          fill="#006233"
          stroke="#c1272d"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** Interactive Pure CSS 3D Orbital Atom & Physics Showcase Card (60 FPS, zero WebGL overhead) */
function PhysicsShowcaseCard({ isAr, isLight }: { isAr: boolean; isLight: boolean }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 10, ry: px * 12 });
  };

  const handleMouseLeave = () => setTilt({ rx: 0, ry: 0 });

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        perspective: '950px',
      }}
      className="animate-fade-up relative mx-auto w-full max-w-md lg:max-w-none"
    >
      <div
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transition: tilt.rx === 0 && tilt.ry === 0 ? 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)' : 'transform 0.1s linear',
        }}
        className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white/85 p-4 shadow-xl shadow-sky-900/10 backdrop-blur-md dark:border-slate-700/80 dark:bg-[#0c1428]/85 dark:shadow-2xl dark:shadow-black/50"
      >
        {/* Moroccan Crimson + Emerald refined top hairline */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[3px]">
          <div className="w-1/2 bg-gradient-to-r from-[#c1272d] to-[#c1272d]/70" />
          <div className="w-1/2 bg-gradient-to-r from-[#006233]/75 to-[#006233]" />
        </div>

        {/* Soft inner radial glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400/20 blur-3xl dark:bg-sky-500/20"
        />

        {/* Top status row */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/90 bg-sky-50/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
            {isAr ? 'محاكاة 3D تفاعلية' : 'Laboratoire 3D Interactif'}
          </span>

          {/* Mini Swinging Harmonic Pendulum */}
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/80 px-2 py-0.5 dark:border-slate-700/70 dark:bg-slate-900/70">
            <svg width="26" height="24" viewBox="0 0 26 24" fill="none" aria-hidden="true">
              <line x1="4" y1="2" x2="22" y2="2" stroke={isLight ? '#475569' : '#94a3b8'} strokeWidth="1.8" strokeLinecap="round" />
              <g className="animate-pendulum-swing" style={{ transformOrigin: '13px 2px' }}>
                <line x1="13" y1="2" x2="13" y2="17" stroke="#0ea5e9" strokeWidth="1.4" />
                <circle cx="13" cy="18.5" r="3" fill="#10b981" />
              </g>
            </svg>
            <span dir="ltr" className="font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300">
              T₀ = 2π√(L/g)
            </span>
          </div>
        </div>

        {/* Center 3D CSS Orbital Atom Stage */}
        <div className="atom-3d-stage relative mx-auto my-2 flex h-44 w-full items-center justify-center sm:h-48">
          {/* Floating Scientific Badges around the 3D Atom */}
          <span
            dir="ltr"
            className="animate-float-slow absolute start-1 top-2 rounded-lg border border-sky-200/90 bg-white/90 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-700 shadow-sm dark:border-sky-500/30 dark:bg-slate-900/90 dark:text-sky-300"
          >
            E = mc²
          </span>
          <span
            dir="ltr"
            style={{ animationDelay: '0.8s' }}
            className="animate-float-reverse absolute end-1 top-4 rounded-lg border border-emerald-200/90 bg-white/90 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700 shadow-sm dark:border-emerald-500/30 dark:bg-slate-900/90 dark:text-emerald-300"
          >
            U = R·I
          </span>
          <span
            dir="ltr"
            style={{ animationDelay: '1.4s' }}
            className="animate-float-reverse absolute bottom-3 start-1 rounded-lg border border-indigo-200/90 bg-white/90 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 shadow-sm dark:border-indigo-500/30 dark:bg-slate-900/90 dark:text-indigo-300"
          >
            τ = R·C
          </span>
          <span
            dir="ltr"
            style={{ animationDelay: '0.4s' }}
            className="animate-float-slow absolute bottom-2 end-1 rounded-lg border border-amber-200/90 bg-white/90 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-700 shadow-sm dark:border-amber-500/30 dark:bg-slate-900/90 dark:text-amber-300"
          >
            F = G·m₁m₂/d²
          </span>

          {/* 3D Tilted Orbital Ring 1 (Sky Blue) */}
          <div
            aria-hidden="true"
            className="atom-3d-ring animate-orbit-3d-a absolute h-36 w-36 rounded-full border-2 border-sky-500/75 shadow-[0_0_16px_rgba(14,165,233,0.35)] dark:border-sky-400/80"
          >
            <span className="absolute -top-1.5 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-sky-400 shadow-[0_0_12px_#38bdf8] ring-2 ring-white/80 dark:ring-slate-950" />
          </div>

          {/* 3D Tilted Orbital Ring 2 (Emerald) */}
          <div
            aria-hidden="true"
            className="atom-3d-ring animate-orbit-3d-b absolute h-36 w-36 rounded-full border-2 border-emerald-500/75 shadow-[0_0_16px_rgba(16,185,129,0.35)] dark:border-emerald-400/80"
          >
            <span className="absolute -bottom-1.5 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399] ring-2 ring-white/80 dark:ring-slate-950" />
          </div>

          {/* 3D Tilted Orbital Ring 3 (Indigo / Crimson glint) */}
          <div
            aria-hidden="true"
            className="atom-3d-ring animate-orbit-3d-c absolute h-36 w-36 rounded-full border-2 border-indigo-500/65 shadow-[0_0_14px_rgba(99,102,241,0.3)] dark:border-indigo-400/75"
          >
            <span className="absolute top-1/2 -right-1.5 h-3 w-3 -translate-y-1/2 rounded-full bg-amber-400 shadow-[0_0_10px_#fbbf24] ring-2 ring-white/80 dark:ring-slate-950" />
          </div>

          {/* Glowing 3D Nucleus Core */}
          <div className="animate-nucleus-pulse relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 via-sky-600 to-emerald-500 shadow-[0_0_28px_rgba(14,165,233,0.65)] ring-4 ring-sky-400/20">
            <div className="h-3.5 w-3.5 -translate-x-1 -translate-y-1 rounded-full bg-white/75 blur-[1px]" />
          </div>
        </div>

        {/* Bottom Live Oscilloscope Sinusoidal Wave Strip */}
        <div className="relative z-10 mt-1 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/90 px-2.5 py-1.5 dark:border-slate-800 dark:bg-[#070d1c]/90">
          <div className="mb-0.5 flex items-center justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400">
            <span dir="ltr" className="font-mono text-sky-700 dark:text-sky-300">
              y(t) = A·sin(ωt + φ)
            </span>
            <span>
              {isAr ? '144 مختبراً • 165/165 درساً • PWA' : '144 Labs • 165/165 Cours • PWA'}
            </span>
          </div>
          <div dir="ltr" className="relative h-7 w-full overflow-hidden">
            <div className="absolute inset-0 flex w-[200%] items-center">
              <svg
                className="animate-wave-shift h-full w-full"
                viewBox="0 0 800 36"
                preserveAspectRatio="none"
                fill="none"
                aria-hidden="true"
              >
                <line
                  x1="0"
                  y1="18"
                  x2="800"
                  y2="18"
                  stroke={isLight ? '#cbd5e1' : '#1e293b'}
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <path
                  d="M0 18 Q 25 3, 50 18 T 100 18 T 150 18 T 200 18 T 250 18 T 300 18 T 350 18 T 400 18 T 450 18 T 500 18 T 550 18 T 600 18 T 650 18 T 700 18 T 750 18 T 800 18"
                  stroke="#0ea5e9"
                  strokeWidth="2"
                />
                <path
                  d="M0 18 Q 25 31, 50 18 T 100 18 T 150 18 T 200 18 T 250 18 T 300 18 T 350 18 T 400 18 T 450 18 T 500 18 T 550 18 T 600 18 T 650 18 T 700 18 T 750 18 T 800 18"
                  stroke="#10b981"
                  strokeOpacity="0.65"
                  strokeWidth="1.4"
                />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WelcomeScreen({
  lang,
  onToggleLang,
  theme = 'light',
  onToggleTheme,
  initialProfile,
  onStart,
  onOpenFreeLab,
}: WelcomeScreenProps) {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';
  const initialSelection = resolveInitialLevel(initialProfile);

  const [name, setName] = useState(initialProfile?.name ?? '');
  const [role, setRole] = useState<UserRole>(initialProfile?.role ?? 'student');
  const [cycle, setCycle] = useState<Cycle>(initialSelection.cycle);
  const [level, setLevel] = useState<string>(initialSelection.level);
  const [stream, setStream] = useState<string>(initialSelection.stream);
  const [shareToast, setShareToast] = useState<{ text: string } | null>(null);
  const shareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
      }
    };
  }, []);

  const handleShare = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    const shortText = isAr
      ? 'المختبر الافتراضي 3D — 144 تجربة مجانية و165 درساً رسمياً (100% من المنهاج المغربي 1AP ← 2BAC)'
      : 'Maroc VirtualLab 3D — 144 expériences 3D et 165/165 cours officiels gratuits (100 % du programme marocain 1AP → 2BAC)';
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

  const handleSelectClass = (nextCycle: Cycle, nextLevel: string) => {
    setCycle(nextCycle);
    setLevel(nextLevel);
    const streams = STREAMS_BY_LEVEL[nextLevel];
    if (streams) {
      const keepCurrent = streams.some((s) => s.value === stream);
      setStream(keepCurrent ? stream : streams[0].value);
    } else {
      setStream('Commun');
    }
  };

  const availableStreams = STREAMS_BY_LEVEL[level] ?? null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart({
      name:
        name.trim() ||
        (role === 'teacher' ? (isAr ? 'أستاذ' : 'Professeur') : isAr ? 'تلميذ' : 'Élève'),
      role,
      cycle,
      level,
      stream: availableStreams ? stream : 'Commun',
    });
  };

  const selectedCycleInfo = CYCLE_COLUMNS.find((c) => c.cycle === cycle);
  const selectedStreamInfo = availableStreams?.find((s) => s.value === stream);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="relative h-screen min-h-screen w-full overflow-y-auto overflow-x-hidden bg-gradient-to-br from-slate-50 via-sky-50/50 to-emerald-50/40 text-slate-900 selection:bg-sky-500/20 dark:from-[#070b16] dark:via-[#0b1224] dark:to-[#070b16] dark:text-slate-100 dark:selection:bg-sky-500/30"
    >
      {/* Animated Physics, Chemistry & Subtle Moroccan Zellige Backdrop */}
      <PhysicsBackdrop theme={theme} />

      {/* Top Navigation Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md transition-colors dark:border-white/[0.07] dark:bg-[#070b16]/85">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo size={38} className="shrink-0 drop-shadow-sm" />
            <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-base">
                Maroc VirtualLab 3D
              </span>
              <span className="hidden items-center gap-1.5 rounded-full border border-[#006233]/25 bg-emerald-50/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#006233] dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 md:inline-flex">
                <span className="flex items-center gap-0.5" aria-hidden="true">
                  <span className="h-2 w-2 rounded-full bg-[#c1272d]" />
                  <span className="h-2 w-2 rounded-full bg-[#006233]" />
                </span>
                {isAr
                  ? '100% المنهاج المغربي • 165/165 درساً'
                  : '100 % Programme Maroc • 165/165 Cours'}
              </span>
            </div>
          </div>

          {/* Controls: 1-Click Share + Theme Switcher + Language Switcher */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              aria-label={isAr ? 'مشاركة' : 'Partager'}
              title={isAr ? 'مشاركة المختبر الافتراضي' : 'Partager Maroc VirtualLab 3D'}
              className="group inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50/90 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400 hover:bg-emerald-100 hover:shadow-md active:scale-95 dark:border-emerald-500/35 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:border-emerald-400/60 dark:hover:bg-emerald-500/20"
            >
              <Share2 className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110" />
              <span className="hidden sm:inline">{isAr ? 'مشاركة' : 'Partager'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                isLight
                  ? isAr
                    ? 'تفعيل الوضع الليلي'
                    : 'Activer le mode sombre'
                  : isAr
                    ? 'تفعيل الوضع النهاري'
                    : 'Activer le mode clair'
              }
              title={
                isLight
                  ? isAr
                    ? 'الوضع الليلي'
                    : 'Mode Sombre'
                  : isAr
                    ? 'الوضع النهاري'
                    : 'Mode Clair'
              }
              className="group inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-sky-400 hover:text-sky-700 hover:shadow-md active:scale-95 dark:border-slate-700/80 dark:bg-[#0f172a] dark:text-slate-200 dark:hover:border-sky-500/60 dark:hover:text-sky-300"
            >
              <span className="relative flex h-4 w-4 items-center justify-center">
                {isLight ? (
                  <Moon className="h-4 w-4 text-indigo-600 transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110" />
                ) : (
                  <Sun className="h-4 w-4 text-amber-400 transition-transform duration-300 group-hover:rotate-45 group-hover:scale-110" />
                )}
              </span>
              <span className="hidden sm:inline">
                {isLight ? (isAr ? 'داكن' : 'Sombre') : isAr ? 'فاتح' : 'Clair'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              aria-label={isAr ? 'Passer en français' : 'التبديل إلى العربية'}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 p-1 text-xs font-semibold text-slate-600 shadow-sm transition hover:border-sky-400 dark:border-slate-700/80 dark:bg-[#0f172a] dark:text-slate-300 dark:hover:border-sky-500/60"
            >
              <Languages className="ms-1.5 h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span
                className={`rounded-full px-2.5 py-1 transition ${
                  isAr
                    ? 'bg-sky-600 font-bold text-white shadow-sm dark:bg-sky-500 dark:text-slate-950'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                العربية
              </span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                |
              </span>
              <span
                className={`rounded-full px-2.5 py-1 transition ${
                  !isAr
                    ? 'bg-sky-600 font-bold text-white shadow-sm dark:bg-sky-500 dark:text-slate-950'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Français
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-5 sm:px-6 lg:py-6">
        {/* Hero Section: Moroccan Identity + 3D Interactive Physics Showcase */}
        <section
          className="animate-fade-up grid w-full grid-cols-1 items-center gap-5 lg:grid-cols-12"
          style={{ animationDelay: '40ms' }}
        >
          {/* Left / Start Column: Moroccan Ribbon, Headline & Benefit Cards */}
          <div className="flex flex-col items-center text-center lg:col-span-7 lg:items-start lg:text-start">
            {/* Official Moroccan Curriculum Ribbon */}
            <div className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full border border-[#006233]/25 bg-white/90 px-3 py-1.5 text-[11px] font-semibold leading-snug text-slate-800 shadow-sm backdrop-blur-sm dark:border-emerald-500/30 dark:bg-[#0d162a]/90 dark:text-slate-100 sm:text-xs">
              <MoroccanStarEmblem />
              <span className="text-start">
                {isAr
                  ? 'المملكة المغربية • 100% المنهاج الرسمي للفيزياء والكيمياء والنشاط العلمي (1AP ← 2BAC)'
                  : 'Royaume du Maroc • 100 % Programme Officiel Physique-Chimie & Éveil (1AP → 2BAC • BIOF)'}
              </span>
            </div>

            <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-3xl lg:text-[2.15rem]">
              {isAr
                ? 'المختبر الافتراضي ثلاثي الأبعاد للفيزياء والكيمياء'
                : 'Le Laboratoire Virtuel 3D de Physique-Chimie'}
            </h1>

            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300/90 sm:text-[15px]">
              {isAr
                ? 'تغطية شاملة 100% للمنهاج المغربي (165 / 165 درساً) مع 144 تجربة 3D، امتحانات 2BAC و3AC مصححة وعمل دون إنترنت (PWA) — مجاناً.'
                : '100 % du programme officiel marocain (165 / 165 cours), 144 Labs 3D interactifs, Annales 2BAC & 3AC corrigées et mode hors-ligne PWA — 100 % gratuit.'}
            </p>

            <FreeLabShowcase lang={lang} onOpen={onOpenFreeLab} className="mt-5" />
          </div>

          {/* Right / End Column: 3D Orbital Atom & Physics Showcase Card */}
          <div className="lg:col-span-5">
            <PhysicsShowcaseCard isAr={isAr} isLight={isLight} />
          </div>
        </section>

        {/* Class Selector Section */}
        <form
          onSubmit={handleSubmit}
          className="animate-fade-up w-full rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-xl shadow-slate-200/70 backdrop-blur-md dark:border-slate-800 dark:bg-[#0d1426]/85 dark:shadow-2xl dark:shadow-black/40 sm:p-5"
          style={{ animationDelay: '260ms' }}
        >
          {/* Selector Top Bar: Title + Role Switch + Optional First Name */}
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800/80 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                {isAr
                  ? 'اختر مستواك الدراسي لعرض دروسك'
                  : 'Choisissez votre classe pour voir vos cours'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isAr
                  ? 'انقر مباشرة على قسمك للوصول إلى التجارب المقررة'
                  : 'Cliquez directement sur votre niveau pour filtrer vos expériences'}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {/* Role Segmented Control */}
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-[#070b16]">
                <button
                  type="button"
                  onClick={() => setRole('student')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-initial ${
                    role === 'student'
                      ? 'bg-emerald-600 text-white shadow-sm dark:bg-emerald-500/20 dark:text-emerald-200 dark:ring-1 dark:ring-emerald-500/40'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <BookOpenCheck className="h-3.5 w-3.5" />
                  {isAr ? 'تلميذ' : 'Élève'}
                </button>
                <button
                  type="button"
                  onClick={() => setRole('teacher')}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-initial ${
                    role === 'teacher'
                      ? 'bg-indigo-600 text-white shadow-sm dark:bg-indigo-500/20 dark:text-indigo-200 dark:ring-1 dark:ring-indigo-500/40'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  {isAr ? 'أستاذ' : 'Professeur'}
                </button>
              </div>

              {/* Optional Name Field */}
              <div className="relative">
                <User className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    role === 'teacher'
                      ? isAr
                        ? 'الاسم (اختياري)'
                        : 'Nom (optionnel)'
                      : isAr
                        ? 'الاسم الشخصي (اختياري)'
                        : 'Prénom (optionnel)'
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/90 py-2 pe-3 ps-8 text-xs text-slate-900 placeholder-slate-400 outline-none transition focus:border-sky-500 focus:bg-white dark:border-slate-800 dark:bg-[#070b16] dark:text-white dark:placeholder-slate-500 dark:focus:border-sky-500/70 sm:w-48"
                />
              </div>
            </div>
          </div>

          {/* 3 Cycle Columns */}
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            {CYCLE_COLUMNS.map((col) => {
              const isCycleActive = cycle === col.cycle;
              return (
                <div
                  key={col.cycle}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                    isCycleActive
                      ? `${col.accentBorder} ${col.accentBg}`
                      : 'border-slate-200/90 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800/90 dark:bg-[#080d1b]/80 dark:hover:border-slate-700/80'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <h3
                        className={`text-sm font-bold ${
                          isCycleActive ? col.accentText : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {isAr ? col.titleAr : col.titleFr}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isAr ? col.subtitleAr : col.subtitleFr}
                      </p>
                    </div>
                    {isCycleActive && (
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${col.accentCheck}`}
                      >
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>

                  <div
                    className={`grid gap-2 ${
                      col.levels.length === 4 ? 'grid-cols-4 sm:grid-cols-2 lg:grid-cols-4' : 'grid-cols-3'
                    }`}
                  >
                    {col.levels.map((lv) => {
                      const isSelected = level === lv && cycle === col.cycle;
                      return (
                        <button
                          key={lv}
                          type="button"
                          onClick={() => handleSelectClass(col.cycle, lv)}
                          className={`rounded-lg border px-2 py-2 font-mono text-xs font-bold transition ${
                            isSelected
                              ? col.pillActive
                              : 'border-slate-200 bg-white text-slate-700 hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-800 dark:bg-[#0b1224] dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-[#111a33] dark:hover:text-white'
                          }`}
                        >
                          {lv}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Filière Selector (Lycée only) */}
          {availableStreams && (
            <div className="mt-3.5 rounded-xl border border-indigo-200/90 bg-indigo-50/70 px-3.5 py-3 dark:border-indigo-500/25 dark:bg-indigo-500/[0.06]">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <span className="shrink-0 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                  {isAr ? `اختر الشعبة (${level}) :` : `Choisissez votre filière (${level}) :`}
                </span>
                <div className="flex flex-wrap gap-2">
                  {availableStreams.map((st) => {
                    const isSelected = stream === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => setStream(st.value)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          isSelected
                            ? 'border-sky-400 bg-sky-50 text-sky-700 shadow-sm dark:border-amber-400/90 dark:bg-amber-400/20 dark:text-amber-100 dark:shadow-amber-500/15'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:text-slate-900 dark:border-slate-700/80 dark:bg-[#0b1224] dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3 text-sky-600 dark:text-amber-300" />}
                        <span>{isAr ? st.ar : `${st.shortFr} — ${st.fr}`}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="mt-4 flex flex-col items-stretch justify-between gap-3 border-t border-slate-200/80 pt-4 dark:border-slate-800/80 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700 dark:bg-slate-800/90 dark:text-slate-200">
                {role === 'teacher'
                  ? isAr
                    ? 'فضاء الأستاذ'
                    : 'Espace Professeur'
                  : isAr
                    ? 'فضاء التلميذ'
                    : 'Espace Élève'}
              </span>
              <span aria-hidden="true">•</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {selectedCycleInfo ? (isAr ? selectedCycleInfo.titleAr : selectedCycleInfo.titleFr) : cycle}
              </span>
              <span aria-hidden="true">•</span>
              <span className="font-mono font-bold text-sky-700 dark:text-sky-300">
                {level}
                {selectedStreamInfo ? ` (${selectedStreamInfo.value})` : ''}
              </span>
            </div>

            <button
              type="submit"
              className="btn-shimmer inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-cyan-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-sky-600/25 hover:from-sky-500 hover:to-cyan-500 dark:from-sky-400 dark:to-cyan-400 dark:text-slate-950 dark:shadow-sky-500/25 dark:hover:from-sky-300 dark:hover:to-cyan-300"
            >
              <span>{isAr ? 'الدخول إلى دروسي' : 'Accéder à mes cours'}</span>
              <ArrowRight className={`h-4 w-4 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </form>

        {/* Subtle Open-Source Contributors Credit Footer */}
        <footer className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-slate-200/75 pt-4 text-center text-[11px] text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
          <span className="font-medium text-slate-600 dark:text-slate-300">
            {isAr ? 'مفتوح المصدر (MIT)' : 'Open Source (MIT)'}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            •
          </span>
          <span dir="ltr" className="inline-flex items-center gap-1.5 font-mono">
            <a
              href="https://github.com/salmanekoraichi"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-slate-700 underline decoration-slate-300/90 underline-offset-2 transition hover:text-sky-600 hover:decoration-sky-400 dark:text-slate-200 dark:decoration-slate-600 dark:hover:text-sky-400 dark:hover:decoration-sky-400"
            >
              @salmanekoraichi
            </a>
            <span className="font-sans text-slate-400 dark:text-slate-500">&amp;</span>
            <a
              href="https://github.com/Strawberry404"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-slate-700 underline decoration-slate-300/90 underline-offset-2 transition hover:text-sky-600 hover:decoration-sky-400 dark:text-slate-200 dark:decoration-slate-600 dark:hover:text-sky-400 dark:hover:decoration-sky-400"
            >
              @Strawberry404
            </a>
          </span>
        </footer>
      </main>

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
