/**
 * CBSE Class 12 Commerce — Syllabus map (2025-26 aligned).
 *
 * Chapter structure is hand-built from the official CBSE curriculum and the
 * NCERT / DK Goel / Sandeep Garg tables of contents. Board weights are the
 * marks-per-unit guidance from CBSE and are editable inside the app — they feed
 * the study engine's prioritisation, they are not exam guarantees.
 *
 * `difficulty` is a 1-5 estimate (5 = hardest) used only to weight time budgets.
 */

export type SubjectKey = 'acc' | 'bst' | 'eco' | 'eng' | 'math';

export interface SubjectSeed {
  key: SubjectKey;
  name: string;
  /** Default board target (%) — editable in onboarding */
  target: number;
  /** Self-rated current level 0-10 — editable in onboarding */
  currentLevel: number;
  accentHue: string;
  /** Primary books the student owns, used for resource mapping labels */
  books: string[];
}

export interface ChapterSeed {
  subject: SubjectKey;
  name: string;
  unit: string;
  /** Marks weight (board) — drives prioritisation */
  boardWeight: number;
  difficulty: number; // 1-5
  ncertRef?: string;
  dkGoelRef?: string;
  sandeepGargRef?: string;
  /** Optional extra search hint for resource generation */
  searchHint?: string;
}

export const SUBJECTS: SubjectSeed[] = [
  { key: 'acc', name: 'Accountancy', target: 95, currentLevel: 5, accentHue: '#5EA4A0', books: ['NCERT', 'DK Goel'] },
  { key: 'bst', name: 'Business Studies', target: 100, currentLevel: 7, accentHue: '#C98A6B', books: ['NCERT'] },
  { key: 'eco', name: 'Economics', target: 95, currentLevel: 5, accentHue: '#7C8FB8', books: ['NCERT', 'Sandeep Garg'] },
  { key: 'eng', name: 'English Core', target: 95, currentLevel: 8, accentHue: '#8FA67E', books: ['NCERT (Flamingo / Vistas)'] },
  { key: 'math', name: 'Applied Mathematics', target: 60, currentLevel: 0, accentHue: '#9B7FA6', books: ['NCERT (241)'] },
];

export const CHAPTERS: ChapterSeed[] = [
  // ───────────────────────── ACCOUNTANCY ─────────────────────────
  // Part A — Accounting for Partnership Firms and Companies
  { subject: 'acc', unit: 'Partnership Firms', name: 'Accounting for Partnership: Fundamentals', boardWeight: 10, difficulty: 3, ncertRef: 'Part A · Ch 1', dkGoelRef: 'Vol 1 · Ch 1-2' },
  { subject: 'acc', unit: 'Partnership Firms', name: 'Goodwill: Nature and Valuation', boardWeight: 4, difficulty: 3, ncertRef: 'Part A · Ch 2', dkGoelRef: 'Vol 1 · Ch 3' },
  { subject: 'acc', unit: 'Partnership Firms', name: 'Reconstitution: Change in Profit-Sharing Ratio', boardWeight: 6, difficulty: 4, ncertRef: 'Part A · Ch 3', dkGoelRef: 'Vol 1 · Ch 4' },
  { subject: 'acc', unit: 'Partnership Firms', name: 'Admission of a Partner', boardWeight: 8, difficulty: 4, ncertRef: 'Part A · Ch 3', dkGoelRef: 'Vol 1 · Ch 5' },
  { subject: 'acc', unit: 'Partnership Firms', name: 'Retirement and Death of a Partner', boardWeight: 6, difficulty: 4, ncertRef: 'Part A · Ch 4', dkGoelRef: 'Vol 1 · Ch 6' },
  { subject: 'acc', unit: 'Partnership Firms', name: 'Dissolution of a Partnership Firm', boardWeight: 6, difficulty: 4, ncertRef: 'Part A · Ch 5', dkGoelRef: 'Vol 1 · Ch 7' },
  // Companies
  { subject: 'acc', unit: 'Company Accounts', name: 'Accounting for Share Capital', boardWeight: 8, difficulty: 4, ncertRef: 'Part A · Ch 6', dkGoelRef: 'Vol 2 · Ch 1' },
  { subject: 'acc', unit: 'Company Accounts', name: 'Issue and Redemption of Debentures', boardWeight: 6, difficulty: 4, ncertRef: 'Part A · Ch 7', dkGoelRef: 'Vol 2 · Ch 2' },
  // Part B — Analysis of Financial Statements
  { subject: 'acc', unit: 'Financial Statements', name: 'Financial Statements of a Company', boardWeight: 6, difficulty: 3, ncertRef: 'Part B · Ch 1', dkGoelRef: 'Vol 3 · Ch 1' },
  { subject: 'acc', unit: 'Financial Statements', name: 'Analysis: Comparative & Common Size', boardWeight: 4, difficulty: 2, ncertRef: 'Part B · Ch 2', dkGoelRef: 'Vol 3 · Ch 2' },
  { subject: 'acc', unit: 'Financial Statements', name: 'Accounting Ratios', boardWeight: 8, difficulty: 3, ncertRef: 'Part B · Ch 3', dkGoelRef: 'Vol 3 · Ch 3' },
  { subject: 'acc', unit: 'Financial Statements', name: 'Cash Flow Statement', boardWeight: 8, difficulty: 4, ncertRef: 'Part B · Ch 4', dkGoelRef: 'Vol 3 · Ch 4' },

  // ───────────────────────── BUSINESS STUDIES ─────────────────────────
  // Part A — Principles and Functions of Management
  { subject: 'bst', unit: 'Management', name: 'Nature and Significance of Management', boardWeight: 5, difficulty: 2, ncertRef: 'Ch 1' },
  { subject: 'bst', unit: 'Management', name: 'Principles of Management', boardWeight: 5, difficulty: 2, ncertRef: 'Ch 2' },
  { subject: 'bst', unit: 'Management', name: 'Business Environment', boardWeight: 4, difficulty: 2, ncertRef: 'Ch 3' },
  { subject: 'bst', unit: 'Management', name: 'Planning', boardWeight: 5, difficulty: 2, ncertRef: 'Ch 4' },
  { subject: 'bst', unit: 'Management', name: 'Organising', boardWeight: 7, difficulty: 3, ncertRef: 'Ch 5' },
  { subject: 'bst', unit: 'Management', name: 'Staffing', boardWeight: 6, difficulty: 3, ncertRef: 'Ch 6' },
  { subject: 'bst', unit: 'Management', name: 'Directing', boardWeight: 7, difficulty: 3, ncertRef: 'Ch 7' },
  { subject: 'bst', unit: 'Management', name: 'Controlling', boardWeight: 4, difficulty: 2, ncertRef: 'Ch 8' },
  // Part B — Business Finance and Marketing
  { subject: 'bst', unit: 'Finance & Marketing', name: 'Financial Management', boardWeight: 8, difficulty: 3, ncertRef: 'Ch 9' },
  { subject: 'bst', unit: 'Finance & Marketing', name: 'Financial Markets', boardWeight: 6, difficulty: 3, ncertRef: 'Ch 10' },
  { subject: 'bst', unit: 'Finance & Marketing', name: 'Marketing Management', boardWeight: 10, difficulty: 3, ncertRef: 'Ch 11' },
  { subject: 'bst', unit: 'Finance & Marketing', name: 'Consumer Protection', boardWeight: 6, difficulty: 2, ncertRef: 'Ch 12' },

  // ───────────────────────── ECONOMICS ─────────────────────────
  // Part A — Introductory Macroeconomics
  { subject: 'eco', unit: 'Macroeconomics', name: 'National Income and Related Aggregates', boardWeight: 10, difficulty: 4, ncertRef: 'Macro · Ch 1-2', sandeepGargRef: 'Macro · Ch 1-4' },
  { subject: 'eco', unit: 'Macroeconomics', name: 'Money and Banking', boardWeight: 6, difficulty: 3, ncertRef: 'Macro · Ch 3', sandeepGargRef: 'Macro · Ch 5-6' },
  { subject: 'eco', unit: 'Macroeconomics', name: 'Determination of Income and Employment', boardWeight: 6, difficulty: 4, ncertRef: 'Macro · Ch 4', sandeepGargRef: 'Macro · Ch 7-8' },
  { subject: 'eco', unit: 'Macroeconomics', name: 'Government Budget and the Economy', boardWeight: 6, difficulty: 3, ncertRef: 'Macro · Ch 5', sandeepGargRef: 'Macro · Ch 9' },
  { subject: 'eco', unit: 'Macroeconomics', name: 'Balance of Payments & Foreign Exchange', boardWeight: 6, difficulty: 3, ncertRef: 'Macro · Ch 6', sandeepGargRef: 'Macro · Ch 10-11' },
  // Part B — Indian Economic Development
  { subject: 'eco', unit: 'Indian Economic Development', name: 'Indian Economy on the Eve of Independence', boardWeight: 4, difficulty: 2, ncertRef: 'IED · Ch 1', sandeepGargRef: 'IED · Ch 1' },
  { subject: 'eco', unit: 'Indian Economic Development', name: 'Indian Economy 1950-1990', boardWeight: 5, difficulty: 3, ncertRef: 'IED · Ch 2', sandeepGargRef: 'IED · Ch 2' },
  { subject: 'eco', unit: 'Indian Economic Development', name: 'LPG: An Appraisal (1991 Reforms)', boardWeight: 5, difficulty: 3, ncertRef: 'IED · Ch 3', sandeepGargRef: 'IED · Ch 3' },
  { subject: 'eco', unit: 'Indian Economic Development', name: 'Human Capital Formation in India', boardWeight: 4, difficulty: 2, ncertRef: 'IED · Ch 4', sandeepGargRef: 'IED · Ch 4' },
  { subject: 'eco', unit: 'Indian Economic Development', name: 'Rural Development', boardWeight: 4, difficulty: 2, ncertRef: 'IED · Ch 5', sandeepGargRef: 'IED · Ch 5' },
  { subject: 'eco', unit: 'Indian Economic Development', name: 'Employment: Growth & Informalisation', boardWeight: 4, difficulty: 2, ncertRef: 'IED · Ch 6', sandeepGargRef: 'IED · Ch 6' },
  { subject: 'eco', unit: 'Indian Economic Development', name: 'Infrastructure', boardWeight: 3, difficulty: 2, ncertRef: 'IED · Ch 7', sandeepGargRef: 'IED · Ch 7' },
  { subject: 'eco', unit: 'Indian Economic Development', name: 'Environment and Sustainable Development', boardWeight: 3, difficulty: 2, ncertRef: 'IED · Ch 8', sandeepGargRef: 'IED · Ch 8' },
  { subject: 'eco', unit: 'Indian Economic Development', name: 'Comparative Development: India & Neighbours', boardWeight: 3, difficulty: 2, ncertRef: 'IED · Ch 9', sandeepGargRef: 'IED · Ch 9' },

  // ───────────────────────── ENGLISH CORE ─────────────────────────
  // Flamingo — Prose
  { subject: 'eng', unit: 'Flamingo · Prose', name: 'The Last Lesson', boardWeight: 4, difficulty: 1, ncertRef: 'Flamingo · 1' },
  { subject: 'eng', unit: 'Flamingo · Prose', name: 'Lost Spring', boardWeight: 4, difficulty: 1, ncertRef: 'Flamingo · 2' },
  { subject: 'eng', unit: 'Flamingo · Prose', name: 'Deep Water', boardWeight: 4, difficulty: 1, ncertRef: 'Flamingo · 3' },
  { subject: 'eng', unit: 'Flamingo · Prose', name: 'The Rattrap', boardWeight: 4, difficulty: 1, ncertRef: 'Flamingo · 4' },
  { subject: 'eng', unit: 'Flamingo · Prose', name: 'Indigo', boardWeight: 4, difficulty: 1, ncertRef: 'Flamingo · 5' },
  { subject: 'eng', unit: 'Flamingo · Prose', name: 'Poets and Pancakes', boardWeight: 3, difficulty: 1, ncertRef: 'Flamingo · 6' },
  { subject: 'eng', unit: 'Flamingo · Prose', name: 'The Interview', boardWeight: 3, difficulty: 1, ncertRef: 'Flamingo · 7' },
  { subject: 'eng', unit: 'Flamingo · Prose', name: 'Going Places', boardWeight: 3, difficulty: 1, ncertRef: 'Flamingo · 8' },
  // Flamingo — Poetry
  { subject: 'eng', unit: 'Flamingo · Poetry', name: 'My Mother at Sixty-Six', boardWeight: 2, difficulty: 1, ncertRef: 'Flamingo · P1' },
  { subject: 'eng', unit: 'Flamingo · Poetry', name: 'Keeping Quiet', boardWeight: 2, difficulty: 1, ncertRef: 'Flamingo · P2' },
  { subject: 'eng', unit: 'Flamingo · Poetry', name: 'A Thing of Beauty', boardWeight: 2, difficulty: 1, ncertRef: 'Flamingo · P3' },
  { subject: 'eng', unit: 'Flamingo · Poetry', name: 'A Roadside Stand', boardWeight: 2, difficulty: 1, ncertRef: 'Flamingo · P4' },
  { subject: 'eng', unit: 'Flamingo · Poetry', name: "Aunt Jennifer's Tigers", boardWeight: 2, difficulty: 1, ncertRef: 'Flamingo · P5' },
  // Vistas
  { subject: 'eng', unit: 'Vistas', name: 'The Third Level', boardWeight: 3, difficulty: 1, ncertRef: 'Vistas · 1' },
  { subject: 'eng', unit: 'Vistas', name: 'The Tiger King', boardWeight: 4, difficulty: 1, ncertRef: 'Vistas · 2' },
  { subject: 'eng', unit: 'Vistas', name: 'Journey to the End of the Earth', boardWeight: 3, difficulty: 1, ncertRef: 'Vistas · 3' },
  { subject: 'eng', unit: 'Vistas', name: 'The Enemy', boardWeight: 4, difficulty: 1, ncertRef: 'Vistas · 4' },
  { subject: 'eng', unit: 'Vistas', name: 'On the Face of It', boardWeight: 3, difficulty: 1, ncertRef: 'Vistas · 5' },
  { subject: 'eng', unit: 'Vistas', name: 'Memories of Childhood', boardWeight: 3, difficulty: 1, ncertRef: 'Vistas · 6' },
  // Writing & Grammar
  { subject: 'eng', unit: 'Writing Skills', name: 'Notice, Invitation & Replies', boardWeight: 4, difficulty: 2, ncertRef: 'Writing' },
  { subject: 'eng', unit: 'Writing Skills', name: 'Letters (Job / Complaint / Editor)', boardWeight: 5, difficulty: 2, ncertRef: 'Writing' },
  { subject: 'eng', unit: 'Writing Skills', name: 'Article & Report Writing', boardWeight: 5, difficulty: 2, ncertRef: 'Writing' },
  { subject: 'eng', unit: 'Reading', name: 'Reading Comprehension & Note-making', boardWeight: 20, difficulty: 2, ncertRef: 'Reading' },

  // ───────────────────────── APPLIED MATHEMATICS (241) ─────────────────────────
  { subject: 'math', unit: 'Numbers & Quantification', name: 'Modulo Arithmetic & Congruence', boardWeight: 4, difficulty: 3, ncertRef: 'Unit 1' },
  { subject: 'math', unit: 'Numbers & Quantification', name: 'Numerical Applications (Mixtures, Boats, Pipes)', boardWeight: 6, difficulty: 3, ncertRef: 'Unit 1', searchHint: 'allegation mixture pipes cisterns' },
  { subject: 'math', unit: 'Algebra', name: 'Matrices', boardWeight: 5, difficulty: 3, ncertRef: 'Unit 2' },
  { subject: 'math', unit: 'Algebra', name: 'Determinants & Inverse of a Matrix', boardWeight: 5, difficulty: 3, ncertRef: 'Unit 2' },
  { subject: 'math', unit: 'Calculus', name: 'Application of Derivatives (Maxima-Minima, Marginal)', boardWeight: 8, difficulty: 4, ncertRef: 'Unit 3' },
  { subject: 'math', unit: 'Calculus', name: 'Integration & Definite Integrals', boardWeight: 6, difficulty: 4, ncertRef: 'Unit 3' },
  { subject: 'math', unit: 'Calculus', name: 'Differential Equations', boardWeight: 4, difficulty: 3, ncertRef: 'Unit 3' },
  { subject: 'math', unit: 'Probability Distributions', name: 'Random Variables & Probability Distributions', boardWeight: 6, difficulty: 3, ncertRef: 'Unit 4' },
  { subject: 'math', unit: 'Inferential Statistics', name: 'Population, Sampling & t-test', boardWeight: 5, difficulty: 3, ncertRef: 'Unit 5' },
  { subject: 'math', unit: 'Index Numbers & Time Series', name: 'Index Numbers', boardWeight: 5, difficulty: 2, ncertRef: 'Unit 6' },
  { subject: 'math', unit: 'Index Numbers & Time Series', name: 'Time Series & Trend Analysis', boardWeight: 5, difficulty: 3, ncertRef: 'Unit 6' },
  { subject: 'math', unit: 'Financial Mathematics', name: 'EMI, Annuities & Returns', boardWeight: 6, difficulty: 3, ncertRef: 'Unit 7', searchHint: 'perpetuity sinking fund EMI' },
  { subject: 'math', unit: 'Financial Mathematics', name: 'Depreciation & Bonds', boardWeight: 4, difficulty: 2, ncertRef: 'Unit 7' },
  { subject: 'math', unit: 'Linear Programming', name: 'Linear Programming Problems', boardWeight: 5, difficulty: 3, ncertRef: 'Unit 8' },
];

/** Friendly long names for subjects */
export const SUBJECT_NAME: Record<SubjectKey, string> = {
  acc: 'Accountancy',
  bst: 'Business Studies',
  eco: 'Economics',
  eng: 'English Core',
  math: 'Applied Mathematics',
};
