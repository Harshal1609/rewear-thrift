import Dexie, { type Table } from 'dexie';
import { CHAPTERS, SUBJECTS, type SubjectKey } from '@/data/syllabus';

export type ChapterStatus = 'notStarted' | 'learning' | 'revising' | 'done';

export interface Subject {
  key: SubjectKey;
  name: string;
  target: number;
  currentLevel: number; // 0-10
  accentHue: string;
  books: string[];
}

export interface Chapter {
  id: string; // `${subject}:${slug}`
  subject: SubjectKey;
  name: string;
  unit: string;
  boardWeight: number;
  difficulty: number;
  ncertRef?: string;
  dkGoelRef?: string;
  sandeepGargRef?: string;
  status: ChapterStatus;
  confidence: number; // 0-100
  lastTouched?: number; // epoch ms
  estMinutes: number; // estimated study minutes to first-pass
}

export type ResourceType = 'video' | 'notes' | 'pyq' | 'test' | 'book';

export interface Resource {
  id: string;
  chapterId: string;
  type: ResourceType;
  title: string;
  url: string;
  source: string;
  free: boolean;
}

export interface Session {
  id: string;
  date: string; // YYYY-MM-DD
  chapterId: string;
  subject: SubjectKey;
  plannedMin: number;
  actualMin: number;
  type: 'learn' | 'revise' | 'practice' | 'test';
  recallScore?: number; // 0-100
  createdAt: number;
}

export interface Mission {
  id: string;
  date: string;
  chapterId: string;
  subject: SubjectKey;
  priorityScore: number;
  reason: string;
  kind: 'learn' | 'revise' | 'practice';
  estMinutes: number;
  status: 'pending' | 'active' | 'done' | 'skipped';
  slot: 'primary' | 'optional';
}

export interface Flashcard {
  id: string;
  chapterId: string;
  subject: SubjectKey;
  front: string;
  back: string;
  ease: number; // SM-2
  interval: number; // days
  reps: number;
  lapses: number;
  dueDate: number; // epoch ms
  createdAt: number;
  source: 'seed' | 'ai' | 'manual';
}

export interface QuizAttempt {
  id: string;
  chapterId: string;
  subject: SubjectKey;
  score: number;
  total: number;
  weakTags: string[];
  takenAt: number;
}

export interface TestRecord {
  id: string;
  subject: SubjectKey | 'mixed';
  title: string;
  type: 'mock' | 'pyq' | 'adaptive' | 'quiz';
  scoreObtained: number;
  scoreMax: number;
  durationMin: number;
  takenAt: number;
  payload?: unknown; // stored generated questions for review
}

export interface Settings {
  id: 'app';
  onboarded: boolean;
  examDate: string; // YYYY-MM-DD
  weekdayHours: number;
  weekendHours: number;
  aiProvider: 'claude' | 'openai' | 'none';
  apiKeyObscured?: string;
  aiModel: string;
  coachTone: 'adaptive' | 'calm' | 'tough' | 'urgent';
  reducedMotion: boolean;
  startedAt: number;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  context?: string;
  createdAt: number;
}

export interface DayLog {
  date: string; // YYYY-MM-DD
  minutesStudied: number;
  missionsDone: number;
  cardsReviewed: number;
}

class AtlasDB extends Dexie {
  subjects!: Table<Subject, string>;
  chapters!: Table<Chapter, string>;
  resources!: Table<Resource, string>;
  sessions!: Table<Session, string>;
  missions!: Table<Mission, string>;
  flashcards!: Table<Flashcard, string>;
  quizzes!: Table<QuizAttempt, string>;
  tests!: Table<TestRecord, string>;
  settings!: Table<Settings, string>;
  chat!: Table<ChatMessage, string>;
  dayLogs!: Table<DayLog, string>;

  constructor() {
    super('atlas');
    this.version(1).stores({
      subjects: 'key',
      chapters: 'id, subject, status, unit',
      resources: 'id, chapterId, type',
      sessions: 'id, date, chapterId, subject',
      missions: 'id, date, chapterId, status',
      flashcards: 'id, chapterId, subject, dueDate',
      quizzes: 'id, chapterId, subject, takenAt',
      tests: 'id, subject, takenAt',
      settings: 'id',
      chat: 'id, threadId, createdAt',
      dayLogs: 'date',
    });
  }
}

export const db = new AtlasDB();

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 40);
}

/** Estimate first-pass study minutes from weight + difficulty */
function estimateMinutes(boardWeight: number, difficulty: number): number {
  const base = 35 + boardWeight * 6 + difficulty * 15;
  return Math.round(base / 5) * 5;
}

function ytSearch(q: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

function buildResources(chapterId: string, subjectName: string, chapterName: string, hint?: string): Resource[] {
  const q = `${subjectName} class 12 ${chapterName}`;
  const list: Resource[] = [
    {
      id: `${chapterId}:vid`,
      chapterId,
      type: 'video',
      title: `${chapterName} — One-Shot Lecture`,
      url: ytSearch(`${q} one shot ${hint ?? ''}`),
      source: 'YouTube (curated search)',
      free: true,
    },
    {
      id: `${chapterId}:vid2`,
      chapterId,
      type: 'video',
      title: `${chapterName} — Concept + Numericals`,
      url: ytSearch(`${q} explanation numericals solved`),
      source: 'YouTube (curated search)',
      free: true,
    },
    {
      id: `${chapterId}:pyq`,
      chapterId,
      type: 'pyq',
      title: `${chapterName} — Previous Year Questions`,
      url: ytSearch(`${q} previous year questions board`),
      source: 'PYQ search',
      free: true,
    },
    {
      id: `${chapterId}:notes`,
      chapterId,
      type: 'notes',
      title: `${chapterName} — Revision Notes`,
      url: ytSearch(`${q} short notes revision pdf`),
      source: 'Notes search',
      free: true,
    },
    {
      id: `${chapterId}:ncert`,
      chapterId,
      type: 'book',
      title: 'NCERT Official Textbook (PDF)',
      url: 'https://ncert.nic.in/textbook.php',
      source: 'NCERT',
      free: true,
    },
  ];
  return list;
}

let seedingPromise: Promise<void> | null = null;

/** Idempotent seed of the syllabus. Safe to call on every boot. */
export async function ensureSeeded(): Promise<void> {
  if (seedingPromise) return seedingPromise;
  seedingPromise = (async () => {
    const count = await db.chapters.count();
    if (count > 0) return;

    await db.transaction('rw', db.subjects, db.chapters, db.resources, async () => {
      await db.subjects.bulkPut(
        SUBJECTS.map((s) => ({
          key: s.key,
          name: s.name,
          target: s.target,
          currentLevel: s.currentLevel,
          accentHue: s.accentHue,
          books: s.books,
        })),
      );

      const chapters: Chapter[] = [];
      const resources: Resource[] = [];
      const subjectNameByKey = Object.fromEntries(SUBJECTS.map((s) => [s.key, s.name]));

      for (const c of CHAPTERS) {
        const id = `${c.subject}:${slug(c.name)}`;
        chapters.push({
          id,
          subject: c.subject,
          name: c.name,
          unit: c.unit,
          boardWeight: c.boardWeight,
          difficulty: c.difficulty,
          ncertRef: c.ncertRef,
          dkGoelRef: c.dkGoelRef,
          sandeepGargRef: c.sandeepGargRef,
          status: 'notStarted',
          confidence: 0,
          estMinutes: estimateMinutes(c.boardWeight, c.difficulty),
        });
        resources.push(...buildResources(id, subjectNameByKey[c.subject], c.name, c.searchHint));
      }

      await db.chapters.bulkPut(chapters);
      await db.resources.bulkPut(resources);
    });
  })();
  return seedingPromise;
}

export async function getSettings(): Promise<Settings | undefined> {
  return db.settings.get('app');
}

export function todayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}
