import { useMemo, useState } from 'react';
import {
  BookOpen,
  Box,
  CheckCircle2,
  Clock,
  Globe2,
  GraduationCap,
  Layers,
  Loader2,
  Play,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { OFFICIAL_COURSES, OfficialCourseEntry } from '../data/courseCatalog';
import { ALL_DOMAINS, DOMAIN_META, countByDomain, filterByDomains } from '../data/domains';
import { LAB_METADATA_INDEX, type LabMetadataEntry } from '../data/labMetadataIndex';
import { loadLabDefinitionById } from '../labs/lazyLoaders';
import type { Domain, LabDefinition, LabMode, Lang } from '../types/lab';
import { DomainFilter } from './DomainFilter';
import { FreeLabShowcase } from './FreeLabShowcase';
import type { SandboxDiscipline } from './FreeSandbox';
import { PhysicsBackdrop } from './PhysicsBackdrop';

export interface ClassCoursesViewProps {
  lang: Lang;
  theme?: 'light' | 'dark';
  level: string; // ex: '2BAC', '1BAC', 'TC', '3AC', '2AC', '1AC', '6AP'...
  stream: string; // ex: 'PC', 'SVT', 'SM', 'Sc. Ex', 'TCS', 'TCT', 'Commun'
  role: 'student' | 'teacher';
  studentName?: string;
  completedIds: string[];
  onChangeLevel: (level: string, stream: string) => void;
  onLaunchLab: (lab: LabDefinition, initialMode?: LabMode) => void;
  onOpenFullIndex: () => void;
  onStartExam?: () => void;
  onOpenFreeLab: (discipline: SandboxDiscipline) => void;
}

const FREE_LAB_DOMAINS: [SandboxDiscipline, Domain][] = [
  ['electricity', 'Électricité'],
  ['optics', 'Optique'],
  ['chemistry', 'Chimie'],
];

type SemesterFilter = 'all' | 'S1' | 'S2';

const QUICK_LEVELS = ['1AP', '2AP', '3AP', '4AP', '5AP', '6AP', '1AC', '2AC', '3AC', 'TC', '1BAC', '2BAC'] as const;

const LEVEL_LABELS: Record<string, { fr: string; ar: string }> = {
  '1AP': { fr: '1ère Année Primaire', ar: 'السنة الأولى ابتدائي' },
  '2AP': { fr: '2ème Année Primaire', ar: 'السنة الثانية ابتدائي' },
  '3AP': { fr: '3ème Année Primaire', ar: 'السنة الثالثة ابتدائي' },
  '4AP': { fr: '4ème Année Primaire', ar: 'السنة الرابعة ابتدائي' },
  '5AP': { fr: '5ème Année Primaire', ar: 'السنة الخامسة ابتدائي' },
  '6AP': { fr: '6ème Année Primaire', ar: 'السنة السادسة ابتدائي' },
  '1AC': { fr: '1ère Année Collège', ar: 'الأولى إعدادي' },
  '2AC': { fr: '2ème Année Collège', ar: 'الثانية إعدادي' },
  '3AC': { fr: '3ème Année Collège', ar: 'الثالثة إعدادي' },
  TC: { fr: 'Tronc Commun', ar: 'الجذع المشترك' },
  '1BAC': { fr: '1ère Bac', ar: 'الأولى باكالوريا' },
  '2BAC': { fr: '2ème Bac', ar: 'الثانية باكالوريا' },
};

const STREAMS_BY_LEVEL: Record<string, { value: string; fr: string; ar: string }[]> = {
  TC: [
    { value: 'TCS', fr: 'Sciences (TCS)', ar: 'العلمي (TCS)' },
    { value: 'TCT', fr: 'Technologique (TCT)', ar: 'التكنولوجي (TCT)' },
  ],
  '1BAC': [
    { value: 'Sc. Ex', fr: 'Sciences Expérimentales', ar: 'العلوم التجريبية' },
    { value: 'SM', fr: 'Sciences Mathématiques', ar: 'العلوم الرياضية' },
  ],
  '2BAC': [
    { value: 'PC', fr: 'Sciences Physiques (PC)', ar: 'العلوم الفيزيائية (PC)' },
    { value: 'SVT', fr: 'SVT', ar: 'علوم الحياة والأرض (SVT)' },
    { value: 'SM', fr: 'Sciences Mathématiques (SM)', ar: 'العلوم الرياضية (SM)' },
  ],
};

const STREAM_LABELS: Record<string, { fr: string; ar: string }> = {
  Commun: { fr: 'Tronc commun', ar: 'مسار مشترك' },
  TCS: { fr: 'Sciences (TCS)', ar: 'الجذع المشترك العلمي' },
  TCT: { fr: 'Technologique (TCT)', ar: 'الجذع المشترك التكنولوجي' },
  'Sc. Ex': { fr: 'Sciences Expérimentales', ar: 'العلوم التجريبية' },
  PC: { fr: 'Sciences Physiques (PC)', ar: 'العلوم الفيزيائية (PC)' },
  SVT: { fr: 'Sciences de la Vie et de la Terre (SVT)', ar: 'علوم الحياة والأرض (SVT)' },
  SM: { fr: 'Sciences Mathématiques (SM)', ar: 'العلوم الرياضية (SM)' },
};

function resolveDefaultStreamForLevel(nextLevel: string, currentStream: string): string {
  const options = STREAMS_BY_LEVEL[nextLevel];
  if (!options) return 'Commun';
  if (options.some((opt) => opt.value === currentStream)) {
    return currentStream;
  }
  return options[0].value;
}

function matchesClass(course: OfficialCourseEntry, level: string, stream: string): boolean {
  if (course.level !== level) return false;
  if (!STREAMS_BY_LEVEL[level] || stream === 'Commun') return true;
  return course.streams.includes(stream) || course.streams.includes('Commun');
}

export function ClassCoursesView({
  lang,
  theme = 'light',
  level,
  stream,
  role,
  studentName,
  completedIds,
  onChangeLevel,
  onLaunchLab,
  onOpenFullIndex,
  onStartExam,
  onOpenFreeLab,
}: ClassCoursesViewProps) {
  const isAr = lang === 'ar';
  const [semester, setSemester] = useState<SemesterFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedDomains, setSelectedDomains] = useState<Domain[]>([]);
  const [loadingLabKey, setLoadingLabKey] = useState<string | null>(null);

  const handleLaunchLab = async (labId: string, mode: LabMode) => {
    const key = `${labId}:${mode}`;
    if (loadingLabKey) return;
    setLoadingLabKey(key);
    try {
      const loadedLab = await loadLabDefinitionById(labId);
      if (loadedLab) {
        onLaunchLab(loadedLab, mode);
      }
    } finally {
      setLoadingLabKey(null);
    }
  };

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);

  const classCourses = useMemo(() => {
    return OFFICIAL_COURSES.filter((course) => matchesClass(course, level, stream)).sort((a, b) => {
      if (a.semester !== b.semester) return a.semester === 'S1' ? -1 : 1;
      return a.number - b.number;
    });
  }, [level, stream]);

  // Only offer the tags this class has. The choice is kept from one level to the next, and a tag
  // missing from the current class is simply ignored.
  const availableDomains = useMemo(
    () => ALL_DOMAINS.filter((d) => classCourses.some((c) => c.domain === d)),
    [classCourses]
  );
  const activeDomains = useMemo(
    () => selectedDomains.filter((d) => availableDomains.includes(d)),
    [selectedDomains, availableDomains]
  );

  // "S1", "S2" or "S1 + S2" for each free lab whose subject this class studies
  const freeLabProgramme = useMemo(() => {
    const programme: Partial<Record<SandboxDiscipline, string>> = {};
    for (const [discipline, domain] of FREE_LAB_DOMAINS) {
      const semesters = new Set(classCourses.filter((c) => c.domain === domain).map((c) => c.semester));
      if (semesters.size > 0) programme[discipline] = [...semesters].sort().join(' + ');
    }
    return programme;
  }, [classCourses]);

  const semesterCounts = useMemo(() => {
    const taggedCourses = filterByDomains(classCourses, activeDomains);
    let s1 = 0;
    let s2 = 0;
    for (const c of taggedCourses) {
      if (c.semester === 'S1') s1 += 1;
      else s2 += 1;
    }
    return { all: taggedCourses.length, S1: s1, S2: s2 };
  }, [classCourses, activeDomains]);

  const classLabStats = useMemo(() => {
    const uniqueLabIds = new Set<string>();
    for (const course of classCourses) {
      for (const labId of course.labIds) {
        if (LAB_METADATA_INDEX[labId]) {
          uniqueLabIds.add(labId);
        }
      }
    }
    let completedCount = 0;
    for (const id of uniqueLabIds) {
      if (completedSet.has(id)) completedCount += 1;
    }
    return { totalLabs: uniqueLabIds.size, completedLabs: completedCount };
  }, [classCourses, completedSet]);

  // Semester + text search; the tags are applied on top, so each tag can show its own count
  const searchedCourses = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return classCourses.filter((course) => {
      if (semester !== 'all' && course.semester !== semester) return false;
      if (!normalizedQuery) return true;

      const domainLabel = DOMAIN_META[course.domain];
      const matchesTitle =
        course.title.fr.toLowerCase().includes(normalizedQuery) ||
        course.title.ar.toLowerCase().includes(normalizedQuery) ||
        domainLabel.fr.toLowerCase().includes(normalizedQuery) ||
        domainLabel.ar.toLowerCase().includes(normalizedQuery) ||
        String(course.number).padStart(2, '0').includes(normalizedQuery);

      if (matchesTitle) return true;

      return course.labIds.some((labId) => {
        const lab = LAB_METADATA_INDEX[labId];
        if (!lab) return false;
        return (
          lab.title.fr.toLowerCase().includes(normalizedQuery) ||
          lab.title.ar.toLowerCase().includes(normalizedQuery)
        );
      });
    });
  }, [classCourses, semester, query]);

  const domainCounts = useMemo(() => countByDomain(searchedCourses), [searchedCourses]);
  const visibleCourses = useMemo(
    () => filterByDomains(searchedCourses, activeDomains),
    [searchedCourses, activeDomains]
  );
  const hasFilters = query.trim() !== '' || activeDomains.length > 0;

  const availableStreams = STREAMS_BY_LEVEL[level] ?? null;
  const levelLabel = LEVEL_LABELS[level]?.[lang] ?? level;
  const streamLabel = availableStreams ? STREAM_LABELS[stream]?.[lang] ?? stream : null;

  const handleSelectLevel = (nextLevel: string) => {
    const nextStream = resolveDefaultStreamForLevel(nextLevel, stream);
    setSemester('all');
    onChangeLevel(nextLevel, nextStream);
  };

  const handleSelectStream = (nextStream: string) => {
    onChangeLevel(level, nextStream);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="relative h-full overflow-y-auto overflow-x-hidden bg-slate-50/90 px-4 py-6 text-slate-900 dark:bg-[#0b1020] dark:text-slate-100 sm:px-6"
    >
      {/* Subtle Physics & Chemistry Backdrop */}
      <PhysicsBackdrop theme={theme} subtle />

      <div className="relative z-10 mx-auto max-w-5xl space-y-6">
        {/* 1. Bandeau de classe propre */}
        <section className="animate-fade-up rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-sky-50/60 to-emerald-50/40 p-5 shadow-md shadow-slate-200/60 backdrop-blur-md dark:border-slate-800/90 dark:from-[#111b33] dark:via-[#0f172a] dark:to-[#0b1020] dark:shadow-xl dark:shadow-black/30 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-2 text-start">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-300/80 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300">
                  {role === 'teacher' ? (
                    <GraduationCap className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                  )}
                  {role === 'teacher'
                    ? isAr
                      ? 'فضاء الأستاذ'
                      : 'Espace Professeur'
                    : isAr
                      ? 'دروسي'
                      : 'Mes Cours'}
                  {studentName ? ` • ${studentName}` : ''}
                </span>
                {role === 'student' && classLabStats.totalLabs > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                      <Sparkles className="h-3 w-3 shrink-0" />
                      {isAr
                        ? `${classLabStats.completedLabs} / ${classLabStats.totalLabs} محاكاة منجزة`
                        : `${classLabStats.completedLabs} / ${classLabStats.totalLabs} TP 3D réussis`}
                    </span>
                )}
              </div>

              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                {levelLabel}
                {streamLabel && (
                  <span className="font-semibold text-sky-700 dark:text-sky-300">
                    {' '}
                    — {streamLabel}
                  </span>
                )}
              </h1>

              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isAr
                  ? `${classCourses.length} درساً رسمياً مبرمجاً • ${classLabStats.totalLabs} محاكاة 3D متاحة لهذا القسم`
                  : `${classCourses.length} cours officiels au programme • ${classLabStats.totalLabs} simulations 3D disponibles pour cette classe`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onStartExam && (
                <button
                  type="button"
                  onClick={onStartExam}
                  className="btn-shimmer inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-amber-500/25 transition hover:from-amber-400 hover:to-orange-400"
                >
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>{isAr ? 'وضع الامتحان (/20)' : 'Mode Examen (/20)'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenFullIndex}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700/80 dark:bg-[#0b1020]/80 dark:text-slate-300 dark:hover:border-sky-500/50 dark:hover:bg-[#11182c] dark:hover:text-sky-200"
              >
                <Layers className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>
                  {isAr ? 'عرض البرنامج الكامل (165 درساً)' : 'Voir tout le programme (165 leçons)'}
                </span>
              </button>
            </div>
          </div>

          {/* Sélecteur rapide de niveau (3AP..2BAC) */}
          <div className="mt-5 space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="me-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isAr ? 'المستوى :' : 'Niveau :'}
              </span>
              {QUICK_LEVELS.map((lv) => {
                const active = lv === level;
                return (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => handleSelectLevel(lv)}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                      active
                        ? 'border-sky-600 bg-sky-600 text-white shadow-sm shadow-sky-600/20 dark:border-sky-500 dark:bg-sky-500/20 dark:text-sky-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-800 dark:bg-[#0b1020]/80 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {lv}
                  </button>
                );
              })}
            </div>

            {/* Sélecteur rapide de filière (TC, 1BAC, 2BAC) */}
            {availableStreams && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="me-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isAr ? 'الشعبة :' : 'Filière :'}
                </span>
                {availableStreams.map((st) => {
                  const active = st.value === stream;
                  return (
                    <button
                      key={st.value}
                      type="button"
                      onClick={() => handleSelectStream(st.value)}
                      className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${
                        active
                          ? 'border-sky-400 bg-sky-50 font-semibold text-sky-700 shadow-sm dark:border-amber-500/70 dark:bg-amber-500/15 dark:text-amber-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0b1020]/80 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-200'
                      }`}
                    >
                      {isAr ? st.ar : st.fr}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <FreeLabShowcase lang={lang} onOpen={onOpenFreeLab} programme={freeLabProgramme} />

        {/* 2. Onglets Semestre + champ recherche léger */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex w-fit items-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-sm dark:border-slate-800 dark:bg-[#11182c]">
            {(
              [
                { id: 'all', fr: 'Tous', ar: 'الكل', count: semesterCounts.all },
                { id: 'S1', fr: 'Semestre 1', ar: 'الدورة 1', count: semesterCounts.S1 },
                { id: 'S2', fr: 'Semestre 2', ar: 'الدورة 2', count: semesterCounts.S2 },
              ] as const
            ).map((tab) => {
              const active = semester === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSemester(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-sky-600 text-white shadow-sm dark:bg-sky-500 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-200'
                  }`}
                >
                  <span>{isAr ? tab.ar : tab.fr}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      active
                        ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isAr ? 'ابحث عن درس أو تجربة...' : 'Rechercher un cours ou un TP...'}
              className="w-full rounded-xl border border-slate-200 bg-white/95 py-2 pe-8 ps-9 text-xs text-slate-900 placeholder-slate-400 shadow-sm outline-none transition focus:border-sky-500 dark:border-slate-800 dark:bg-[#11182c] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-sky-500/70"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={isAr ? 'مسح البحث' : 'Effacer la recherche'}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filtre par thème (Mécanique, Chimie...) */}
        {availableDomains.length > 1 && (
          <DomainFilter
            lang={lang}
            selected={activeDomains}
            onChange={setSelectedDomains}
            counts={domainCounts}
            available={availableDomains}
          />
        )}

        {/* 3. Liste numérotée des cours */}
        {visibleCourses.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white/95 px-6 py-12 text-center shadow-sm dark:border-slate-800/80 dark:bg-[#11182c]/90">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              {hasFilters
                ? isAr
                  ? 'لا توجد دروس مطابقة لبحثك في هذا القسم.'
                  : 'Aucun cours ne correspond à votre recherche dans cette classe.'
                : isAr
                  ? 'لا توجد دروس مفهرسة لهذا المستوى بعد. يمكنك اختيار مستوى من الأعلى أو تصفح البرنامج الكامل.'
                  : 'Aucun cours indexé pour ce niveau. Sélectionnez un niveau ci-dessus ou consultez tout le programme.'}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSemester('all');
                  setSelectedDomains([]);
                }}
                className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-sky-700 transition hover:border-sky-400 hover:bg-sky-50 dark:border-slate-700 dark:bg-[#0b1020] dark:text-sky-300 dark:hover:border-sky-500/60"
              >
                {isAr ? 'إعادة ضبط الفلاتر' : 'Réinitialiser les filtres'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3.5 pb-6">
            {visibleCourses.map((course) => {
              const courseNum = String(course.number).padStart(2, '0');
              const domainInfo = DOMAIN_META[course.domain];
              const resolvedLabs = course.labIds
                .map((id) => LAB_METADATA_INDEX[id])
                .filter((lab): lab is LabMetadataEntry => Boolean(lab));

              return (
                <article
                  key={`${course.level}-${course.curriculumId}-${course.number}`}
                  className="card-lift rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-sm hover:border-sky-300/90 hover:shadow-md dark:border-slate-800 dark:bg-[#11182c]/90 dark:hover:border-slate-700/90"
                >
                  {/* En-tête du cours */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-lg bg-sky-100 px-2.5 py-0.5 font-mono text-xs font-bold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                        {isAr ? `الدرس ${courseNum}` : `Cours ${courseNum}`}
                      </span>
                      <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:border-slate-700/80 dark:bg-[#0b1020] dark:text-slate-300">
                        {isAr ? (course.semester === 'S1' ? 'الدورة 1' : 'الدورة 2') : course.semester}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${domainInfo.badgeClass}`}
                      >
                        {isAr ? domainInfo.ar : domainInfo.fr}
                      </span>
                    </div>
                    {role === 'teacher' && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        <span>{isAr ? 'جاهز للقسم' : 'Prêt pour la classe'}</span>
                      </span>
                    )}
                  </div>

                  {/* Titre officiel */}
                  <h2 className="mt-2.5 text-start text-base font-semibold leading-snug text-slate-900 dark:text-slate-100">
                    {course.title[lang]}
                  </h2>

                  {/* Simulations / Expériences 3D rattachées */}
                  {resolvedLabs.length > 0 ? (
                    <div className="mt-4 space-y-2 border-t border-slate-200/80 pt-3.5 dark:border-slate-800/70">
                      {resolvedLabs.map((lab) => {
                        const isCompleted = completedSet.has(lab.id);
                        return (
                          <div
                            key={lab.id}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-slate-50/90 px-3.5 py-2.5 dark:border-slate-800/80 dark:bg-[#0b1020]/75 sm:flex-row sm:items-center"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
                                <Box className="h-4 w-4" />
                              </div>
                              <div className="min-w-0 text-start">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                                    {lab.title[lang]}
                                  </span>
                                  {role === 'teacher' ? (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-300/80 bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                                      {isAr ? 'جاهز للقسم' : 'Prêt pour la classe'}
                                    </span>
                                  ) : isCompleted ? (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                                      {isAr ? 'منجز' : 'Fait'}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-300/80 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400">
                                      {isAr ? 'لم يُجرَّب بعد' : 'Non testé'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={loadingLabKey !== null}
                                onClick={() => void handleLaunchLab(lab.id, 'lab')}
                                className="btn-shimmer inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm shadow-sky-600/20 hover:bg-sky-500 disabled:cursor-wait disabled:opacity-75 dark:bg-sky-500 dark:text-slate-950 dark:shadow-sky-500/20 dark:hover:bg-sky-400"
                              >
                                {loadingLabKey === `${lab.id}:lab` ? (
                                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                                ) : (
                                  <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
                                )}
                                <span>{isAr ? 'تشغيل المحاكاة' : 'Lancer en 3D'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={loadingLabKey !== null}
                                onClick={() => void handleLaunchLab(lab.id, 'real')}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:border-amber-400 hover:bg-amber-100 disabled:cursor-wait disabled:opacity-75 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:border-amber-400/60 dark:hover:bg-amber-500/20"
                              >
                                {loadingLabKey === `${lab.id}:real` ? (
                                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                                ) : (
                                  <Globe2 className="h-3.5 w-3.5 shrink-0" />
                                )}
                                <span>{isAr ? 'تطبيق واقعي' : 'Application Réelle'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={loadingLabKey !== null}
                                onClick={() => void handleLaunchLab(lab.id, 'build')}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:border-emerald-400 hover:bg-emerald-100 disabled:cursor-wait disabled:opacity-75 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:border-emerald-400/60 dark:hover:bg-emerald-500/20"
                                title={isAr ? 'ركّب مكونات التجربة بنفسك قبل التشغيل' : 'Assembler le matériel soi-même avant de simuler'}
                              >
                                {loadingLabKey === `${lab.id}:build` ? (
                                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                                ) : (
                                  <Wrench className="h-3.5 w-3.5 shrink-0" />
                                )}
                                <span>{isAr ? 'تركيب' : 'Monter'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-3.5 flex items-center gap-2 border-t border-slate-200/70 pt-3 text-xs text-slate-500 dark:border-slate-800/60 dark:text-slate-500">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                      <span>
                        {isAr
                          ? 'المحاكاة ثلاثية الأبعاد قيد الإعداد — الجذاذة الرسمية مفهرسة'
                          : 'Simulation 3D en préparation — Fiche officielle indexée'}
                      </span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
