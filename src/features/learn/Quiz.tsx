import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Check, X, Sparkles } from 'lucide-react';
import { db, type Chapter } from '@/lib/db';
import { Button, EmptyState, Spinner, SubjectDot, ProgressRing, SUBJECT_COLOR, Pill } from '@/components/ui';
import { useRouter } from '@/lib/router';
import { isAIReady } from '@/lib/ai/provider';
import { generateQuiz, type GeneratedQuestion } from '@/lib/ai/services';
import { SUBJECT_NAME } from '@/data/syllabus';
import { uid, clamp } from '@/lib/utils';
import { useStore } from '@/store/useStore';

type Stage = 'pick' | 'loading' | 'run' | 'result';

export function Quiz({ chapterId }: { chapterId?: string }) {
  const { navigate } = useRouter();
  const toast = useStore((s) => s.toast);
  const chapters = useLiveQuery(() => db.chapters.toArray(), []) ?? [];

  const [stage, setStage] = useState<Stage>(chapterId ? 'pick' : 'pick');
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [questions, setQuestions] = useState<GeneratedQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);

  const startQuiz = async (c: Chapter) => {
    if (!(await isAIReady())) {
      toast('Connect an AI key in Settings to generate quizzes', 'warn');
      navigate('settings');
      return;
    }
    setChapter(c);
    setStage('loading');
    try {
      const qs = await generateQuiz(SUBJECT_NAME[c.subject], c.name, 8);
      if (!qs.length) throw new Error('No questions returned');
      setQuestions(qs);
      setIdx(0);
      setAnswers([]);
      setPicked(null);
      setStage('run');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Quiz generation failed', 'risk');
      setStage('pick');
    }
  };

  const choose = (optionIndex: number) => {
    if (picked !== null) return;
    setPicked(optionIndex);
    const next = [...answers, optionIndex];
    setAnswers(next);
    setTimeout(async () => {
      if (idx + 1 >= questions.length) {
        await finish(next);
      } else {
        setIdx(idx + 1);
        setPicked(null);
      }
    }, 850);
  };

  const finish = async (finalAnswers: number[]) => {
    if (!chapter) return;
    const correct = questions.filter((q, i) => finalAnswers[i] === q.answerIndex).length;
    const weakTags = questions.filter((q, i) => finalAnswers[i] !== q.answerIndex).map((q) => q.tag).filter(Boolean);
    const scorePct = (correct / questions.length) * 100;

    await db.transaction('rw', db.quizzes, db.chapters, async () => {
      await db.quizzes.put({
        id: uid('q_'),
        chapterId: chapter.id,
        subject: chapter.subject,
        score: correct,
        total: questions.length,
        weakTags: [...new Set(weakTags)],
        takenAt: Date.now(),
      });
      const newConf = clamp(Math.round(chapter.confidence * 0.5 + scorePct * 0.5), 0, 100);
      await db.chapters.update(chapter.id, {
        confidence: newConf,
        status: newConf >= 80 ? 'done' : chapter.status === 'notStarted' ? 'learning' : chapter.status === 'learning' ? 'revising' : chapter.status,
        lastTouched: Date.now(),
      });
    });
    setStage('result');
  };

  if (stage === 'loading') {
    return (
      <Wrap onBack={() => navigate('learn')}>
        <div className="flex flex-col items-center gap-4 py-24 text-center">
          <Spinner className="h-7 w-7" />
          <p className="text-sm text-ink-secondary">Writing a board-level quiz on {chapter?.name}…</p>
        </div>
      </Wrap>
    );
  }

  if (stage === 'run') {
    const q = questions[idx];
    return (
      <Wrap onBack={() => setStage('pick')}>
        <div className="mb-5 flex items-center justify-between">
          <Pill color={chapter ? SUBJECT_COLOR[chapter.subject] : undefined}>{chapter?.name}</Pill>
          <span className="text-sm tabular-nums text-ink-tertiary">
            {idx + 1} / {questions.length}
          </span>
        </div>
        <div className="mb-1 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div className="h-full bg-accent" animate={{ width: `${((idx + (picked !== null ? 1 : 0)) / questions.length) * 100}%` }} />
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={idx} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.25 }}>
            <h2 className="mb-6 mt-6 text-[20px] font-medium leading-snug text-balance">{q.question}</h2>
            <div className="space-y-2.5">
              {q.options.map((opt, i) => {
                const isCorrect = i === q.answerIndex;
                const isPicked = picked === i;
                let style = 'border-hairline hover:bg-white/[0.04]';
                if (picked !== null) {
                  if (isCorrect) style = 'border-ok/50 bg-ok/[0.08]';
                  else if (isPicked) style = 'border-risk/50 bg-risk/[0.08]';
                  else style = 'border-hairline opacity-50';
                }
                return (
                  <button
                    key={i}
                    disabled={picked !== null}
                    onClick={() => choose(i)}
                    className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-[15px] transition-all ${style}`}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-hairline text-xs text-ink-tertiary">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="flex-1">{opt}</span>
                    {picked !== null && isCorrect && <Check size={16} className="text-ok" />}
                    {picked !== null && isPicked && !isCorrect && <X size={16} className="text-risk" />}
                  </button>
                );
              })}
            </div>
            {picked !== null && q.answer && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 rounded-lg bg-white/[0.03] px-4 py-3 text-sm text-ink-secondary">
                {q.answer}
              </motion.p>
            )}
          </motion.div>
        </AnimatePresence>
      </Wrap>
    );
  }

  if (stage === 'result' && chapter) {
    const correct = questions.filter((q, i) => answers[i] === q.answerIndex).length;
    const pct = Math.round((correct / questions.length) * 100);
    const weak = [...new Set(questions.filter((q, i) => answers[i] !== q.answerIndex).map((q) => q.tag))];
    return (
      <Wrap onBack={() => navigate('learn')}>
        <div className="surface flex flex-col items-center gap-4 p-8 text-center">
          <ProgressRing value={pct} size={96} stroke={7} color={pct >= 70 ? '#79B287' : pct >= 40 ? '#D6A55C' : '#C97B72'} label={`${pct}%`} />
          <p className="text-lg font-medium">
            {correct} / {questions.length} correct
          </p>
          {weak.length > 0 && (
            <div className="text-center">
              <p className="mb-2 text-xs uppercase tracking-wider text-ink-tertiary">Revisit these</p>
              <div className="flex flex-wrap justify-center gap-2">
                {weak.map((t) => (
                  <Pill key={t} color="#D6A55C">
                    {t}
                  </Pill>
                ))}
              </div>
            </div>
          )}
          <div className="mt-2 flex gap-2">
            <Button variant="ghost" onClick={() => startQuiz(chapter)}>
              New quiz
            </Button>
            <Button variant="primary" onClick={() => navigate('chapter', chapter.id)}>
              Back to chapter
            </Button>
          </div>
        </div>
      </Wrap>
    );
  }

  // pick
  return (
    <Wrap onBack={() => navigate('learn')}>
      <p className="mb-4 flex items-center gap-1.5 text-sm text-ink-secondary">
        <Sparkles size={14} className="text-accent" /> Pick a chapter — Atlas writes a fresh board-level quiz each time.
      </p>
      {chapters.length === 0 ? (
        <EmptyState title="No chapters" />
      ) : (
        <div className="space-y-1.5">
          {chapters.map((c) => (
            <button
              key={c.id}
              onClick={() => startQuiz(c)}
              className="flex w-full items-center gap-3 rounded-xl border border-hairline bg-surface px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
            >
              <SubjectDot subject={c.subject} />
              <span className="flex-1 truncate text-sm">{c.name}</span>
              <span className="text-[11px] text-ink-tertiary">{c.unit}</span>
            </button>
          ))}
        </div>
      )}
    </Wrap>
  );
}

function Wrap({ children, onBack }: { children: React.ReactNode; onBack: () => void }) {
  return (
    <div>
      <button onClick={onBack} className="mb-5 flex items-center gap-1.5 text-sm text-ink-tertiary hover:text-ink-secondary">
        <ArrowLeft size={15} /> Back
      </button>
      <h1 className="mb-6 text-[28px] font-semibold tracking-tight">Quiz</h1>
      {children}
    </div>
  );
}
