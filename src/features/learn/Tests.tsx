import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { ArrowLeft, FileText, Eye, EyeOff, Clock, Sparkles, Check } from 'lucide-react';
import { db, type TestRecord } from '@/lib/db';
import { Button, EmptyState, Spinner, SubjectDot, Pill, SUBJECT_COLOR } from '@/components/ui';
import { useRouter } from '@/lib/router';
import { isAIReady } from '@/lib/ai/provider';
import { generateMockPaper, type GeneratedTest } from '@/lib/ai/services';
import { SUBJECTS, SUBJECT_NAME, type SubjectKey } from '@/data/syllabus';
import { uid } from '@/lib/utils';
import { useStore } from '@/store/useStore';

type Stage = 'pick' | 'loading' | 'paper';

export function Tests() {
  const { navigate } = useRouter();
  const toast = useStore((s) => s.toast);
  const past = useLiveQuery(() => db.tests.orderBy('takenAt').reverse().limit(10).toArray(), []) ?? [];

  const [stage, setStage] = useState<Stage>('pick');
  const [subject, setSubject] = useState<SubjectKey | null>(null);
  const [paper, setPaper] = useState<GeneratedTest | null>(null);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [elapsed, setElapsed] = useState(0);

  const generate = async (key: SubjectKey) => {
    if (!(await isAIReady())) {
      toast('Connect an AI key in Settings to generate mock papers', 'warn');
      navigate('settings');
      return;
    }
    setSubject(key);
    setStage('loading');
    try {
      const chapters = await db.chapters.where('subject').equals(key).toArray();
      const scope = chapters.map((c) => c.name).slice(0, 14).join(', ');
      const p = await generateMockPaper(SUBJECT_NAME[key], scope);
      setPaper(p);
      setRevealed(new Set());
      setStage('paper');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Paper generation failed', 'risk');
      setStage('pick');
    }
  };

  const saveScore = async (obtained: number) => {
    if (!paper || !subject) return;
    const rec: TestRecord = {
      id: uid('t_'),
      subject,
      title: paper.title,
      type: 'mock',
      scoreObtained: obtained,
      scoreMax: paper.totalMarks,
      durationMin: paper.durationMin,
      takenAt: Date.now(),
      payload: paper,
    };
    await db.tests.put(rec);
    toast('Test result saved', 'success');
    setStage('pick');
    setPaper(null);
  };

  if (stage === 'loading') {
    return (
      <Wrap onBack={() => navigate('learn')}>
        <div className="flex flex-col items-center gap-4 py-24 text-center">
          <Spinner className="h-7 w-7" />
          <p className="text-sm text-ink-secondary">Building a board-pattern paper for {subject ? SUBJECT_NAME[subject] : ''}…</p>
          <p className="text-xs text-ink-tertiary">Mirroring the real blueprint — this takes a few seconds.</p>
        </div>
      </Wrap>
    );
  }

  if (stage === 'paper' && paper) {
    let qNum = 0;
    return (
      <Wrap onBack={() => setStage('pick')}>
        <div className="mb-5 rounded-xl2 border border-hairline bg-surface p-5">
          <h2 className="text-lg font-semibold">{paper.title}</h2>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-ink-secondary">
            <Pill>
              <Clock size={11} /> {paper.durationMin} min
            </Pill>
            <Pill>{paper.totalMarks} marks</Pill>
            {subject && (
              <Pill color={SUBJECT_COLOR[subject]}>
                <SubjectDot subject={subject} size={7} /> {SUBJECT_NAME[subject]}
              </Pill>
            )}
          </div>
        </div>

        <div className="space-y-6">
          {paper.sections.map((sec, si) => (
            <div key={si}>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-tertiary">{sec.name}</p>
              <div className="space-y-3">
                {sec.questions.map((q, qi) => {
                  qNum++;
                  const id = `${si}-${qi}`;
                  const open = revealed.has(id);
                  return (
                    <div key={id} className="surface p-4">
                      <div className="flex items-start gap-2.5">
                        <span className="text-sm font-medium text-ink-tertiary">{qNum}.</span>
                        <div className="flex-1">
                          <p className="text-[15px] leading-relaxed">{q.question}</p>
                          {q.options?.length > 0 && (
                            <ul className="mt-2 space-y-1 text-sm text-ink-secondary">
                              {q.options.map((o, oi) => (
                                <li key={oi}>
                                  {String.fromCharCode(65 + oi)}. {o}
                                </li>
                              ))}
                            </ul>
                          )}
                          <button
                            onClick={() =>
                              setRevealed((r) => {
                                const n = new Set(r);
                                n.has(id) ? n.delete(id) : n.add(id);
                                return n;
                              })
                            }
                            className="mt-3 inline-flex items-center gap-1.5 text-xs text-accent hover:underline"
                          >
                            {open ? <EyeOff size={12} /> : <Eye size={12} />} {open ? 'Hide' : 'Model answer'}
                          </button>
                          {open && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-2 overflow-hidden">
                              <p className="rounded-lg bg-white/[0.03] px-3 py-2.5 text-sm leading-relaxed text-ink-secondary">
                                {q.options?.length > 0 && q.answerIndex >= 0 ? `${String.fromCharCode(65 + q.answerIndex)}. ` : ''}
                                {q.answer}
                              </p>
                            </motion.div>
                          )}
                        </div>
                        <span className="text-xs text-ink-tertiary">{q.marks}m</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <ScoreEntry max={paper.totalMarks} onSave={saveScore} />
      </Wrap>
    );
  }

  return (
    <Wrap onBack={() => navigate('learn')}>
      <p className="mb-4 flex items-center gap-1.5 text-sm text-ink-secondary">
        <Sparkles size={14} className="text-accent" /> Generate a full board-pattern paper, attempt it on paper, then self-score against model answers.
      </p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {SUBJECTS.map((s) => (
          <button
            key={s.key}
            onClick={() => generate(s.key)}
            className="flex items-center gap-3 rounded-xl border border-hairline bg-surface px-4 py-4 text-left transition-colors hover:bg-white/[0.04]"
          >
            <span className="grid h-9 w-9 place-items-center rounded-lg" style={{ backgroundColor: `${SUBJECT_COLOR[s.key]}1f`, color: SUBJECT_COLOR[s.key] }}>
              <FileText size={16} />
            </span>
            <div>
              <p className="text-sm font-medium">{s.name}</p>
              <p className="text-[11px] text-ink-tertiary">Full mock · board pattern</p>
            </div>
          </button>
        ))}
      </div>

      {past.length > 0 && (
        <div className="mt-8">
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-ink-tertiary">Recent results</p>
          <div className="space-y-2">
            {past.map((t) => (
              <div key={t.id} className="flex items-center gap-3 rounded-xl border border-hairline bg-surface px-4 py-3">
                {t.subject !== 'mixed' && <SubjectDot subject={t.subject as SubjectKey} />}
                <span className="flex-1 truncate text-sm">{t.title}</span>
                <span className="text-sm font-medium tabular-nums">
                  {t.scoreObtained}/{t.scoreMax}
                </span>
                <span className="text-xs text-ink-tertiary">{Math.round((t.scoreObtained / Math.max(1, t.scoreMax)) * 100)}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Wrap>
  );
}

function ScoreEntry({ max, onSave }: { max: number; onSave: (n: number) => void }) {
  const [val, setVal] = useState('');
  return (
    <div className="mt-8 surface flex flex-wrap items-center gap-3 p-5">
      <p className="text-sm font-medium">Done? Log your score:</p>
      <input
        type="number"
        min={0}
        max={max}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        placeholder="0"
        className="w-20 rounded-lg border border-hairline bg-transparent px-3 py-2 text-center text-sm tabular-nums outline-none focus:border-accent/50"
      />
      <span className="text-sm text-ink-tertiary">/ {max}</span>
      <Button variant="primary" size="sm" onClick={() => onSave(Math.min(max, Math.max(0, Number(val) || 0)))} disabled={val === ''} className="ml-auto">
        <Check size={15} /> Save result
      </Button>
    </div>
  );
}

function Wrap({ children, onBack }: { children: React.ReactNode; onBack: () => void }) {
  return (
    <div>
      <button onClick={onBack} className="mb-5 flex items-center gap-1.5 text-sm text-ink-tertiary hover:text-ink-secondary">
        <ArrowLeft size={15} /> Learn
      </button>
      <h1 className="mb-6 text-[28px] font-semibold tracking-tight">Mock Tests</h1>
      {children}
    </div>
  );
}
