import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Sparkles, X, Square, Trash2, MessageCircle } from 'lucide-react';
import { db, type ChatMessage } from '@/lib/db';
import { Button, SubjectDot, SUBJECT_COLOR, Spinner } from '@/components/ui';
import { Markdown } from '@/components/Markdown';
import { useRouter } from '@/lib/router';
import { isAIReady } from '@/lib/ai/provider';
import { streamTutor, type TutorContext } from '@/lib/ai/services';
import { SUBJECT_NAME } from '@/data/syllabus';
import { uid } from '@/lib/utils';
import { useStore } from '@/store/useStore';

const THREAD = 'main';

const SUGGESTIONS = [
  'Explain this chapter from scratch with an example',
  'Give me 3 board-likely questions and answers',
  'I keep making mistakes here — quiz me',
  'Summarise this in a one-page cheat sheet',
];

export function Tutor({ chapterId }: { chapterId?: string }) {
  const { navigate } = useRouter();
  const toast = useStore((s) => s.toast);
  const chapter = useLiveQuery(() => (chapterId ? db.chapters.get(chapterId) : undefined), [chapterId]);
  const subject = useLiveQuery(() => (chapter ? db.subjects.get(chapter.subject) : undefined), [chapter]);
  const stored = useLiveQuery(() => db.chat.where('threadId').equals(THREAD).sortBy('createdAt'), []) ?? [];

  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [draft, setDraft] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const ctx: TutorContext | undefined = chapter
    ? { subjectName: SUBJECT_NAME[chapter.subject], chapterName: chapter.name, currentLevel: subject?.currentLevel, target: subject?.target }
    : undefined;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [stored.length, draft]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || streaming) return;
    if (!(await isAIReady())) {
      toast('Connect an AI key in Settings to chat', 'warn');
      navigate('settings');
      return;
    }
    setInput('');
    const userMsg: ChatMessage = { id: uid('c_'), threadId: THREAD, role: 'user', content, context: chapter?.name, createdAt: Date.now() };
    await db.chat.put(userMsg);

    const history = [...stored, userMsg].slice(-12).map((m) => ({ role: m.role, content: m.content }));
    setStreaming(true);
    setDraft('');
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const full = await streamTutor(history, ctx, (t) => setDraft((d) => d + t), ac.signal);
      await db.chat.put({ id: uid('c_'), threadId: THREAD, role: 'assistant', content: full || draft, createdAt: Date.now() });
    } catch (e) {
      if (!ac.signal.aborted) {
        const msg = e instanceof Error ? e.message : 'Something went wrong';
        await db.chat.put({ id: uid('c_'), threadId: THREAD, role: 'assistant', content: `⚠️ ${msg}`, createdAt: Date.now() });
      } else if (draft) {
        await db.chat.put({ id: uid('c_'), threadId: THREAD, role: 'assistant', content: draft, createdAt: Date.now() });
      }
    } finally {
      setStreaming(false);
      setDraft('');
      abortRef.current = null;
    }
  };

  const stop = () => abortRef.current?.abort();
  const clear = async () => {
    await db.chat.where('threadId').equals(THREAD).delete();
    toast('Conversation cleared');
  };

  const empty = stored.length === 0 && !streaming;

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col md:h-[calc(100dvh-5rem)]">
      {/* header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent/15 text-accent">
            <Sparkles size={18} />
          </span>
          <div>
            <h1 className="text-[17px] font-semibold leading-tight">Tutor</h1>
            <p className="text-xs text-ink-tertiary">Your patient, board-smart teacher</p>
          </div>
        </div>
        {stored.length > 0 && (
          <Button variant="quiet" size="sm" onClick={clear}>
            <Trash2 size={14} /> Clear
          </Button>
        )}
      </div>

      {/* context chip */}
      {chapter && (
        <div className="mb-3 inline-flex w-fit items-center gap-2 rounded-full border border-hairline bg-surface px-3 py-1.5 text-xs">
          <SubjectDot subject={chapter.subject} size={7} />
          <span className="text-ink-secondary">In context:</span>
          <span className="font-medium" style={{ color: SUBJECT_COLOR[chapter.subject] }}>
            {chapter.name}
          </span>
          <button onClick={() => navigate('tutor')} className="ml-1 text-ink-tertiary hover:text-ink">
            <X size={13} />
          </button>
        </div>
      )}

      {/* messages */}
      <div ref={scrollRef} className="no-scrollbar flex-1 space-y-4 overflow-y-auto pb-4">
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <MessageCircle size={28} className="mb-3 text-ink-tertiary" />
            <p className="text-[15px] font-medium">Ask anything. Get unstuck.</p>
            <p className="mt-1 max-w-xs text-sm text-ink-secondary">
              {chapter ? `Focused on ${chapter.name}.` : 'Doubts, concepts, numericals — explained the way you learn best.'}
            </p>
            <div className="mt-5 grid w-full max-w-md gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-xl border border-hairline bg-surface px-4 py-2.5 text-left text-sm text-ink-secondary transition-colors hover:bg-white/[0.04] hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {stored.map((m) => (
              <Bubble key={m.id} role={m.role} content={m.content} />
            ))}
            {streaming && <Bubble role="assistant" content={draft} streaming />}
          </>
        )}
      </div>

      {/* composer */}
      <div className="glass rounded-2xl p-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="flex items-end gap-2"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={1}
            placeholder={chapter ? `Ask about ${chapter.name}…` : 'Ask the tutor anything…'}
            className="max-h-32 flex-1 resize-none bg-transparent px-3 py-2.5 text-[15px] outline-none placeholder:text-ink-tertiary"
          />
          {streaming ? (
            <Button type="button" variant="ghost" onClick={stop} className="shrink-0">
              <Square size={15} /> Stop
            </Button>
          ) : (
            <Button type="submit" variant="primary" disabled={!input.trim()} className="shrink-0">
              <Send size={16} />
            </Button>
          )}
        </form>
      </div>
    </div>
  );
}

function Bubble({ role, content, streaming }: { role: 'user' | 'assistant'; content: string; streaming?: boolean }) {
  const isUser = role === 'user';
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={
          isUser
            ? 'max-w-[85%] rounded-2xl rounded-br-md bg-accent/15 px-4 py-2.5 text-[15px] text-ink'
            : 'max-w-[92%] rounded-2xl rounded-bl-md border border-hairline bg-surface px-4 py-3'
        }
      >
        {isUser ? (
          <p className="whitespace-pre-wrap leading-relaxed">{content}</p>
        ) : content ? (
          <Markdown content={content} />
        ) : (
          <Spinner />
        )}
        {streaming && content && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-accent align-middle" />}
      </div>
    </motion.div>
  );
}
