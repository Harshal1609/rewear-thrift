import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, RotateCcw, Check } from 'lucide-react';
import { db, type Flashcard } from '@/lib/db';
import { Button, EmptyState, SubjectDot, ProgressRing } from '@/components/ui';
import { schedule, isDue, type Grade } from '@/lib/spacedRepetition';
import { logStudy } from '@/lib/studyEngine';
import { useRouter } from '@/lib/router';
import { SUBJECT_NAME } from '@/data/syllabus';
import { useStore } from '@/store/useStore';

const GRADES: { g: Grade; label: string; color: string }[] = [
  { g: 'again', label: 'Again', color: '#C97B72' },
  { g: 'hard', label: 'Hard', color: '#D6A55C' },
  { g: 'good', label: 'Good', color: '#7C8FB8' },
  { g: 'easy', label: 'Easy', color: '#79B287' },
];

export function Flashcards({ chapterId }: { chapterId?: string }) {
  const { navigate } = useRouter();
  const toast = useStore((s) => s.toast);

  const allCards = useLiveQuery(
    () => (chapterId ? db.flashcards.where('chapterId').equals(chapterId).toArray() : db.flashcards.toArray()),
    [chapterId],
  );

  const [queue, setQueue] = useState<Flashcard[]>([]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [started, setStarted] = useState(false);

  const dueCards = useMemo(() => (allCards ?? []).filter((c) => isDue(c)), [allCards]);

  const begin = () => {
    const pool = (dueCards.length ? dueCards : (allCards ?? [])).slice(0, 40);
    setQueue(pool);
    setIdx(0);
    setFlipped(false);
    setReviewed(0);
    setStarted(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!started) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [started]);

  if (allCards === undefined) return null;

  if ((allCards?.length ?? 0) === 0) {
    return (
      <Wrap onBack={() => navigate('learn')} title="Flashcards">
        <EmptyState
          title="No flashcards yet"
          body="Open a chapter and tap “Generate flashcards” (needs AI connected), or add your own. Atlas schedules them with spaced repetition so they resurface right before you'd forget."
          action={<Button variant="primary" onClick={() => navigate('subjects')}>Pick a chapter</Button>}
        />
      </Wrap>
    );
  }

  if (!started) {
    return (
      <Wrap onBack={() => navigate('learn')} title="Flashcards">
        <div className="surface flex flex-col items-center gap-4 p-8 text-center">
          <ProgressRing value={(allCards.length ? (dueCards.length / allCards.length) * 100 : 0)} size={84} stroke={6} label={`${dueCards.length}`} sub="due" />
          <div>
            <p className="text-lg font-medium">{dueCards.length > 0 ? `${dueCards.length} cards due for review` : 'Nothing due right now'}</p>
            <p className="mt-1 text-sm text-ink-secondary">{allCards.length} cards total{chapterId ? ' in this chapter' : ''}.</p>
          </div>
          <Button variant="primary" size="lg" onClick={begin}>
            {dueCards.length > 0 ? 'Start review' : 'Review anyway'}
          </Button>
        </div>
      </Wrap>
    );
  }

  if (idx >= queue.length) {
    return (
      <Wrap onBack={() => navigate('learn')} title="Flashcards">
        <div className="surface flex flex-col items-center gap-4 p-10 text-center">
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16 }}>
            <ProgressRing value={100} size={88} stroke={6} color="#79B287" label="✓" />
          </motion.div>
          <p className="text-lg font-medium">Reviewed {reviewed} cards. Memory reinforced.</p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={begin}>
              <RotateCcw size={15} /> Again
            </Button>
            <Button variant="primary" onClick={() => navigate('learn')}>
              Done
            </Button>
          </div>
        </div>
      </Wrap>
    );
  }

  const card = queue[idx];

  const grade = async (g: Grade) => {
    const patch = schedule(card, g);
    await db.flashcards.update(card.id, patch);
    await logStudy(0.4, { cards: 1 });
    setReviewed((r) => r + 1);
    setFlipped(false);
    if (g === 'again') {
      // requeue near the end
      setQueue((q) => [...q, { ...card, ...patch } as Flashcard]);
    }
    setTimeout(() => setIdx((i) => i + 1), 120);
  };

  return (
    <Wrap onBack={() => navigate('learn')} title="Flashcards">
      <div className="mb-4 flex items-center justify-between text-sm text-ink-tertiary">
        <span className="flex items-center gap-2">
          <SubjectDot subject={card.subject} /> {SUBJECT_NAME[card.subject]}
        </span>
        <span className="tabular-nums">
          {idx + 1} / {queue.length}
        </span>
      </div>

      <div className="relative h-[320px] [perspective:1600px]" onClick={() => setFlipped((f) => !f)}>
        <AnimatePresence>
          <motion.div
            key={card.id + (flipped ? '-b' : '-f')}
            initial={{ rotateX: flipped ? -90 : 90, opacity: 0 }}
            animate={{ rotateX: 0, opacity: 1 }}
            exit={{ rotateX: flipped ? 90 : -90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className="glass absolute inset-0 flex cursor-pointer flex-col items-center justify-center rounded-xl2 p-8 text-center [transform-style:preserve-3d]"
          >
            <p className="mb-2 text-[11px] uppercase tracking-widest text-ink-tertiary">{flipped ? 'Answer' : 'Question'}</p>
            <p className={`max-w-md text-balance ${flipped ? 'text-[17px] leading-relaxed text-ink-secondary' : 'text-[22px] font-medium leading-snug'}`}>
              {flipped ? card.back : card.front}
            </p>
            {!flipped && <p className="absolute bottom-5 text-xs text-ink-tertiary">Tap or press Space to flip</p>}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {flipped && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-5 grid grid-cols-4 gap-2">
            {GRADES.map((gr) => (
              <button
                key={gr.g}
                onClick={(e) => {
                  e.stopPropagation();
                  grade(gr.g);
                }}
                className="rounded-xl border border-hairline py-3 text-sm font-medium transition-all hover:bg-white/[0.05] active:scale-95"
                style={{ color: gr.color }}
              >
                {gr.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </Wrap>
  );
}

function Wrap({ children, onBack, title }: { children: React.ReactNode; onBack: () => void; title: string }) {
  return (
    <div>
      <button onClick={onBack} className="mb-5 flex items-center gap-1.5 text-sm text-ink-tertiary hover:text-ink-secondary">
        <ArrowLeft size={15} /> Learn
      </button>
      <h1 className="mb-6 text-[28px] font-semibold tracking-tight">{title}</h1>
      {children}
    </div>
  );
}
