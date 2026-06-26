import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, Sparkles, Clock, CheckCircle2, Brain } from 'lucide-react';
import { db } from '@/lib/db';
import { Button, SubjectDot, Spinner, GlassCard } from '@/components/ui';
import { Markdown } from '@/components/Markdown';
import { useRouter } from '@/lib/router';
import { computeSubjectHealth, computeMomentum, overallPredicted, overallTarget } from '@/lib/studyEngine';
import { isAIReady, getProvider } from '@/lib/ai/provider';
import { useStore } from '@/store/useStore';

export function Report() {
  const { navigate } = useRouter();
  const toast = useStore((s) => s.toast);
  const logs = useLiveQuery(() => db.dayLogs.toArray(), []) ?? [];
  const health = useLiveQuery(() => computeSubjectHealth(), []);
  const momentum = useLiveQuery(() => computeMomentum(), []);

  const [narrative, setNarrative] = useState('');
  const [loading, setLoading] = useState(false);

  if (!health || !momentum) return null;

  const weekLogs = lastNDays(logs, 7);
  const minutes = weekLogs.reduce((a, l) => a + l.minutesStudied, 0);
  const missions = weekLogs.reduce((a, l) => a + l.missionsDone, 0);
  const cards = weekLogs.reduce((a, l) => a + l.cardsReviewed, 0);
  const activeDays = weekLogs.filter((l) => l.minutesStudied >= 20).length;

  const predicted = overallPredicted(health);
  const target = overallTarget(health);
  const best = [...health].sort((a, b) => b.predicted - b.target - (a.predicted - a.target))[0];
  const worst = [...health].sort((a, b) => a.predicted - a.target - (b.predicted - b.target))[0];

  const genNarrative = async () => {
    if (!(await isAIReady())) {
      toast('Connect an AI key in Settings for the written review', 'warn');
      navigate('settings');
      return;
    }
    setLoading(true);
    try {
      const provider = await getProvider();
      const text = await provider.chat(
        [
          {
            role: 'user',
            content: `Write my weekly board-prep review as a calm, editorial 2-paragraph note (warm but honest). Data — studied ${Math.round(
              minutes / 60,
            )}h across ${activeDays}/7 days, ${missions} missions, ${cards} cards. Predicted overall ${predicted}% vs target ${target}%. Strongest: ${best.name} (${best.predicted}% vs ${best.target}). Needs work: ${worst.name} (${worst.predicted}% vs ${worst.target}). End with the single most important focus for next week.`,
          },
        ],
        { system: 'You are Atlas, a calm performance coach for one CBSE Class 12 Commerce student. Be specific, encouraging and honest. No headings or bullet lists — flowing prose.', maxTokens: 400, temperature: 0.6 },
      );
      setNarrative(text);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not generate review', 'risk');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <button onClick={() => navigate('progress')} className="mb-5 flex items-center gap-1.5 text-sm text-ink-tertiary hover:text-ink-secondary">
        <ArrowLeft size={15} /> Progress
      </button>

      <p className="text-sm uppercase tracking-widest text-ink-tertiary">Weekly review</p>
      <h1 className="mt-1 font-serif text-[32px] leading-tight tracking-tight">Your last seven days</h1>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Stat icon={<Clock size={15} />} label="Studied" value={`${Math.round(minutes / 60)}h`} />
        <Stat icon={<CheckCircle2 size={15} />} label="Missions" value={`${missions}`} />
        <Stat icon={<Brain size={15} />} label="Cards" value={`${cards}`} />
      </div>

      {/* editorial findings */}
      <div className="mt-6 space-y-3">
        <Finding>
          You showed up on <strong className="text-ink">{activeDays} of 7 days</strong>
          {activeDays >= 5 ? ' — that consistency is exactly what compounds into a 95% result.' : activeDays >= 3 ? '. Solid, but a couple more active days each week would change your trajectory.' : '. The single biggest lever right now is simply showing up more often — even 20 minutes counts.'}
        </Finding>
        <Finding>
          <span className="inline-flex items-center gap-1.5">
            <SubjectDot subject={best.subject} /> <strong className="text-ink">{best.name}</strong>
          </span>{' '}
          is your strongest line at {best.predicted}% (target {best.target}). Protect it with light revision — don't over-invest.
        </Finding>
        <Finding>
          <span className="inline-flex items-center gap-1.5">
            <SubjectDot subject={worst.subject} /> <strong className="text-ink">{worst.name}</strong>
          </span>{' '}
          needs the most attention at {worst.predicted}% vs {worst.target}. This is where next week's hours should concentrate.
        </Finding>
      </div>

      {/* AI narrative */}
      <GlassCard className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-medium">
            <Sparkles size={15} className="text-accent" /> Coach's written review
          </p>
          {!narrative && (
            <Button variant="ghost" size="sm" onClick={genNarrative} disabled={loading}>
              {loading ? <Spinner /> : 'Generate'}
            </Button>
          )}
        </div>
        {narrative ? (
          <Markdown content={narrative} />
        ) : (
          <p className="text-sm text-ink-tertiary">A personal, written summary of your week and the one thing to focus on next — generated by your AI coach.</p>
        )}
      </GlassCard>
    </div>
  );
}

function Finding({ children }: { children: React.ReactNode }) {
  return <div className="surface px-4 py-3.5 text-[15px] leading-relaxed text-ink-secondary">{children}</div>;
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="surface px-4 py-3.5">
      <div className="mb-1.5 text-ink-tertiary">{icon}</div>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-[11px] uppercase tracking-wider text-ink-tertiary">{label}</p>
    </div>
  );
}

function lastNDays(logs: { date: string; minutesStudied: number; missionsDone: number; cardsReviewed: number }[], n: number) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    out.push(logs.find((l) => l.date === key) ?? { date: key, minutesStudied: 0, missionsDone: 0, cardsReviewed: 0 });
  }
  return out;
}
