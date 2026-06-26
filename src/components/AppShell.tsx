import { type ReactNode } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  CalendarRange,
  Layers,
  GraduationCap,
  MessageCircle,
  LineChart,
  Settings as SettingsIcon,
  Command,
} from 'lucide-react';
import { useRouter, type RouteName } from '@/lib/router';
import { cn } from '@/lib/utils';
import { useStore } from '@/store/useStore';

const NAV: { name: RouteName; label: string; icon: typeof Sparkles }[] = [
  { name: 'today', label: 'Today', icon: Sparkles },
  { name: 'plan', label: 'Plan', icon: CalendarRange },
  { name: 'subjects', label: 'Subjects', icon: Layers },
  { name: 'learn', label: 'Learn', icon: GraduationCap },
  { name: 'tutor', label: 'Tutor', icon: MessageCircle },
  { name: 'progress', label: 'Progress', icon: LineChart },
];

const ROUTE_GROUP: Partial<Record<RouteName, RouteName>> = {
  subject: 'subjects',
  chapter: 'subjects',
  flashcards: 'learn',
  quiz: 'learn',
  tests: 'learn',
  report: 'progress',
};

export function AppShell({ children }: { children: ReactNode }) {
  const { route, navigate } = useRouter();
  const setPalette = useStore((s) => s.setPalette);
  const active = ROUTE_GROUP[route.name] ?? route.name;

  return (
    <div className="flex h-full w-full overflow-hidden">
      {/* Desktop rail */}
      <aside className="hidden md:flex md:w-[212px] md:flex-col md:shrink-0 md:border-r md:border-hairline md:px-3 md:py-5">
        <button
          onClick={() => navigate('today')}
          className="mb-6 flex items-center gap-2.5 px-3 text-left"
        >
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/15 text-accent">
            <Sparkles size={17} />
          </span>
          <span className="text-[15px] font-semibold tracking-tight">Atlas</span>
        </button>

        <nav className="flex flex-col gap-0.5">
          {NAV.map((item) => {
            const isActive = active === item.name;
            return (
              <button
                key={item.name}
                onClick={() => navigate(item.name)}
                className={cn(
                  'relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                  isActive ? 'text-ink' : 'text-ink-secondary hover:text-ink hover:bg-white/[0.04]',
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-lg bg-white/[0.06]"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                <item.icon size={17} className="relative z-10" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-0.5">
          <button
            onClick={() => setPalette(true)}
            className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm text-ink-secondary hover:bg-white/[0.04] hover:text-ink"
          >
            <span className="flex items-center gap-3">
              <Command size={16} /> Command
            </span>
            <kbd className="rounded border border-hairline px-1.5 py-0.5 font-mono text-[10px] text-ink-tertiary">⌘K</kbd>
          </button>
          <button
            onClick={() => navigate('settings')}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
              route.name === 'settings' ? 'text-ink bg-white/[0.06]' : 'text-ink-secondary hover:text-ink hover:bg-white/[0.04]',
            )}
          >
            <SettingsIcon size={16} /> Settings
          </button>
        </div>
      </aside>

      {/* Main */}
      <main id="main-scroll" className="relative flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-[920px] px-5 pb-28 pt-7 md:px-10 md:pt-10 md:pb-16">
          {children}
        </div>
      </main>

      {/* Mobile / iPad tab bar */}
      <nav className="glass fixed inset-x-3 bottom-3 z-30 flex items-center justify-around rounded-2xl px-1 py-1.5 md:hidden">
        {NAV.slice(0, 5).map((item) => {
          const isActive = active === item.name;
          return (
            <button
              key={item.name}
              onClick={() => navigate(item.name)}
              className={cn(
                'flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] transition-colors',
                isActive ? 'text-accent' : 'text-ink-tertiary',
              )}
            >
              <item.icon size={20} />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
