import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, ArrowRight, Flame, RefreshCw, Sparkles } from 'lucide-react';
import { db, type Chapter, type Mission } from '@/lib/db';
import { Button, GlassCard, ProgressRing, SubjectDot, Pill, SUBJECT_COLOR } from '@/components/ui';
import { FocusSession } from './FocusSession';
import {
  generateMissions,
  computeMomentum,
  computeSubjectHealth,
  overallPredicted,
  computeBacklog,
  weeksUntilExam,
} from '@/lib/studyEngine';
import { pickCoachTone, coachLine, type CoachSnapshot } from '@/lib/ai/services';
import { greeting, formatMinutes, relativeDay } from '@/lib/utils';
import { useRouter } from '@/lib/router';
import { SUBJECT_NAME } from '@/data/syllabus';

export function Today() {
  const { navigate } = useRouter();
  const [focus, setFocus] = useState<{ chapter: Chapter; mission?: Mission } | null>(null);

  // Generate today's missions once (a write — must NOT live inside useLiveQuery).
  useEffect(() => {
    generateMissions().catch(() => {});
  }, []);

  const missions = useLiveQuery(() => db.missions.where('date').equals(new Date().toISOString().slice(0, 10)).toArray(), []);

  const chaptersById = useLiveQuery(async () => {
    const all = await db.chapters.toArray();
    return Object.fromEntries(all.map((c) => [c.id, c]));
  }, []);

  const settings = useLiveQuery(() => db.settings.get('app'), []);
  const momentum = useLiveQuery(() => computeMomentum(), []);
  const health = useLiveQuery(() => computeSubjectHealth(), []);
  const backlog = useLiveQuery(() => computeBacklog(), []);

  const snapshot: CoachSnapshot | null = useMemo(() => {
    if (!settings || !health || !momentum) return null;
    const predicted = overallPredicted(health);
    const target = Math.round(health.reduce((a, h) => a + h.target, 0) / health.length);
    const worst = [...health].sort((a, b) => a.predicted - a.target - (b.predicted - b.target))[0];
    return {
      predicted,
      target,
      momentum: momentum.score,
      streak: momentum.streak,
      backlog: backlog ?? 0,
      weeksLeft: weeksUntilExam(settings),
      todayMinutes: 0,
      worstSubject: worst?.name,
    };
  }, [settings, health, momentum, backlog]);

  const todayLog = useLiveQuery(() => db.dayLogs.get(new Date().toISOString().slice(0, 10)), []);
  const todayMinutes = todayLog?.minutesStudied ?? 0;

  const tone = snapshot ? pickCoachTone({ ...snapshot, todayMinutes }, settings?.coachTone) : 'calm';
  const line = snapshot ? coachLine({ ...snapshot, todayMinutes }, tone) : '';

  const sorted = (missions ?? []).slice().sort((a, b) => (a.slot === b.slot ? b.priorityScore - a.priorityScore : a.slot === 'primary' ? -1 : 1));
  const pending = sorted.filter((m) => m.status !== 'done' && m.status !== 'skipped');
  const primary = pending.find((m) => m.slot === 'primary') ?? pending[0];
  const optional = pending.filter((m) => m !== primary).slice(0, 2);
  const doneCount = sorted.filter((m) => m.status === 'done').length;

  const start = (m: Mission) => {
    const chapter = chaptersById?.[m.chapterId];
    if (chapter) setFocus({ chapter, mission: m });
  };

  return (
    <div>
      {/* header */}
      <div className="mb-7 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-ink-tertiary">{greeting()}.</p>
          <h1 className="mt-0.5 text-[28px] font-semibold tracking-tight">
            {primary || pending.length ? 'One clear move.' : doneCount > 0 ? "Today's missions cleared." : 'A calm start.'}
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {momentum && (
            <div className="hidden items-center gap-2 sm:flex">
              <Flame size={15} className="text-accent" />
              <span className="text-sm tabular-nums text-ink-secondary">{momentum.streak}-day streak</span>
            </div>
          )}
          <ProgressRing value={momentum?.score ?? 0} size={52} stroke={4} label={`${momentum?.score ?? 0}`} sub="mom" />
        </div>
      </div>

      {/* coach line */}
      {line && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 flex items-start gap-3 rounded-xl border border-hairline bg-white/[0.02] px-4 py-3"
        >
          <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-accent/15 text-accent">
            <Sparkles size={13} />
          </span>
          <p className="text-[14.5px] leading-relaxed text-ink-secondary text-balance">{line}</p>
        </motion.div>
      )}

      {/* primary mission */}
      <AnimatePresence mode="popLayout">
        {primary && chaptersById?.[primary.chapterId] ? (
          <motion.div key={primary.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }}>
            <PrimaryCard mission={primary} chapter={chaptersById[primary.chapterId]} onStart={() => start(primary)} />
          </motion.div>
        ) : (
          <GlassCard className="text-center">
            <p className="text-base font-medium">{doneCount > 0 ? 'All missions done for today. ' : ''}Nothing queued.</p>
            <p className="mt-1 text-sm text-ink-secondary">Generate today's plan or browse your subjects.</p>
            <div className="mt-4 flex justify-center gap-2">
              <Button variant="primary" onClick={() => generateMissions(true)}>
                <RefreshCw size={15} /> Plan my day
              </Button>
              <Button variant="ghost" onClick={() => navigate('subjects')}>
                Browse subjects
              </Button>
            </div>
          </GlassCard>
        )}
      </AnimatePresence>

      {/* optional */}
      {optional.length > 0 && (
        <div className="mt-5">
          <div className="mb-2.5 flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-ink-tertiary">Also good today</p>
            <button onClick={() => generateMissions(true)} className="flex items-center gap-1.5 text-xs text-ink-tertiary hover:text-ink-secondary">
              <RefreshCw size={12} /> Reshuffle
            </button>
          </div>
          <div className="space-y-2.5">
            {optional.map(
              (m) =>
                chaptersById?.[m.chapterId] && (
                  <OptionalCard key={m.id} mission={m} chapter={chaptersById[m.chapterId]} onStart={() => start(m)} />
                ),
            )}
          </div>
        </div>
      )}

      {/* today footer stats */}
      <div className="mt-8 grid grid-cols-3 gap-3">
        <MiniStat label="Studied today" value={formatMinutes(todayMinutes)} />
        <MiniStat label="Missions done" value={`${doneCount}`} />
        <MiniStat label="Predicted" value={snapshot ? `${snapshot.predicted}%` : '—'} accent />
      </div>

      <AnimatePresence>
        {focus && <FocusSession chapter={focus.chapter} missionId={focus.mission?.id} kind={focus.mission?.kind} onClose={() => setFocus(null)} />}
      </AnimatePresence>
    </div>
  );
}

function PrimaryCard({ mission, chapter, onStart }: { mission: Mission; chapter: Chapter; onStart: () => void }) {
  const color = SUBJECT_COLOR[chapter.subject];
  return (
    <GlassCard
      className="relative overflow-hidden"
      style={{ background: `linear-gradient(160deg, ${color}14, rgba(22,22,28,0.6) 55%)` }}
    >
      <div className="absolute right-0 top-0 h-40 w-40 opacity-[0.12] blur-2xl" style={{ background: color }} />
      <div className="relative">
        <div className="mb-3 flex items-center gap-2">
          <Pill color={color}>
            <SubjectDot subject={chapter.subject} size={7} /> {SUBJECT_NAME[chapter.subject]}
          </Pill>
          <Pill>{mission.kind === 'revise' ? 'Revision' : 'Learn'}</Pill>
          <span className="ml-auto text-xs text-ink-tertiary">~{formatMinutes(mission.estMinutes)}</span>
        </div>
        <h2 className="font-serif text-[26px] leading-snug tracking-tight text-balance">{chapter.name}</h2>
        <p className="mt-2 max-w-lg text-[14px] leading-relaxed text-ink-secondary text-balance">{mission.reason}</p>
        <div className="mt-5 flex items-center gap-3">
          <Button variant="primary" size="lg" onClick={onStart}>
            <Play size={17} /> Start focus
          </Button>
          <span className="text-xs text-ink-tertiary">{chapter.ncertRef}</span>
        </div>
      </div>
    </GlassCard>
  );
}

function OptionalCard({ mission, chapter, onStart }: { mission: Mission; chapter: Chapter; onStart: () => void }) {
  const color = SUBJECT_COLOR[chapter.subject];
  return (
    <motion.button
      layout
      onClick={onStart}
      whileHover={{ y: -2 }}
      className="group flex w-full items-center gap-4 rounded-xl border border-hairline bg-surface px-4 py-3.5 text-left transition-colors hover:bg-white/[0.04]"
    >
      <span className="h-9 w-1 rounded-full" style={{ backgroundColor: color }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{chapter.name}</p>
        <p className="truncate text-xs text-ink-tertiary">{mission.reason}</p>
      </div>
      <span className="text-xs text-ink-tertiary">~{formatMinutes(mission.estMinutes)}</span>
      <ArrowRight size={16} className="text-ink-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-ink-secondary" />
    </motion.button>
  );
}

function MiniStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="surface px-4 py-3.5">
      <p className="text-[11px] uppercase tracking-wider text-ink-tertiary">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${accent ? 'text-accent' : ''}`}>{value}</p>
    </div>
  );
}
