import { useEffect } from 'react';
import { Command } from 'cmdk';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Sparkles,
  CalendarRange,
  Layers,
  GraduationCap,
  MessageCircle,
  LineChart,
  Settings as SettingsIcon,
  BookOpen,
  Zap,
} from 'lucide-react';
import { useStore } from '@/store/useStore';
import { useRouter, type RouteName } from '@/lib/router';
import { db } from '@/lib/db';
import { SUBJECT_COLOR } from '@/components/ui';

const PAGES: { name: RouteName; label: string; icon: typeof Sparkles }[] = [
  { name: 'today', label: 'Today', icon: Sparkles },
  { name: 'plan', label: 'Plan', icon: CalendarRange },
  { name: 'subjects', label: 'Subjects', icon: Layers },
  { name: 'learn', label: 'Learn', icon: GraduationCap },
  { name: 'flashcards', label: 'Flashcards', icon: Zap },
  { name: 'tutor', label: 'Ask the Tutor', icon: MessageCircle },
  { name: 'progress', label: 'Progress', icon: LineChart },
  { name: 'report', label: 'Weekly Report', icon: LineChart },
  { name: 'settings', label: 'Settings', icon: SettingsIcon },
];

export function CommandPalette() {
  const open = useStore((s) => s.paletteOpen);
  const setOpen = useStore((s) => s.setPalette);
  const { navigate } = useRouter();
  const chapters = useLiveQuery(() => db.chapters.toArray(), []) ?? [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!useStore.getState().paletteOpen);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [setOpen]);

  const go = (name: RouteName, param?: string) => {
    setOpen(false);
    navigate(name, param);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="glass relative w-full max-w-[560px] overflow-hidden rounded-2xl"
          >
            <Command label="Command Palette" className="[&_[cmdk-input]]:outline-none">
              <Command.Input
                autoFocus
                placeholder="Jump to a page or chapter…"
                className="w-full border-b border-hairline bg-transparent px-5 py-4 text-[15px] text-ink placeholder:text-ink-tertiary"
              />
              <Command.List className="max-h-[52vh] overflow-y-auto p-2">
                <Command.Empty className="px-3 py-8 text-center text-sm text-ink-tertiary">
                  Nothing found.
                </Command.Empty>
                <Command.Group heading="Pages" className="px-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:text-ink-tertiary">
                  {PAGES.map((p) => (
                    <Item key={p.name} onSelect={() => go(p.name)}>
                      <p.icon size={16} className="text-ink-secondary" />
                      {p.label}
                    </Item>
                  ))}
                </Command.Group>
                <Command.Group heading="Chapters" className="px-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:text-ink-tertiary">
                  {chapters.map((c) => (
                    <Item key={c.id} value={`${c.name} ${c.unit}`} onSelect={() => go('chapter', c.id)}>
                      <BookOpen size={16} style={{ color: SUBJECT_COLOR[c.subject] }} />
                      <span className="flex-1 truncate">{c.name}</span>
                      <span className="text-[11px] text-ink-tertiary">{c.unit}</span>
                    </Item>
                  ))}
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Item({
  children,
  onSelect,
  value,
}: {
  children: React.ReactNode;
  onSelect: () => void;
  value?: string;
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink-secondary aria-selected:bg-white/[0.07] aria-selected:text-ink"
    >
      {children}
    </Command.Item>
  );
}
