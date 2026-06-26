import { clsx, type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

export function uid(prefix = ''): string {
  return prefix + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function daysBetween(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return Math.ceil(ms / 86_400_000);
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${Math.round(min)}m`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 5) return 'Late night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Late evening';
}

export function relativeDay(dateStr: string): string {
  const today = new Date().toISOString().slice(0, 10);
  if (dateStr === today) return 'Today';
  const d = new Date(dateStr);
  const diff = daysBetween(new Date(today), d);
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Lightweight reversible obfuscation for a locally-stored API key.
 * NOTE: this is obfuscation, not encryption — the key never leaves the device
 * except in direct calls to the AI provider. */
export function obscure(s: string): string {
  try {
    return btoa(encodeURIComponent(s).split('').reverse().join(''));
  } catch {
    return s;
  }
}

export function reveal(s: string): string {
  try {
    return decodeURIComponent(atob(s).split('').reverse().join(''));
  } catch {
    return s;
  }
}

export function pct(n: number): string {
  return `${Math.round(n)}%`;
}
