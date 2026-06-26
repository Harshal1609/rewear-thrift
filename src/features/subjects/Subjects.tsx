import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import {
  ChevronRight,
  ArrowLeft,
  Play,
  Video,
  FileText,
  ClipboardList,
  BookOpen,
  Zap,
  MessageCircle,
  Check,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { db, type Chapter, type ChapterStatus } from '@/lib/db';
import { Button, PageHeader, ThinBar, Pill, SubjectDot, SUBJECT_COLOR, Spinner, EmptyState } from '@/components/ui';
import { useRouter } from '@/lib/router';
import { SUBJECT_NAME, type SubjectKey } from '@/data/syllabus';
import { formatMinutes, uid } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { isAIReady } from '@/lib/ai/provider';
import { generateFlashcards } from '@/lib/ai/services';
import { newCardDefaults } from '@/lib/spacedRepetition';
import { FocusSession } from '@/features/today/FocusSession';

const STATUS_LABEL: Record<ChapterStatus, string> = {
  notStarted: 'Not started',
  learning: 'Learning',
  revising: 'Revising',
  done: 'Done',
};

export function SubjectsPage() {
  const { navigate } = useRouter();
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) ?? [];
  const chapters = useLiveQuery(() => db.chapters.toArray(), []) ?? [];

  return (
    <div>
      <PageHeader title="Subjects" subtitle="Five subjects, chapter by chapter. Tap to open resources and track progress." />
      <div className="grid gap-3 sm:grid-cols-2">
        {subjects.map((s) => {
          const subChapters = chapters.filter((c) => c.subject === s.key);
          const total = subChapters.reduce((a, c) => a + c.boardWeight, 0) || 1;
          const done = subChapters.filter((c) => c.status === 'done').reduce((a, c) => a + c.boardWeight, 0);
          const completion = (done / total) * 100;
          const color = SUBJECT_COLOR[s.key];
          return (
            <motion.button
              key={s.key}
              whileHover={{ y: -3 }}
              onClick={() => navigate('subject', s.key)}
              className="surface group relative overflow-hidden p-5 text-left transition-colors hover:bg-white/[0.03]"
            >
              <div className="absolute right-0 top-0 h-24 w-24 opacity-10 blur-2xl" style={{ background: color }} />
              <div className="relative">
                <div className="mb-3 flex items-center justify-between">
                  <span className="flex items-center gap-2.5">
                    <SubjectDot subject={s.key} size={10} />
                    <span className="text-[15px] font-medium">{s.name}</span>
                  </span>
                  <ChevronRight size={16} className="text-ink-tertiary transition-transform group-hover:translate-x-0.5" />
                </div>
                <ThinBar value={completion} color={color} />
                <div className="mt-2.5 flex items-center justify-between text-xs text-ink-tertiary">
                  <span>
                    {subChapters.filter((c) => c.status === 'done').length}/{subChapters.length} chapters
                  </span>
                  <span className="tabular-nums">Target {s.target}%</span>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

export function SubjectDetail({ subjectKey }: { subjectKey: string }) {
  const { navigate } = useRouter();
  const key = subjectKey as SubjectKey;
  const subject = useLiveQuery(() => db.subjects.get(key), [key]);
  const chapters = useLiveQuery(() => db.chapters.where('subject').equals(key).toArray(), [key]) ?? [];

  if (!subject) return null;
  const color = SUBJECT_COLOR[key];
  const units = [...new Set(chapters.map((c) => c.unit))];

  return (
    <div>
      <button onClick={() => navigate('subjects')} className="mb-5 flex items-center gap-1.5 text-sm text-ink-tertiary hover:text-ink-secondary">
        <ArrowLeft size={15} /> Subjects
      </button>
      <PageHeader
        title={subject.name}
        subtitle={`${chapters.filter((c) => c.status === 'done').length} of ${chapters.length} chapters complete · Target ${subject.target}%`}
      />
      <div className="space-y-6">
        {units.map((unit) => (
          <div key={unit}>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-ink-tertiary">{unit}</p>
            <div className="space-y-2">
              {chapters
                .filter((c) => c.unit === unit)
                .map((c) => (
                  <button
                    key={c.id}
                    onClick={() => navigate('chapter', c.id)}
                    className="group flex w-full items-center gap-3.5 rounded-xl border border-hairline bg-surface px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
                  >
                    <StatusDot status={c.status} color={color} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-medium">{c.name}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1 w-20 overflow-hidden rounded-full bg-white/[0.06]">
                          <div className="h-full rounded-full" style={{ width: `${c.confidence}%`, backgroundColor: color }} />
                        </div>
                        <span className="text-[11px] text-ink-tertiary">{STATUS_LABEL[c.status]}</span>
                      </div>
                    </div>
                    <span className="text-[11px] text-ink-tertiary">{c.boardWeight}m</span>
                    <ChevronRight size={15} className="text-ink-tertiary transition-transform group-hover:translate-x-0.5" />
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ChapterDetail({ chapterId }: { chapterId: string }) {
  const { navigate } = useRouter();
  const toast = useStore((s) => s.toast);
  const chapter = useLiveQuery(() => db.chapters.get(chapterId), [chapterId]);
  const resources = useLiveQuery(() => db.resources.where('chapterId').equals(chapterId).toArray(), [chapterId]) ?? [];
  const cardCount = useLiveQuery(() => db.flashcards.where('chapterId').equals(chapterId).count(), [chapterId]) ?? 0;
  const [focus, setFocus] = useState(false);
  const [genning, setGenning] = useState(false);

  if (!chapter) return null;
  const color = SUBJECT_COLOR[chapter.subject];

  const setStatus = async (status: ChapterStatus) => {
    const confidence = status === 'done' ? Math.max(chapter.confidence, 85) : status === 'notStarted' ? 0 : chapter.confidence;
    await db.chapters.update(chapter.id, { status, confidence, lastTouched: Date.now() });
    toast(`Marked ${STATUS_LABEL[status].toLowerCase()}`, status === 'done' ? 'success' : 'default');
  };

  const genCards = async () => {
    if (!(await isAIReady())) {
      toast('Connect an AI key in Settings first', 'warn');
      navigate('settings');
      return;
    }
    setGenning(true);
    try {
      const cards = await generateFlashcards(SUBJECT_NAME[chapter.subject], chapter.name, 10);
      const now = Date.now();
      await db.flashcards.bulkPut(
        cards.map((c) => ({
          id: uid('fc_'),
          chapterId: chapter.id,
          subject: chapter.subject,
          front: c.front,
          back: c.back,
          ...newCardDefaults(),
          createdAt: now,
          source: 'ai' as const,
        })),
      );
      toast(`Generated ${cards.length} flashcards`, 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Generation failed', 'risk');
    } finally {
      setGenning(false);
    }
  };

  return (
    <div>
      <button onClick={() => navigate('subject', chapter.subject)} className="mb-5 flex items-center gap-1.5 text-sm text-ink-tertiary hover:text-ink-secondary">
        <ArrowLeft size={15} /> {SUBJECT_NAME[chapter.subject]}
      </button>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Pill color={color}>
          <SubjectDot subject={chapter.subject} size={7} /> {chapter.unit}
        </Pill>
        <Pill>{chapter.boardWeight} marks</Pill>
        <Pill>~{formatMinutes(chapter.estMinutes)}</Pill>
        <Pill>{STATUS_LABEL[chapter.status]}</Pill>
      </div>
      <h1 className="font-serif text-[30px] leading-tight tracking-tight text-balance">{chapter.name}</h1>

      {/* book mapping */}
      <div className="mt-4 flex flex-wrap gap-2 text-xs text-ink-tertiary">
        {chapter.ncertRef && <span className="rounded-md border border-hairline px-2 py-1">NCERT · {chapter.ncertRef}</span>}
        {chapter.dkGoelRef && <span className="rounded-md border border-hairline px-2 py-1">DK Goel · {chapter.dkGoelRef}</span>}
        {chapter.sandeepGargRef && <span className="rounded-md border border-hairline px-2 py-1">Sandeep Garg · {chapter.sandeepGargRef}</span>}
      </div>

      {/* primary actions */}
      <div className="mt-6 flex flex-wrap gap-2.5">
        <Button variant="primary" size="lg" onClick={() => setFocus(true)}>
          <Play size={17} /> Start focus
        </Button>
        <Button variant="ghost" onClick={() => navigate('tutor', chapter.id)}>
          <MessageCircle size={16} /> Ask the tutor
        </Button>
        <Button variant="ghost" onClick={genCards} disabled={genning}>
          {genning ? <Spinner /> : <Zap size={16} />} {cardCount > 0 ? `Flashcards (${cardCount})` : 'Generate flashcards'}
        </Button>
        {cardCount > 0 && (
          <Button variant="quiet" onClick={() => navigate('flashcards', chapter.id)}>
            Review cards
          </Button>
        )}
      </div>

      {/* status control */}
      <div className="mt-6 surface p-4">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-ink-tertiary">Mark progress</p>
        <div className="flex flex-wrap gap-2">
          {(['notStarted', 'learning', 'revising', 'done'] as ChapterStatus[]).map((st) => (
            <button
              key={st}
              onClick={() => setStatus(st)}
              className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors"
              style={
                chapter.status === st
                  ? { borderColor: color, backgroundColor: `${color}1a`, color }
                  : { borderColor: 'rgba(255,255,255,0.06)', color: '#9A9AA2' }
              }
            >
              {chapter.status === st && <Check size={14} />}
              {STATUS_LABEL[st]}
            </button>
          ))}
        </div>
      </div>

      {/* resources */}
      <div className="mt-6">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-ink-tertiary">Resources</p>
        {resources.length === 0 ? (
          <EmptyState title="No resources" />
        ) : (
          <div className="space-y-2">
            {resources.map((r) => (
              <a
                key={r.id}
                href={r.url}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-3 rounded-xl border border-hairline bg-surface px-4 py-3 transition-colors hover:bg-white/[0.04]"
              >
                <ResourceIcon type={r.type} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{r.title}</p>
                  <p className="text-[11px] text-ink-tertiary">{r.source}</p>
                </div>
                <ExternalLink size={14} className="text-ink-tertiary transition-colors group-hover:text-ink-secondary" />
              </a>
            ))}
          </div>
        )}
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-tertiary">
          <Sparkles size={11} /> Links open curated searches so they never go stale. Connect AI for exact picks.
        </p>
      </div>

      {focus && <FocusSession chapter={chapter} kind={chapter.status === 'revising' ? 'revise' : 'learn'} onClose={() => setFocus(false)} />}
    </div>
  );
}

function StatusDot({ status, color }: { status: ChapterStatus; color: string }) {
  if (status === 'done') return <Check size={16} style={{ color }} />;
  const fill = status === 'notStarted' ? 'transparent' : color;
  const opacity = status === 'learning' ? 0.5 : 1;
  return <span className="h-3.5 w-3.5 rounded-full border-2" style={{ borderColor: color, backgroundColor: fill, opacity }} />;
}

function ResourceIcon({ type }: { type: string }) {
  const Icon = type === 'video' ? Video : type === 'pyq' ? ClipboardList : type === 'notes' ? FileText : BookOpen;
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-ink-secondary">
      <Icon size={15} />
    </span>
  );
}
