import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { CalendarRange, TrendingUp, AlertCircle, Clock } from 'lucide-react';
import { db } from '@/lib/db';
import { PageHeader, ThinBar, SubjectDot, SUBJECT_COLOR, GlassCard } from '@/components/ui';
import {
  allocateSubjects,
  totalBudgetHours,
  weeklyHours,
  weeksUntilExam,
  computeBacklog,
} from '@/lib/studyEngine';
import { formatMinutes } from '@/lib/utils';

const PHASES = [
  { label: 'Build & clear backlog', desc: 'Learn new chapters, fix weak concepts.', frac: 0.55 },
  { label: 'PYQ & mock intensity', desc: 'Drill past papers, full-length tests.', frac: 0.28 },
  { label: 'Pure revision', desc: 'Spaced recall, formula sheets, polish.', frac: 0.17 },
];

export function Plan() {
  const settings = useLiveQuery(() => db.settings.get('app'), []);
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) ?? [];
  const chapters = useLiveQuery(() => db.chapters.toArray(), []) ?? [];
  const backlog = useLiveQuery(() => computeBacklog(), []) ?? 0;

  if (!settings) return null;
  const weeks = weeksUntilExam(settings);
  const budget = totalBudgetHours(settings);
  const perWeek = weeklyHours(settings);
  const allocations = allocateSubjects(subjects, chapters);
  const weekHoursMin = perWeek * 60;

  return (
    <div>
      <PageHeader title="Plan" subtitle="Your runway to boards, and where every hour should go." />

      {/* runway */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={<CalendarRange size={15} />} label="Weeks left" value={Math.round(weeks).toString()} />
        <Stat icon={<Clock size={15} />} label="Hours left" value={budget.toLocaleString()} />
        <Stat icon={<TrendingUp size={15} />} label="Per week" value={`${perWeek}h`} />
        <Stat
          icon={<AlertCircle size={15} />}
          label="Backlog"
          value={backlog > 0 ? `${backlog} ch` : 'Clear'}
          tone={backlog > 0 ? 'warn' : 'ok'}
        />
      </div>

      {/* backlog recovery note */}
      {backlog > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 rounded-xl border border-warn/20 bg-warn/[0.06] px-4 py-3 text-sm text-ink-secondary">
          You're about <strong className="text-warn">{backlog} chapter{backlog > 1 ? 's' : ''}</strong> behind an even pace — no guilt. Atlas is already weighting these into your daily missions so you recover gradually without cramming.
        </motion.div>
      )}

      {/* allocation */}
      <div className="mt-8">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-ink-tertiary">Where your week goes</p>
        <div className="surface p-5">
          <div className="space-y-4">
            {allocations.map((a) => (
              <div key={a.subject}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <SubjectDot subject={a.subject} /> {a.name}
                  </span>
                  <span className="tabular-nums text-ink-secondary">
                    {formatMinutes(Math.round((weekHoursMin * a.share) / 60) * 60)} / wk
                  </span>
                </div>
                <ThinBar value={a.share * 100} color={SUBJECT_COLOR[a.subject]} />
              </div>
            ))}
          </div>
          <p className="mt-4 text-[12px] leading-relaxed text-ink-tertiary">
            Allocation = gap-to-target × difficulty × board weight. Subjects with the widest gap (and your hardest ones) get the most time; subjects already near target are protected, not over-studied.
          </p>
        </div>
      </div>

      {/* phase arc */}
      <div className="mt-8">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-ink-tertiary">The 3-phase arc</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {PHASES.map((p, i) => {
            const phaseWeeks = Math.max(1, Math.round(weeks * p.frac));
            return (
              <GlassCard key={p.label} className="p-5">
                <div className="mb-2 flex items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-md bg-accent/15 text-xs font-semibold text-accent">{i + 1}</span>
                  <span className="text-xs text-ink-tertiary">~{phaseWeeks} weeks</span>
                </div>
                <p className="text-[15px] font-medium">{p.label}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">{p.desc}</p>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone?: 'ok' | 'warn' }) {
  const color = tone === 'warn' ? '#D6A55C' : tone === 'ok' ? '#79B287' : undefined;
  return (
    <div className="surface px-4 py-3.5">
      <div className="mb-1.5 flex items-center gap-1.5 text-ink-tertiary">{icon}</div>
      <p className="text-xl font-semibold tabular-nums" style={color ? { color } : undefined}>
        {value}
      </p>
      <p className="text-[11px] uppercase tracking-wider text-ink-tertiary">{label}</p>
    </div>
  );
}
