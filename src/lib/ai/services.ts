import { getProvider, type ChatTurn } from './provider';
import type { SubjectHealth } from '@/lib/studyEngine';

/* ──────────────────────────────────────────────────────────────────────────
 * SHARED CONTEXT  — keeps the AI personal, not generic.
 * ────────────────────────────────────────────────────────────────────────── */

export interface TutorContext {
  subjectName?: string;
  chapterName?: string;
  currentLevel?: number; // 0-10
  target?: number;
}

const STUDENT_PROFILE = `You are Atlas, a personal tutor and coach for ONE CBSE Class 12 Commerce student in India preparing for board exams (~7 months away). Their subjects and targets: Accountancy 95+, Business Studies 100, Economics 95+, English 95+, Applied Mathematics 60+. They struggle most with Accountancy, Economics and Applied Maths, and with procrastination and "not knowing where to start". Books they own: NCERT, DK Goel (Accountancy), Sandeep Garg (Economics).`;

const TUTOR_STYLE = `Teaching style: adapt to context. For a fresh concept, teach the WHY first with a simple analogy, then the steps, then a worked example — and end by checking understanding with one quick question. For a direct doubt, be concise and unblock fast. Use CBSE board terminology and marking-scheme keywords. For numericals (Accountancy/Applied Maths), show clean step-by-step working. Use LaTeX wrapped in $...$ for math and format accounts as neat tables. Keep answers focused; never pad. Be warm but never patronising.`;

function contextBlock(ctx?: TutorContext): string {
  if (!ctx || (!ctx.subjectName && !ctx.chapterName)) return '';
  const parts: string[] = [];
  if (ctx.subjectName) parts.push(`Subject in focus: ${ctx.subjectName}.`);
  if (ctx.chapterName) parts.push(`Chapter in focus: ${ctx.chapterName}.`);
  if (typeof ctx.currentLevel === 'number') parts.push(`Their self-rated level here: ${ctx.currentLevel}/10.`);
  return `\nCurrent context — ${parts.join(' ')}`;
}

export function tutorSystemPrompt(ctx?: TutorContext): string {
  return `${STUDENT_PROFILE}\n\n${TUTOR_STYLE}${contextBlock(ctx)}`;
}

/* ──────────────────────────────────────────────────────────────────────────
 * TUTOR / DOUBT SOLVER  (streaming)
 * ────────────────────────────────────────────────────────────────────────── */

export async function streamTutor(
  history: ChatTurn[],
  ctx: TutorContext | undefined,
  onToken: (t: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const provider = await getProvider();
  return provider.chat(history, {
    system: tutorSystemPrompt(ctx),
    onToken,
    signal,
    temperature: 0.4,
    maxTokens: 1600,
  });
}

/* ──────────────────────────────────────────────────────────────────────────
 * COACH  — adaptive tone (calm / urgent / tough / celebrate)
 * ────────────────────────────────────────────────────────────────────────── */

export interface CoachSnapshot {
  predicted: number;
  target: number;
  momentum: number;
  streak: number;
  backlog: number;
  weeksLeft: number;
  todayMinutes: number;
  worstSubject?: string;
}

export type CoachTone = 'calm' | 'urgent' | 'tough' | 'celebrate';

export function pickCoachTone(s: CoachSnapshot, forced?: 'adaptive' | CoachTone): CoachTone {
  if (forced && forced !== 'adaptive') return forced;
  if (s.streak >= 3 && s.todayMinutes >= 90) return 'celebrate';
  if (s.backlog >= 4 && s.todayMinutes < 20) return 'tough';
  if (s.predicted < s.target - 5 && s.weeksLeft < 12) return 'urgent';
  return 'calm';
}

/** A fast, offline-safe one-liner so the app always has a coach voice even
 *  before AI is connected. AI can elaborate on demand. */
export function coachLine(s: CoachSnapshot, tone: CoachTone): string {
  switch (tone) {
    case 'celebrate':
      return s.streak >= 5
        ? `${s.streak} days straight. This is exactly what a 95% run looks like — keep the rhythm.`
        : `Strong session today. Momentum's building — one more chapter and it compounds.`;
    case 'urgent':
      return `Predicted ${s.predicted}% vs your ${s.target}% target, ${Math.round(s.weeksLeft)} weeks left. ${
        s.worstSubject ? `${s.worstSubject} is the gap to close first.` : 'Time to close the gap — start now.'
      }`;
    case 'tough':
      return `${s.backlog} chapters behind and nothing logged today. No lecture — just open the primary mission and start. Ten minutes.`;
    default:
      return s.todayMinutes > 0
        ? `Nicely underway. Stay with the primary mission — you don't have to feel ready, just begin.`
        : `One clear move is waiting below. Don't plan the whole day — just start the first mission.`;
  }
}

export async function elaborateCoach(s: CoachSnapshot, tone: CoachTone): Promise<string> {
  const provider = await getProvider();
  const toneInstruction = {
    calm: 'Be calm, warm and reassuring. Reduce anxiety. 2-3 sentences.',
    urgent: 'Convey honest urgency about the gap to target without inducing panic. 2-3 sentences.',
    tough: 'Be direct and hold them accountable for skipped work — firm, not cruel. 2-3 sentences.',
    celebrate: 'Celebrate the progress specifically and push them to keep the streak. 2-3 sentences.',
  }[tone];
  return provider.chat(
    [
      {
        role: 'user',
        content: `Coach me right now. Stats — predicted ${s.predicted}%, target ${s.target}%, momentum ${s.momentum}/100, streak ${s.streak} days, backlog ${s.backlog} chapters, ${Math.round(
          s.weeksLeft,
        )} weeks to boards, ${s.todayMinutes} minutes studied today${s.worstSubject ? `, weakest subject ${s.worstSubject}` : ''}.`,
      },
    ],
    { system: `${STUDENT_PROFILE}\nYou are their accountability coach. ${toneInstruction} No headings, no lists.`, maxTokens: 220, temperature: 0.6 },
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * STRUCTURED GENERATORS  — flashcards, quizzes, tests
 * ────────────────────────────────────────────────────────────────────────── */

function extractJSON<T>(text: string): T {
  // Strip code fences and find the first balanced JSON value.
  const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = cleaned.search(/[[{]/);
  if (start === -1) throw new Error('AI returned no JSON.');
  const open = cleaned[start];
  const close = open === '[' ? ']' : '}';
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else if (ch === '"') inStr = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return JSON.parse(cleaned.slice(start, i + 1)) as T;
    }
  }
  throw new Error('AI returned malformed JSON.');
}

export interface GeneratedCard {
  front: string;
  back: string;
}

export async function generateFlashcards(
  subjectName: string,
  chapterName: string,
  count = 10,
): Promise<GeneratedCard[]> {
  const provider = await getProvider();
  const out = await provider.complete(
    `Create ${count} high-yield CBSE Class 12 board flashcards for "${chapterName}" (${subjectName}). Mix definitions, key points, and one or two numerical/format prompts where relevant. Keep fronts as crisp questions and backs as exam-ready answers (board keywords). Return ONLY a JSON array: [{"front": "...", "back": "..."}]. No prose.`,
    { maxTokens: 1800, temperature: 0.5 },
  );
  return extractJSON<GeneratedCard[]>(out).slice(0, count);
}

export interface GeneratedQuestion {
  question: string;
  options: string[]; // empty for subjective
  answerIndex: number; // -1 for subjective
  answer: string;
  marks: number;
  tag: string;
}

export async function generateQuiz(
  subjectName: string,
  chapterName: string,
  count = 8,
): Promise<GeneratedQuestion[]> {
  const provider = await getProvider();
  const out = await provider.complete(
    `Create a ${count}-question MCQ quiz for CBSE Class 12 "${chapterName}" (${subjectName}), board-difficulty. Each item: a clear question, exactly 4 options, the correct option index (0-3), a one-line answer explanation, marks (1), and a short concept tag. Return ONLY JSON: [{"question":"...","options":["..","..","..",".."],"answerIndex":0,"answer":"...","marks":1,"tag":"..."}].`,
    { maxTokens: 2200, temperature: 0.5 },
  );
  return extractJSON<GeneratedQuestion[]>(out)
    .slice(0, count)
    .map((q) => ({ ...q, options: q.options ?? [], marks: q.marks || 1 }));
}

export interface GeneratedTest {
  title: string;
  durationMin: number;
  totalMarks: number;
  sections: { name: string; questions: GeneratedQuestion[] }[];
}

export async function generateMockPaper(
  subjectName: string,
  scope: string,
): Promise<GeneratedTest> {
  const provider = await getProvider();
  const out = await provider.complete(
    `Generate a CBSE Class 12 board-pattern test for ${subjectName}. Scope: ${scope}. Mirror the real blueprint with sections (1-mark MCQ/very-short, 3-mark short, 4-mark case-based, 6-mark long) appropriate to the subject. Provide model answers. Return ONLY JSON: {"title":"...","durationMin":90,"totalMarks":40,"sections":[{"name":"Section A (1 mark)","questions":[{"question":"...","options":[],"answerIndex":-1,"answer":"...","marks":1,"tag":"..."}]}]}. For MCQs include 4 options and a 0-based answerIndex; for subjective use options:[] and answerIndex:-1.`,
    { maxTokens: 3500, temperature: 0.5 },
  );
  return extractJSON<GeneratedTest>(out);
}
