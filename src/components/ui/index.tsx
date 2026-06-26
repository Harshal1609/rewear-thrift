import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { cn } from '@/lib/utils';
import type { SubjectKey } from '@/data/syllabus';

/* ─────────────── Button ─────────────── */
type ButtonVariant = 'primary' | 'ghost' | 'quiet' | 'danger';
interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'quiet', size = 'md', children, ...props }, ref) => {
    const base =
      'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 ease-spring active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none select-none';
    const sizes = {
      sm: 'h-8 px-3 text-[13px]',
      md: 'h-10 px-4 text-sm',
      lg: 'h-12 px-6 text-[15px]',
    };
    const variants: Record<ButtonVariant, string> = {
      primary:
        'bg-accent text-canvas hover:bg-[#e9bd7c] shadow-[0_6px_24px_rgba(224,177,106,0.28)] font-semibold',
      ghost: 'bg-white/[0.04] text-ink hover:bg-white/[0.08] border border-hairline',
      quiet: 'text-ink-secondary hover:text-ink hover:bg-white/[0.05]',
      danger: 'bg-risk/15 text-risk hover:bg-risk/25 border border-risk/20',
    };
    return (
      <button ref={ref} className={cn(base, sizes[size], variants[variant], className)} {...props}>
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';

/* ─────────────── GlassCard ─────────────── */
export const GlassCard = forwardRef<HTMLDivElement, HTMLMotionProps<'div'> & { children?: ReactNode }>(
  ({ className, children, ...props }, ref) => (
    <motion.div ref={ref} className={cn('glass rounded-xl2 p-6', className)} {...props}>
      {children}
    </motion.div>
  ),
);
GlassCard.displayName = 'GlassCard';

/* ─────────────── Surface ─────────────── */
export function Surface({ className, children }: { className?: string; children?: ReactNode }) {
  return <div className={cn('surface p-5', className)}>{children}</div>;
}

/* ─────────────── ProgressRing ─────────────── */
export function ProgressRing({
  value,
  size = 64,
  stroke = 5,
  color = '#E0B16A',
  label,
  sub,
}: {
  value: number; // 0-100
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
  sub?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, value)) / 100) * c;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {label && <span className="text-sm font-semibold tabular-nums">{label}</span>}
        {sub && <span className="text-[10px] text-ink-tertiary">{sub}</span>}
      </div>
    </div>
  );
}

/* ─────────────── ThinBar ─────────────── */
export function ThinBar({ value, color = '#E0B16A', className }: { value: number; color?: string; className?: string }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]', className)}>
      <motion.div
        className="h-full rounded-full"
        style={{ backgroundColor: color }}
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

/* ─────────────── SubjectDot / Chip ─────────────── */
export const SUBJECT_COLOR: Record<SubjectKey, string> = {
  acc: '#5EA4A0',
  bst: '#C98A6B',
  eco: '#7C8FB8',
  eng: '#8FA67E',
  math: '#9B7FA6',
};

export function SubjectDot({ subject, size = 8 }: { subject: SubjectKey; size?: number }) {
  return (
    <span
      className="inline-block rounded-full"
      style={{ width: size, height: size, backgroundColor: SUBJECT_COLOR[subject], boxShadow: `0 0 10px ${SUBJECT_COLOR[subject]}66` }}
    />
  );
}

export function Pill({ children, color, className }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium', className)}
      style={color ? { backgroundColor: `${color}1f`, color } : { backgroundColor: 'rgba(255,255,255,0.06)', color: '#9A9AA2' }}
    >
      {children}
    </span>
  );
}

/* ─────────────── Section header ─────────────── */
export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-secondary">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/* ─────────────── EmptyState ─────────────── */
export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl2 border border-dashed border-hairline px-6 py-16 text-center">
      {icon && <div className="mb-3 text-ink-tertiary">{icon}</div>}
      <h3 className="text-base font-medium">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-sm text-ink-secondary">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ─────────────── Spinner ─────────────── */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn('inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-accent', className)}
      role="status"
      aria-label="Loading"
    />
  );
}
