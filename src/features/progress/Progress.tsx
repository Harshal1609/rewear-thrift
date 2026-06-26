import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { ResponsiveContainer, AreaChart, Area, XAxis, Tooltip } from 'recharts';
import { TrendingUp, AlertTriangle, ArrowRight } from 'lucide-react';
import { db } from '@/lib/db';
import { PageHeader, ProgressRing, SubjectDot, SUBJECT_COLOR, ThinBar, GlassCard, Button } from '@/components/ui';
import {
  computeSubjectHealth,
  computeMomentum,
  overallPredicted,
  overallTarget,
  type SubjectHealth,
} from '@/lib/studyEngine';
import { useRouter } from '@/lib/router';

export function Progress() {
  const { navigate } = useRouter();
  const health = useLiveQuery(() => computeSubjectHealth(), []);
  const momentum = useLiveQuery(() => computeMomentum(), []);
  const logs = useLiveQuery(() => db.dayLogs.toArray(), []) ?? [];

  if (!health || !momentum) return null;
  const predicted = overallPredicted(health);
  const target = overallTarget(health);
  const delta = predicted - target;

  // last 14 days chart
  const chart = Array.from({ length: 14 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const key = d.toISOString().slice(0, 10);
    const log = logs.find((l) => l.date === key);
    return { day: d.toLocaleDateString(undefined, { weekday: 'narrow' }), min: Math.round((log?.minutesStudied ?? 0)) };
  });

  const burnout = detectBurnout(logs);

  return (
    <div>
      <PageHeader title="Progress" subtitle="Where you stand, honestly — and what to fix next." action={<Button variant="ghost" size="sm" onClick={() => navigate('report')}>Weekly report <ArrowRight size={14} /></Button>} />

      {/* hero predicted */}
      <GlassCard className="flex items-center gap-6">
        <ProgressRing value={predicted} size={108} stroke={8} color={delta >= 0 ? '#79B287' : delta >= -5 ? '#E0B16A' : '#C97B72'} label={`${predicted}%`} sub="predicted" />
        <div className="flex-1">
          <p className="text-sm text-ink-secondary">Predicted overall</p>
          <p className="mt-0.5 text-[15px]">
            You're tracking{' '}
            <strong style={{ color: delta >= 0 ? '#79B287' : '#C97B72' }}>
              {delta >= 0 ? `${delta}% above` : `${Math.abs(delta)}% below`}
            </strong>{' '}
            your {target}% goal.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
            <Mini label="Momentum" value={`${momentum.score}`} />
            <Mini label="Streak" value={`${momentum.streak}d`} />
            <Mini label="This week" value={`${Math.round(momentum.weekMinutes / 60)}h`} />
          </div>
        </div>
      </GlassCard>

      {/* burnout / overload */}
      {burnout && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 flex items-start gap-3 rounded-xl border border-warn/25 bg-warn/[0.06] px-4 py-3">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn" />
          <p className="text-sm text-ink-secondary">{burnout}</p>
        </motion.div>
      )}

      {/* study chart */}
      <div className="mt-6 surface p-5">
        <div className="mb-3 flex items-center gap-2 text-sm text-ink-secondary">
          <TrendingUp size={15} /> Last 14 days
        </div>
        <div className="h-[120px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chart} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E0B16A" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#E0B16A" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#6A6A72' }} axisLine={false} tickLine={false} interval={0} />
              <Tooltip
                cursor={{ stroke: 'rgba(255,255,255,0.1)' }}
                contentStyle={{ background: '#1B1B22', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, fontSize: 12 }}
                labelStyle={{ color: '#9A9AA2' }}
                formatter={(v: number) => [`${v} min`, 'Studied']}
              />
              <Area type="monotone" dataKey="min" stroke="#E0B16A" strokeWidth={2} fill="url(#g)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* subject health */}
      <div className="mt-6">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-ink-tertiary">Subject health</p>
        <div className="space-y-2.5">
          {[...health].sort((a, b) => a.predicted - a.target - (b.predicted - b.target)).map((h) => (
            <SubjectRow key={h.subject} h={h} onChapter={(id) => navigate('chapter', id)} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SubjectRow({ h, onChapter }: { h: SubjectHealth; onChapter: (id: string) => void }) {
  const color = SUBJECT_COLOR[h.subject];
  const d = h.predicted - h.target;
  return (
    <div className="surface p-4">
      <div className="flex items-center gap-3">
        <SubjectDot subject={h.subject} />
        <span className="flex-1 text-sm font-medium">{h.name}</span>
        <span className="text-xs text-ink-tertiary">{h.completion}% done</span>
        <span className="w-24 text-right text-sm tabular-nums">
          <span className="font-semibold">{h.predicted}%</span>
          <span className="text-ink-tertiary"> / {h.target}</span>
        </span>
        <span className="w-10 text-right text-xs font-medium tabular-nums" style={{ color: d >= 0 ? '#79B287' : '#C97B72' }}>
          {d >= 0 ? `+${d}` : d}
        </span>
      </div>
      <div className="mt-2.5">
        <ThinBar value={h.predicted} color={color} />
      </div>
      {h.weakChapters.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-ink-tertiary">Weak:</span>
          {h.weakChapters.map((c) => (
            <button key={c.id} onClick={() => onChapter(c.id)} className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[11px] text-ink-secondary hover:text-ink">
              {c.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-ink-tertiary">{label}</p>
      <p className="text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function detectBurnout(logs: { date: string; minutesStudied: number }[]): string | null {
  if (logs.length < 4) return null;
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  const last3 = sorted.slice(-3);
  const avgLast3 = last3.reduce((a, l) => a + l.minutesStudied, 0) / 3;
  const prev = sorted.slice(-10, -3);
  const avgPrev = prev.length ? prev.reduce((a, l) => a + l.minutesStudied, 0) / prev.length : avgLast3;
  if (avgLast3 > 360 && avgLast3 > avgPrev * 1.7) {
    return "You've ramped up hard the last few days. Big jumps like this often precede a crash — protect one short break today so the momentum lasts.";
  }
  return null;
}
