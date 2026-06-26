import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import { Sparkles, Check, Eye, EyeOff, Download, Trash2, ExternalLink, ShieldCheck } from 'lucide-react';
import { db, type Settings as SettingsType } from '@/lib/db';
import { Button, SubjectDot, Spinner, ThinBar } from '@/components/ui';
import { obscure, reveal } from '@/lib/utils';
import { ClaudeProvider } from '@/lib/ai/claude';
import { useStore } from '@/store/useStore';
import { totalBudgetHours } from '@/lib/studyEngine';

const MODELS = [
  { id: 'claude-opus-4-8', label: 'Claude Opus 4.8 — most capable' },
  { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6 — fast & balanced' },
  { id: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5 — cheapest' },
];

export function Settings() {
  const settings = useLiveQuery(() => db.settings.get('app'), []);
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) ?? [];
  const setAiReady = useStore((s) => s.setAiReady);
  const toast = useStore((s) => s.toast);

  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState('claude-opus-4-8');
  const [testing, setTesting] = useState(false);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (settings) {
      setModel(settings.aiModel || 'claude-opus-4-8');
      setConnected(settings.aiProvider === 'claude' && !!settings.apiKeyObscured);
      if (settings.apiKeyObscured) setKey(reveal(settings.apiKeyObscured));
    }
  }, [settings]);

  if (!settings) return null;

  const patch = (p: Partial<SettingsType>) => db.settings.update('app', p);

  const saveKey = async () => {
    const trimmed = key.trim();
    if (!trimmed) {
      await patch({ aiProvider: 'none', apiKeyObscured: undefined });
      setConnected(false);
      setAiReady(false);
      toast('AI disconnected');
      return;
    }
    setTesting(true);
    try {
      const provider = new ClaudeProvider(trimmed, model);
      await provider.complete('Reply with the single word: ok', { maxTokens: 8 });
      await patch({ aiProvider: 'claude', apiKeyObscured: obscure(trimmed), aiModel: model });
      setConnected(true);
      setAiReady(true);
      toast('AI connected', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Connection failed', 'risk');
    } finally {
      setTesting(false);
    }
  };

  const exportData = async () => {
    const dump: Record<string, unknown> = {};
    for (const table of db.tables) dump[table.name] = await table.toArray();
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atlas-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Backup downloaded', 'success');
  };

  const resetAll = async () => {
    if (!confirm('Reset everything? This erases all progress, cards and chat on this device. Your API key is removed too.')) return;
    await db.delete();
    location.reload();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-ink-secondary">Everything lives on this device. Nothing is uploaded.</p>
      </div>

      {/* AI */}
      <Section title="AI engine" icon={<Sparkles size={16} />}>
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${connected ? 'bg-ok' : 'bg-ink-tertiary'}`} />
          <span className="text-sm text-ink-secondary">{connected ? 'Connected to Claude' : 'Not connected'}</span>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-ink-secondary">
          Atlas uses your own Anthropic API key for the tutor, generators and coach. It's stored only on this device and sent directly to Anthropic — never to any Atlas server.
        </p>
        <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[13px] text-accent hover:underline">
          Get an API key <ExternalLink size={12} />
        </a>

        <div className="mt-4 space-y-3">
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="sk-ant-…"
              className="w-full rounded-xl border border-hairline bg-transparent px-4 py-3 pr-11 font-mono text-sm outline-none focus:border-accent/50"
            />
            <button onClick={() => setShowKey((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-tertiary hover:text-ink">
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full rounded-xl border border-hairline bg-surface px-4 py-3 text-sm outline-none focus:border-accent/50 [color-scheme:dark]"
          >
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <Button variant="primary" onClick={saveKey} disabled={testing}>
            {testing ? <Spinner /> : connected ? <Check size={16} /> : <ShieldCheck size={16} />}
            {testing ? 'Testing…' : connected ? 'Re-test & save' : 'Connect'}
          </Button>
        </div>
      </Section>

      {/* Availability */}
      <Section title="Time & exam">
        <Range label="Weekday study" value={settings.weekdayHours} min={1} max={10} unit="hrs/day" onChange={(v) => patch({ weekdayHours: v })} />
        <Range label="Weekend study" value={settings.weekendHours} min={1} max={14} unit="hrs/day" onChange={(v) => patch({ weekendHours: v })} />
        <div className="flex items-center justify-between py-2">
          <span className="text-sm">Board exam date</span>
          <input
            type="date"
            value={settings.examDate}
            onChange={(e) => patch({ examDate: e.target.value })}
            className="rounded-lg border border-hairline bg-transparent px-2.5 py-1.5 text-sm outline-none focus:border-accent/50 [color-scheme:dark]"
          />
        </div>
        <p className="pt-1 text-[13px] text-ink-tertiary">Runway: ~{totalBudgetHours(settings).toLocaleString()} focused hours before boards.</p>
      </Section>

      {/* Targets */}
      <Section title="Targets & current level">
        <div className="space-y-4">
          {subjects.map((s) => (
            <div key={s.key}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <SubjectDot subject={s.key} /> {s.name}
                </span>
                <span className="flex items-center gap-3 text-ink-secondary">
                  <span className="tabular-nums">Lvl {s.currentLevel}/10</span>
                  <input
                    type="number"
                    min={33}
                    max={100}
                    value={s.target}
                    onChange={(e) => db.subjects.update(s.key, { target: Math.max(33, Math.min(100, Number(e.target.value) || 0)) })}
                    className="w-16 rounded-lg border border-hairline bg-transparent px-2 py-1 text-center text-sm tabular-nums outline-none focus:border-accent/50"
                  />
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                value={s.currentLevel}
                onChange={(e) => db.subjects.update(s.key, { currentLevel: Number(e.target.value) })}
                className="w-full"
                style={{ accentColor: s.accentHue }}
              />
            </div>
          ))}
        </div>
      </Section>

      {/* Coach */}
      <Section title="Coach & motion">
        <div className="py-1">
          <p className="mb-2 text-sm">Coach tone</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(['adaptive', 'calm', 'urgent', 'tough'] as const).map((t) => (
              <button
                key={t}
                onClick={() => patch({ coachTone: t })}
                className="rounded-lg border px-3 py-2 text-sm capitalize transition-colors"
                style={
                  settings.coachTone === t
                    ? { borderColor: '#E0B16A', backgroundColor: 'rgba(224,177,106,0.1)', color: '#E0B16A' }
                    : { borderColor: 'rgba(255,255,255,0.06)', color: '#9A9AA2' }
                }
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <Toggle label="Reduce motion" desc="Calmer, near-static transitions." value={settings.reducedMotion} onChange={(v) => patch({ reducedMotion: v })} />
      </Section>

      {/* Data */}
      <Section title="Your data">
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={exportData}>
            <Download size={15} /> Export backup
          </Button>
          <Button variant="danger" onClick={resetAll}>
            <Trash2 size={15} /> Reset everything
          </Button>
        </div>
      </Section>

      <p className="pb-4 text-center text-xs text-ink-tertiary">Atlas · local-first · made for one board run.</p>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="surface p-5">
      <h2 className="mb-4 flex items-center gap-2 text-[15px] font-semibold">
        {icon && <span className="text-accent">{icon}</span>}
        {title}
      </h2>
      {children}
    </motion.section>
  );
}

function Range({ label, value, min, max, unit, onChange }: { label: string; value: number; min: number; max: number; unit: string; onChange: (v: number) => void }) {
  return (
    <div className="py-2">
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

function Toggle({ label, desc, value, onChange }: { label: string; desc?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm">{label}</p>
        {desc && <p className="text-xs text-ink-tertiary">{desc}</p>}
      </div>
      <button
        onClick={() => onChange(!value)}
        className="relative h-6 w-11 rounded-full transition-colors"
        style={{ backgroundColor: value ? '#E0B16A' : 'rgba(255,255,255,0.12)' }}
        role="switch"
        aria-checked={value}
      >
        <motion.span layout className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow" style={{ left: value ? 22 : 2 }} transition={{ type: 'spring', stiffness: 500, damping: 30 }} />
      </button>
    </div>
  );
}
