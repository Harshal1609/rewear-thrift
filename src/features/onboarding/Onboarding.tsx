import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Sparkles, Clock, Target } from 'lucide-react';
import { db, type Subject } from '@/lib/db';
import { SUBJECTS } from '@/data/syllabus';
import { Button, ThinBar, SubjectDot } from '@/components/ui';
import { useRouter } from '@/lib/router';
import { totalBudgetHours, weeklyHours } from '@/lib/studyEngine';
import { cn } from '@/lib/utils';

const TODAY = new Date();
function defaultExamDate(): string {
  const d = new Date(TODAY);
  d.setMonth(d.getMonth() + 7);
  return d.toISOString().slice(0, 10);
}

export function Onboarding() {
  const { navigate } = useRouter();
  const [step, setStep] = useState(0);
  const [subjects, setSubjects] = useState<Subject[]>(
    SUBJECTS.map((s) => ({ key: s.key, name: s.name, target: s.target, currentLevel: s.currentLevel, accentHue: s.accentHue, books: s.books })),
  );
  const [weekday, setWeekday] = useState(4);
  const [weekend, setWeekend] = useState(6);
  const [examDate, setExamDate] = useState(defaultExamDate());

  const fakeSettings = { examDate, weekdayHours: weekday, weekendHours: weekend } as any;
  const budget = totalBudgetHours(fakeSettings);
  const perWeek = weeklyHours(fakeSettings);

  const steps = ['welcome', 'targets', 'levels', 'availability', 'budget'] as const;

  const finish = async () => {
    await db.transaction('rw', db.subjects, db.settings, async () => {
      await db.subjects.bulkPut(subjects);
      await db.settings.put({
        id: 'app',
        onboarded: true,
        examDate,
        weekdayHours: weekday,
        weekendHours: weekend,
        aiProvider: 'none',
        aiModel: 'claude-opus-4-8',
        coachTone: 'adaptive',
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        startedAt: Date.now(),
      });
    });
    navigate('today');
  };

  const next = () => (step < steps.length - 1 ? setStep(step + 1) : finish());

  return (
    <div className="flex h-full w-full items-center justify-center px-5">
      <div className="w-full max-w-[560px]">
        <div className="mb-8 flex items-center gap-2">
          {steps.map((_, i) => (
            <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div className="h-full bg-accent" initial={false} animate={{ width: i <= step ? '100%' : '0%' }} transition={{ duration: 0.4 }} />
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            {step === 0 && (
              <div className="text-center">
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 18 }}
                  className="mx-auto mb-6 grid h-16 w-16 place-items-center rounded-2xl bg-accent/15 text-accent"
                >
                  <Sparkles size={28} />
                </motion.div>
                <h1 className="font-serif text-[34px] leading-tight tracking-tight">Welcome to Atlas.</h1>
                <p className="mx-auto mt-3 max-w-sm text-[15px] leading-relaxed text-ink-secondary text-balance">
                  A calm place that always knows your next right move toward a 95%+ board run. Let's set it up in under three minutes.
                </p>
              </div>
            )}

            {step === 1 && (
              <div>
                <Header icon={<Target size={18} />} title="Your targets" sub="Confirm or fine-tune the score you're chasing in each subject." />
                <div className="space-y-2">
                  {subjects.map((s, i) => (
                    <div key={s.key} className="surface flex items-center gap-4 px-4 py-3">
                      <SubjectDot subject={s.key} />
                      <span className="flex-1 text-sm">{s.name}</span>
                      <input
                        type="number"
                        min={33}
                        max={100}
                        value={s.target}
                        onChange={(e) => {
                          const v = Math.max(33, Math.min(100, Number(e.target.value) || 0));
                          setSubjects((arr) => arr.map((x, idx) => (idx === i ? { ...x, target: v } : x)));
                        }}
                        className="w-16 rounded-lg border border-hairline bg-transparent px-2 py-1.5 text-center text-sm tabular-nums outline-none focus:border-accent/50"
                      />
                      <span className="text-sm text-ink-tertiary">%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <Header icon={<Sparkles size={18} />} title="Where you stand today" sub="Be honest — this calibrates the whole plan. 0 = haven't started, 10 = exam-ready." />
                <div className="space-y-4">
                  {subjects.map((s, i) => (
                    <div key={s.key}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          <SubjectDot subject={s.key} /> {s.name}
                        </span>
                        <span className="tabular-nums text-ink-secondary">{s.currentLevel}/10</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={10}
                        value={s.currentLevel}
                        onChange={(e) =>
                          setSubjects((arr) => arr.map((x, idx) => (idx === i ? { ...x, currentLevel: Number(e.target.value) } : x)))
                        }
                        className="w-full accent-accent"
                        style={{ accentColor: s.accentHue }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 3 && (
              <div>
                <Header icon={<Clock size={18} />} title="Your time" sub="How much can you realistically give, and when are boards?" />
                <div className="space-y-5">
                  <SliderRow label="Weekday study" value={weekday} unit="hrs/day" min={1} max={10} onChange={setWeekday} />
                  <SliderRow label="Weekend study" value={weekend} unit="hrs/day" min={1} max={14} onChange={setWeekend} />
                  <div className="surface flex items-center justify-between px-4 py-3">
                    <span className="text-sm">Board exam starts</span>
                    <input
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="rounded-lg border border-hairline bg-transparent px-2.5 py-1.5 text-sm outline-none focus:border-accent/50 [color-scheme:dark]"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="text-center">
                <p className="text-sm uppercase tracking-widest text-ink-tertiary">Your runway</p>
                <div className="my-4 font-serif text-[64px] leading-none tracking-tight">
                  <Counter to={budget} />
                  <span className="ml-2 text-2xl text-ink-secondary">hours</span>
                </div>
                <p className="mx-auto max-w-md text-[15px] leading-relaxed text-ink-secondary text-balance">
                  That's roughly <strong className="text-ink">{perWeek} focused hours every week</strong> before boards. Enough to close every gap — if we spend it on the right thing each day. Atlas will make sure you do.
                </p>
                <div className="mt-6 space-y-2 text-left">
                  {subjects.map((s) => (
                    <div key={s.key} className="flex items-center gap-3">
                      <SubjectDot subject={s.key} />
                      <span className="w-36 text-sm text-ink-secondary">{s.name}</span>
                      <ThinBar value={(s.currentLevel / 10) * 100} color={s.accentHue} />
                      <span className="w-12 text-right text-xs tabular-nums text-ink-tertiary">→ {s.target}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-9 flex items-center justify-between">
          <Button variant="quiet" onClick={() => (step > 0 ? setStep(step - 1) : undefined)} className={cn(step === 0 && 'invisible')}>
            Back
          </Button>
          <Button variant="primary" size="lg" onClick={next}>
            {step === steps.length - 1 ? 'Enter Atlas' : 'Continue'}
            <ArrowRight size={17} />
          </Button>
        </div>
      </div>
    </div>
  );
}

function Header({ icon, title, sub }: { icon: React.ReactNode; title: string; sub: string }) {
  return (
    <div className="mb-6">
      <div className="mb-3 inline-grid h-10 w-10 place-items-center rounded-xl bg-accent/15 text-accent">{icon}</div>
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1.5 text-sm text-ink-secondary text-balance">{sub}</p>
    </div>
  );
}

function SliderRow({ label, value, unit, min, max, onChange }: { label: string; value: number; unit: string; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span>{label}</span>
        <span className="tabular-nums text-ink-secondary">
          {value} {unit}
        </span>
      </div>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" style={{ accentColor: '#E0B16A' }} />
    </div>
  );
}

function Counter({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const dur = 900;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setN(Math.round(eased * to));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <span className="tabular-nums">{n.toLocaleString()}</span>;
}
