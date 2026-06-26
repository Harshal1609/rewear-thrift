import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { Zap, ListChecks, FileText, ChevronRight } from 'lucide-react';
import { db } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { useRouter, type RouteName } from '@/lib/router';
import { isDue } from '@/lib/spacedRepetition';

export function Learn() {
  const { navigate } = useRouter();
  const cards = useLiveQuery(() => db.flashcards.toArray(), []) ?? [];
  const due = cards.filter((c) => isDue(c)).length;
  const quizCount = useLiveQuery(() => db.quizzes.count(), []) ?? 0;
  const testCount = useLiveQuery(() => db.tests.count(), []) ?? 0;

  const tools: { route: RouteName; icon: typeof Zap; title: string; desc: string; meta: string; color: string }[] = [
    { route: 'flashcards', icon: Zap, title: 'Flashcards', desc: 'Active recall with spaced repetition.', meta: due > 0 ? `${due} due now` : `${cards.length} cards`, color: '#E0B16A' },
    { route: 'quiz', icon: ListChecks, title: 'Quizzes', desc: 'Quick board-level MCQ checks per chapter.', meta: `${quizCount} taken`, color: '#7C8FB8' },
    { route: 'tests', icon: FileText, title: 'Mock Tests', desc: 'Full board-pattern papers with model answers.', meta: `${testCount} attempted`, color: '#8FA67E' },
  ];

  return (
    <div>
      <PageHeader title="Learn" subtitle="Tools that turn studying into remembering." />
      <div className="space-y-3">
        {tools.map((t, i) => (
          <motion.button
            key={t.route}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            whileHover={{ y: -2 }}
            onClick={() => navigate(t.route)}
            className="group flex w-full items-center gap-4 rounded-xl2 border border-hairline bg-surface p-5 text-left transition-colors hover:bg-white/[0.03]"
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `${t.color}1c`, color: t.color }}>
              <t.icon size={20} />
            </span>
            <div className="flex-1">
              <p className="text-[16px] font-medium">{t.title}</p>
              <p className="text-sm text-ink-secondary">{t.desc}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-ink-tertiary">{t.meta}</p>
            </div>
            <ChevronRight size={18} className="text-ink-tertiary transition-transform group-hover:translate-x-0.5" />
          </motion.button>
        ))}
      </div>
    </div>
  );
}
