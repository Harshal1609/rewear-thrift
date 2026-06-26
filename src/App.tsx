import { lazy, Suspense, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { db, ensureSeeded } from '@/lib/db';
import { isAIReady } from '@/lib/ai/provider';
import { RouterProvider, useRouter } from '@/lib/router';
import { useStore } from '@/store/useStore';
import { AppShell } from '@/components/AppShell';
import { CommandPalette } from '@/components/CommandPalette';
import { Toaster } from '@/components/Toaster';
import { Spinner } from '@/components/ui';

// Eager: the entry surfaces, for instant first paint.
import { Onboarding } from '@/features/onboarding/Onboarding';
import { Today } from '@/features/today/Today';

// Lazy: heavier or less-frequent routes (recharts / katex split out).
const Plan = lazy(() => import('@/features/plan/Plan').then((m) => ({ default: m.Plan })));
const SubjectsPage = lazy(() => import('@/features/subjects/Subjects').then((m) => ({ default: m.SubjectsPage })));
const SubjectDetail = lazy(() => import('@/features/subjects/Subjects').then((m) => ({ default: m.SubjectDetail })));
const ChapterDetail = lazy(() => import('@/features/subjects/Subjects').then((m) => ({ default: m.ChapterDetail })));
const Learn = lazy(() => import('@/features/learn/Learn').then((m) => ({ default: m.Learn })));
const Flashcards = lazy(() => import('@/features/learn/Flashcards').then((m) => ({ default: m.Flashcards })));
const Quiz = lazy(() => import('@/features/learn/Quiz').then((m) => ({ default: m.Quiz })));
const Tests = lazy(() => import('@/features/learn/Tests').then((m) => ({ default: m.Tests })));
const Tutor = lazy(() => import('@/features/tutor/Tutor').then((m) => ({ default: m.Tutor })));
const Progress = lazy(() => import('@/features/progress/Progress').then((m) => ({ default: m.Progress })));
const Report = lazy(() => import('@/features/report/Report').then((m) => ({ default: m.Report })));
const Settings = lazy(() => import('@/features/settings/Settings').then((m) => ({ default: m.Settings })));

function Routes() {
  const { route } = useRouter();
  switch (route.name) {
    case 'today':
      return <Today />;
    case 'plan':
      return <Plan />;
    case 'subjects':
      return <SubjectsPage />;
    case 'subject':
      return route.param ? <SubjectDetail subjectKey={route.param} /> : <SubjectsPage />;
    case 'chapter':
      return route.param ? <ChapterDetail chapterId={route.param} /> : <SubjectsPage />;
    case 'learn':
      return <Learn />;
    case 'flashcards':
      return <Flashcards chapterId={route.param} />;
    case 'quiz':
      return <Quiz chapterId={route.param} />;
    case 'tests':
      return <Tests />;
    case 'tutor':
      return <Tutor chapterId={route.param} />;
    case 'progress':
      return <Progress />;
    case 'report':
      return <Report />;
    case 'settings':
      return <Settings />;
    default:
      return <Today />;
  }
}

function AnimatedRoute() {
  const { route } = useRouter();
  // Tutor manages its own full-height layout; don't wrap in the rising transition.
  const key = route.name + (route.param ?? '');
  // Suspense must sit OUTSIDE AnimatePresence: if a lazy route suspends while
  // inside a motion element, Framer skips the enter animation and the content
  // stays stuck at its `initial` opacity (invisible).
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-32">
          <Spinner className="h-6 w-6" />
        </div>
      }
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={key}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <Routes />
        </motion.div>
      </AnimatePresence>
    </Suspense>
  );
}

function Shell() {
  const { route } = useRouter();
  // `undefined` = still loading; `null` = loaded but no settings row yet.
  const settings = useLiveQuery(async () => (await db.settings.get('app')) ?? null, []);
  const [seeded, setSeeded] = useState(false);
  const setAiReady = useStore((s) => s.setAiReady);

  useEffect(() => {
    ensureSeeded().then(() => setSeeded(true));
    isAIReady().then(setAiReady);
  }, [setAiReady]);

  if (!seeded || settings === undefined) {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  if (!settings?.onboarded || route.name === 'onboarding') {
    return <Onboarding />;
  }

  return (
    <MotionConfig reducedMotion={settings.reducedMotion ? 'always' : 'never'}>
      <AppShell>
        <AnimatedRoute />
      </AppShell>
      <CommandPalette />
    </MotionConfig>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <Shell />
      <Toaster />
    </RouterProvider>
  );
}
