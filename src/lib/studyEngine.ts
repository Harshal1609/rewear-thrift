import { db, todayKey, type Chapter, type Mission, type Subject, type Settings } from './db';
import type { SubjectKey } from '@/data/syllabus';
import { clamp, daysBetween, uid } from './utils';

/* ──────────────────────────────────────────────────────────────────────────
 * TIME BUDGET
 * ────────────────────────────────────────────────────────────────────────── */

export function weeksUntilExam(settings: Settings): number {
  const exam = new Date(settings.examDate);
  const days = Math.max(1, daysBetween(new Date(), exam));
  return Math.max(1, days / 7);
}

export function weeklyHours(settings: Settings): number {
  return settings.weekdayHours * 5 + settings.weekendHours * 2;
}

export function totalBudgetHours(settings: Settings): number {
  return Math.round(weeklyHours(settings) * weeksUntilExam(settings));
}

/* ──────────────────────────────────────────────────────────────────────────
 * SUBJECT PRIORITY  (gap × weightage × difficulty − strength)
 * ────────────────────────────────────────────────────────────────────────── */

export interface SubjectAllocation {
  subject: SubjectKey;
  name: string;
  share: number; // 0..1 of total time
  priority: number;
  gap: number;
}

/**
 * Allocates the time budget across subjects. Front-loads big gaps & high board
 * weight, eases off subjects already near target. A floor keeps every subject
 * from dropping to zero (you still need to maintain English & Business).
 */
export function allocateSubjects(subjects: Subject[], chapters: Chapter[]): SubjectAllocation[] {
  const weightBySubject = new Map<SubjectKey, number>();
  for (const c of chapters) {
    weightBySubject.set(c.subject, (weightBySubject.get(c.subject) ?? 0) + c.boardWeight);
  }

  const raw = subjects.map((s) => {
    const gap = clamp(s.target - s.currentLevel * 10, 0, 100); // target% vs level→%
    const boardWeight = weightBySubject.get(s.key) ?? 50;
    const avgDifficulty =
      chapters.filter((c) => c.subject === s.key).reduce((a, c) => a + c.difficulty, 0) /
      Math.max(1, chapters.filter((c) => c.subject === s.key).length);

    // Weighted priority. Gap dominates, then difficulty, then marks at stake.
    const priority =
      0.5 * (gap / 100) + 0.3 * (avgDifficulty / 5) + 0.2 * (boardWeight / 80) + 0.06; // floor
    return { subject: s.key, name: s.name, priority, gap };
  });

  const sum = raw.reduce((a, r) => a + r.priority, 0) || 1;
  return raw
    .map((r) => ({ ...r, share: r.priority / sum }))
    .sort((a, b) => b.share - a.share);
}

/* ──────────────────────────────────────────────────────────────────────────
 * CHAPTER SCORING  →  DAILY MISSIONS
 * ────────────────────────────────────────────────────────────────────────── */

/** Hour-of-day energy fit. The student peaks evening / late-night, so harder
 * chapters score better in those windows. */
function energyFit(difficulty: number, hour: number): number {
  const peak = hour >= 18 || hour < 2; // evening / late-night
  if (peak) return 0.5 + (difficulty / 5) * 0.5; // reward hard work at peak
  if (hour >= 12 && hour < 18) return 0.6; // afternoon: neutral
  return 0.45; // morning: lighter
}

function decayUrgency(chapter: Chapter, now: number): number {
  if (!chapter.lastTouched) return chapter.status === 'notStarted' ? 0.7 : 1;
  const days = (now - chapter.lastTouched) / 86_400_000;
  // Revising chapters become urgent as memory decays.
  return clamp(0.4 + days / 14, 0.4, 1.4);
}

export interface ScoredChapter {
  chapter: Chapter;
  score: number;
  reason: string;
  kind: 'learn' | 'revise' | 'practice';
}

export function scoreChapters(
  chapters: Chapter[],
  allocations: SubjectAllocation[],
  hour = new Date().getHours(),
  now = Date.now(),
): ScoredChapter[] {
  const shareBySubject = new Map(allocations.map((a) => [a.subject, a.share]));

  return chapters
    .filter((c) => c.status !== 'done')
    .map((c) => {
      const subjectShare = shareBySubject.get(c.subject) ?? 0.1;
      const weight = c.boardWeight / 12;
      const fit = energyFit(c.difficulty, hour);
      const urgency = decayUrgency(c, now);
      const lowConfidencePush = c.status === 'revising' ? (100 - c.confidence) / 100 : 0.4;

      const score =
        subjectShare * 2.2 + weight * 0.9 + fit * 0.8 + urgency * 0.9 + lowConfidencePush * 0.7;

      const kind: ScoredChapter['kind'] =
        c.status === 'revising' ? 'revise' : c.status === 'learning' ? 'learn' : 'learn';

      const reason = buildReason(c, allocations, kind, hour);
      return { chapter: c, score, reason, kind };
    })
    .sort((a, b) => b.score - a.score);
}

function buildReason(
  c: Chapter,
  allocations: SubjectAllocation[],
  kind: ScoredChapter['kind'],
  hour: number,
): string {
  const alloc = allocations.find((a) => a.subject === c.subject);
  const peak = hour >= 18 || hour < 2;
  if (kind === 'revise') return `Memory is fading on this — a quick revision locks it back in.`;
  if (alloc && alloc.gap >= 40)
    return `${alloc.name} has the widest gap to your target${
      c.difficulty >= 4 && peak ? ', and your evening focus suits its difficulty.' : '.'
    }`;
  if (c.boardWeight >= 8) return `High-weight chapter (${c.boardWeight} marks) — strong return on time.`;
  if (c.difficulty >= 4 && peak) return `A demanding chapter — best tackled now while you're sharp.`;
  return `A solid next step to keep ${alloc?.name ?? 'this subject'} moving forward.`;
}

/**
 * Generate (or regenerate) today's missions: 1 primary + up to 2 optional,
 * spread across subjects so the day isn't monomaniacal.
 */
export async function generateMissions(force = false): Promise<Mission[]> {
  const date = todayKey();
  const existing = await db.missions.where('date').equals(date).toArray();
  if (existing.length && !force) return existing.sort(slotSort);

  if (force) {
    const pendingIds = existing.filter((m) => m.status === 'pending').map((m) => m.id);
    if (pendingIds.length) await db.missions.bulkDelete(pendingIds);
  }
  const done = existing.filter((m) => m.status !== 'pending');

  const [subjects, chapters] = await Promise.all([db.subjects.toArray(), db.chapters.toArray()]);
  const allocations = allocateSubjects(subjects, chapters);
  const scored = scoreChapters(chapters, allocations);

  const chosen: ScoredChapter[] = [];
  const usedSubjects = new Set<SubjectKey>(done.map((m) => m.subject));
  for (const s of scored) {
    if (chosen.length >= 3) break;
    // Diversify: at most prefer not repeating a subject already chosen/done.
    if (usedSubjects.has(s.chapter.subject) && chosen.length >= 1) continue;
    chosen.push(s);
    usedSubjects.add(s.chapter.subject);
  }
  // Backfill if diversity left us short.
  if (chosen.length < 3) {
    for (const s of scored) {
      if (chosen.length >= 3) break;
      if (chosen.includes(s)) continue;
      chosen.push(s);
    }
  }

  const missions: Mission[] = chosen.map((sc, i) => ({
    id: uid('m_'),
    date,
    chapterId: sc.chapter.id,
    subject: sc.chapter.subject,
    priorityScore: Number(sc.score.toFixed(3)),
    reason: sc.reason,
    kind: sc.kind,
    estMinutes: sc.chapter.estMinutes,
    status: 'pending',
    slot: i === 0 ? 'primary' : 'optional',
  }));

  if (missions.length) await db.missions.bulkPut(missions);
  return [...done, ...missions].sort(slotSort);
}

function slotSort(a: Mission, b: Mission): number {
  if (a.slot !== b.slot) return a.slot === 'primary' ? -1 : 1;
  return b.priorityScore - a.priorityScore;
}

/* ──────────────────────────────────────────────────────────────────────────
 * MARKS PREDICTION  &  SUBJECT HEALTH
 * ────────────────────────────────────────────────────────────────────────── */

export interface SubjectHealth {
  subject: SubjectKey;
  name: string;
  target: number;
  predicted: number;
  completion: number; // 0-100
  avgConfidence: number;
  onTrack: boolean;
  weakChapters: { id: string; name: string }[];
}

export async function computeSubjectHealth(): Promise<SubjectHealth[]> {
  const [subjects, chapters, quizzes] = await Promise.all([
    db.subjects.toArray(),
    db.chapters.toArray(),
    db.quizzes.toArray(),
  ]);

  return subjects.map((s) => {
    const subChapters = chapters.filter((c) => c.subject === s.key);
    const totalWeight = subChapters.reduce((a, c) => a + c.boardWeight, 0) || 1;
    const doneWeight = subChapters
      .filter((c) => c.status === 'done')
      .reduce((a, c) => a + c.boardWeight, 0);
    const completion = (doneWeight / totalWeight) * 100;

    const avgConfidence =
      subChapters.reduce((a, c) => a + c.confidence, 0) / Math.max(1, subChapters.length);

    const subQuizzes = quizzes.filter((q) => q.subject === s.key);
    const quizAccuracy =
      subQuizzes.length > 0
        ? (subQuizzes.reduce((a, q) => a + q.score / Math.max(1, q.total), 0) / subQuizzes.length) * 100
        : avgConfidence;

    // Predicted = baseline from current level, lifted by completion, confidence,
    // and demonstrated quiz accuracy. Capped near (but not above) target ceiling.
    const baseline = s.currentLevel * 10;
    const predicted = clamp(
      baseline * 0.35 + completion * 0.3 + avgConfidence * 0.15 + quizAccuracy * 0.2,
      baseline * 0.4,
      99,
    );

    const weakChapters = subChapters
      .filter((c) => c.status !== 'notStarted' && c.confidence < 55)
      .sort((a, b) => a.confidence - b.confidence)
      .slice(0, 3)
      .map((c) => ({ id: c.id, name: c.name }));

    return {
      subject: s.key,
      name: s.name,
      target: s.target,
      predicted: Math.round(predicted),
      completion: Math.round(completion),
      avgConfidence: Math.round(avgConfidence),
      onTrack: predicted >= s.target - 4,
      weakChapters,
    };
  });
}

export function overallPredicted(health: SubjectHealth[]): number {
  if (!health.length) return 0;
  return Math.round(health.reduce((a, h) => a + h.predicted, 0) / health.length);
}

export function overallTarget(health: SubjectHealth[]): number {
  if (!health.length) return 0;
  return Math.round(health.reduce((a, h) => a + h.target, 0) / health.length);
}

/* ──────────────────────────────────────────────────────────────────────────
 * MOMENTUM  &  BACKLOG
 * ────────────────────────────────────────────────────────────────────────── */

export async function computeMomentum(): Promise<{ score: number; streak: number; weekMinutes: number }> {
  const logs = await db.dayLogs.toArray();
  const byDate = new Map(logs.map((l) => [l.date, l]));
  const now = new Date();

  let streak = 0;
  for (let i = 0; i < 60; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const log = byDate.get(key);
    if (log && log.minutesStudied >= 20) streak++;
    else if (i === 0) continue; // today may not have started yet
    else break;
  }

  let weekMinutes = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    weekMinutes += byDate.get(d.toISOString().slice(0, 10))?.minutesStudied ?? 0;
  }

  // Momentum blends streak, weekly volume and consistency.
  const consistency = logs.slice(-7).filter((l) => l.minutesStudied >= 20).length / 7;
  const volumeScore = clamp(weekMinutes / (32 * 60), 0, 1); // vs ~32h/week target
  const score = Math.round((0.45 * clamp(streak / 14, 0, 1) + 0.3 * volumeScore + 0.25 * consistency) * 100);

  return { score, streak, weekMinutes };
}

export async function computeBacklog(): Promise<number> {
  const settings = await db.settings.get('app');
  if (!settings) return 0;
  const chapters = await db.chapters.toArray();
  const weeks = weeksUntilExam(settings);
  const totalChapters = chapters.length;
  const done = chapters.filter((c) => c.status === 'done').length;
  // Expected progress by now vs actual.
  const totalWeeks = daysBetween(new Date(settings.startedAt ? new Date(settings.startedAt) : new Date()), new Date(settings.examDate)) / 7;
  const elapsed = clamp(totalWeeks - weeks, 0, totalWeeks);
  const expectedDone = totalWeeks > 0 ? (elapsed / totalWeeks) * totalChapters : 0;
  return Math.max(0, Math.round(expectedDone - done));
}

/* ──────────────────────────────────────────────────────────────────────────
 * DAY LOG  (called when sessions complete)
 * ────────────────────────────────────────────────────────────────────────── */

export async function logStudy(minutes: number, opts: { mission?: boolean; cards?: number } = {}): Promise<void> {
  const date = todayKey();
  await db.transaction('rw', db.dayLogs, async () => {
    const existing = await db.dayLogs.get(date);
    const next = {
      date,
      minutesStudied: (existing?.minutesStudied ?? 0) + minutes,
      missionsDone: (existing?.missionsDone ?? 0) + (opts.mission ? 1 : 0),
      cardsReviewed: (existing?.cardsReviewed ?? 0) + (opts.cards ?? 0),
    };
    await db.dayLogs.put(next);
  });
}
