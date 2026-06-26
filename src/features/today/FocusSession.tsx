import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pause, Play, X, Check, ExternalLink, Volume2 } from 'lucide-react';
import { db, todayKey, type Chapter, type Resource } from '@/lib/db';
import { Button, ProgressRing, SubjectDot } from '@/components/ui';
import { SUBJECT_COLOR } from '@/components/ui';
import { logStudy } from '@/lib/studyEngine';
import { uid, formatMinutes, clamp } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { useLiveQuery } from 'dexie-react-hooks';

type Phase = 'study' | 'recall' | 'done';

export function FocusSession({
  chapter,
  missionId,
  kind = 'learn',
  onClose,
}: {
  chapter: Chapter;
  missionId?: string;
  kind?: 'learn' | 'revise' | 'practice';
  onClose: () => void;
}) {
  const toast = useStore((s) => s.toast);
  const [phase, setPhase] = useState<Phase>('study');
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(true);
  const [recall, setRecall] = useState<number | null>(null);
  const color = SUBJECT_COLOR[chapter.subject];

  const resources = useLiveQuery(() => db.resources.where('chapterId').equals(chapter.id).toArray(), [chapter.id]) ?? [];
  const video = resources.find((r) => r.type === 'video');

  useEffect(() => {
    if (!running || phase !== 'study') return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running, phase]);

  // Esc closes, Space toggles
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase === 'study') onClose();
      if (e.code === 'Space' && phase === 'study') {
        e.preventDefault();
        setRunning((r) => !r);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [phase, onClose]);

  const minutes = Math.round(seconds / 60);
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');

  const finish = async (recallScore: number) => {
    const studied = Math.max(1, minutes);
    const newConfidence = clamp(
      kind === 'revise' ? chapter.confidence + Math.round(recallScore * 0.25) : Math.max(chapter.confidence, recallScore),
      0,
      100,
    );
    const newStatus =
      newConfidence >= 80 ? 'done' : kind === 'learn' && newConfidence > 0 ? 'revising' : chapter.status === 'notStarted' ? 'learning' : chapter.status;

    await db.transaction('rw', db.chapters, db.sessions, db.missions, db.dayLogs, async () => {
      await db.chapters.update(chapter.id, { confidence: newConfidence, status: newStatus, lastTouched: Date.now() });
      await db.sessions.put({
        id: uid('s_'),
        date: todayKey(),
        chapterId: chapter.id,
        subject: chapter.subject,
        plannedMin: chapter.estMinutes,
        actualMin: studied,
        type: kind === 'revise' ? 'revise' : 'learn',
        recallScore,
        createdAt: Date.now(),
      });
      if (missionId) await db.missions.update(missionId, { status: 'done' });
    });
    await logStudy(studied, { mission: !!missionId });
    toast(`+${formatMinutes(studied)} on ${chapter.name}`, 'success');
    setPhase('done');
    setTimeout(onClose, 1100);
  };

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex flex-col bg-canvas"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{ background: `radial-gradient(900px 500px at 50% -10%, ${color}22, transparent 60%)` }}
      />
      {/* top bar */}
      <div className="relative flex items-center justify-between px-5 py-4 md:px-8">
        <div className="flex items-center gap-2.5">
          <SubjectDot subject={chapter.subject} />
          <span className="text-sm text-ink-secondary">{chapter.unit}</span>
        </div>
        <Button variant="quiet" size="sm" onClick={onClose}>
          <X size={16} /> Exit
        </Button>
      </div>

      <AnimatePresence mode="wait">
        {phase === 'study' && (
          <motion.div key="study" className="relative flex flex-1 flex-col items-center justify-center px-6" exit={{ opacity: 0, y: -10 }}>
            <p className="mb-1 text-sm font-medium" style={{ color }}>
              {kind === 'revise' ? 'Revising' : 'Studying'}
            </p>
            <h1 className="mb-8 max-w-xl text-center font-serif text-[30px] leading-tight tracking-tight text-balance">{chapter.name}</h1>

            <div className="mb-8 font-mono text-[72px] leading-none tabular-nums tracking-tight">
              {mm}:{ss}
            </div>

            <div className="flex items-center gap-3">
              <Button variant="ghost" size="lg" onClick={() => setRunning((r) => !r)}>
                {running ? <Pause size={18} /> : <Play size={18} />}
                {running ? 'Pause' : 'Resume'}
              </Button>
              <Button variant="primary" size="lg" onClick={() => setPhase('recall')}>
                <Check size={18} /> Done — check recall
              </Button>
            </div>

            {video && (
              <a
                href={video.url}
                target="_blank"
                rel="noreferrer"
                className="mt-10 inline-flex items-center gap-2 rounded-xl border border-hairline px-4 py-2.5 text-sm text-ink-secondary transition-colors hover:text-ink hover:bg-white/[0.04]"
              >
                <ExternalLink size={15} /> Open lecture for this chapter
              </a>
            )}
            <p className="mt-6 text-xs text-ink-tertiary">Space to pause · Esc to exit</p>
          </motion.div>
        )}

        {phase === 'recall' && (
          <motion.div
            key="recall"
            className="relative flex flex-1 flex-col items-center justify-center px-6"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <p className="mb-2 text-sm text-ink-secondary">You studied {formatMinutes(Math.max(1, minutes))}. Quick honesty check —</p>
            <h2 className="mb-8 text-center text-2xl font-semibold tracking-tight text-balance">How well could you explain this now?</h2>
            <div className="grid w-full max-w-md grid-cols-2 gap-3">
              {[
                { label: 'Still foggy', v: 25, hint: 'Needs another pass' },
                { label: 'Getting there', v: 50, hint: 'Half solid' },
                { label: 'Mostly solid', v: 75, hint: 'A little revision' },
                { label: 'I could teach it', v: 95, hint: 'Locked in' },
              ].map((opt) => (
                <button
                  key={opt.v}
                  onClick={() => {
                    setRecall(opt.v);
                    finish(opt.v);
                  }}
                  className="group surface flex flex-col items-start gap-1 px-4 py-4 text-left transition-all hover:border-accent/40 hover:bg-white/[0.04] active:scale-[0.98]"
                  style={recall === opt.v ? { borderColor: color } : undefined}
                >
                  <span className="text-base font-medium">{opt.label}</span>
                  <span className="text-xs text-ink-tertiary">{opt.hint}</span>
                </button>
              ))}
            </div>
            <button className="mt-6 inline-flex items-center gap-1.5 text-xs text-ink-tertiary hover:text-ink-secondary" disabled>
              <Volume2 size={13} /> Voice teach-back · coming soon
            </button>
          </motion.div>
        )}

        {phase === 'done' && (
          <motion.div key="done" className="relative flex flex-1 flex-col items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 16 }}>
              <ProgressRing value={100} size={96} stroke={6} color={color} label="✓" />
            </motion.div>
            <p className="mt-5 text-lg font-medium">Logged. Nicely done.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
