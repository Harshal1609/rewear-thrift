import { AnimatePresence, motion } from 'framer-motion';
import { Check, AlertTriangle, Info, X } from 'lucide-react';
import { useStore } from '@/store/useStore';

const TONE = {
  default: { icon: Info, color: '#9A9AA2' },
  success: { icon: Check, color: '#79B287' },
  warn: { icon: AlertTriangle, color: '#D6A55C' },
  risk: { icon: X, color: '#C97B72' },
} as const;

export function Toaster() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismiss);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => {
          const { icon: Icon, color } = TONE[t.tone];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              onClick={() => dismiss(t.id)}
              className="glass pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-sm"
            >
              <Icon size={15} style={{ color }} />
              <span>{t.title}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
