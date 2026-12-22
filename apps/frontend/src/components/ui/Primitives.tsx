import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Loader2, CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useToastStore } from '../../stores';

export function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: React.ReactNode;
  variant?: 'neutral' | 'teal' | 'ai' | 'amber' | 'rose' | 'emerald';
  className?: string;
}) {
  const styles = {
    neutral: 'bg-stone-100 text-stone-700 border-stone-200/80',
    teal: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    ai: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    amber: 'bg-amber-50 text-amber-800 border-amber-200/80',
    rose: 'bg-rose-50 text-rose-700 border-rose-200/80',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight',
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  className,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'ai' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const variants = {
    primary: 'bg-obsidian text-white hover:bg-stone-800 shadow-sm hover:shadow-md',
    secondary: 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm hover:shadow-md',
    outline: 'border border-stone-300/90 bg-white text-ink hover:border-obsidian hover:bg-stone-50',
    ghost: 'text-stone-700 hover:bg-stone-200/60',
    ai: 'bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 text-white hover:brightness-110 shadow-md hover:shadow-lg',
    danger: 'bg-rose-600 text-white hover:bg-rose-700 shadow-sm',
  };
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs rounded-full',
    md: 'px-5 py-2.5 text-sm rounded-full',
    lg: 'px-7 py-3.5 text-sm font-bold rounded-full',
  };
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 font-semibold transition-all duration-200 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-[24px] bg-white p-3 animate-pulse shadow-card">
      <div className="aspect-[4/4.3] rounded-2xl bg-stone-200/80 mb-3.5" />
      <div className="h-3 w-1/3 bg-stone-200/80 rounded-full mb-2.5" />
      <div className="h-4 w-4/5 bg-stone-200/80 rounded-full mb-3.5" />
      <div className="h-5 w-1/2 bg-stone-200/80 rounded-full" />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 rounded-[28px] border border-dashed border-stone-300 bg-white/80">
      <div className="w-14 h-14 rounded-2xl bg-obsidian text-emerald-400 flex items-center justify-center mb-4 shadow-md">
        {icon}
      </div>
      <h3 className="text-xl font-bold text-ink mb-1.5 font-display">{title}</h3>
      <p className="text-sm text-stone-500 max-w-md mb-6 leading-relaxed">{description}</p>
      {action}
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismiss } = useToastStore();
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'pointer-events-auto flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold shadow-2xl bg-obsidian text-white border animate-fade-up',
            t.type === 'success' && 'border-emerald-500/40',
            t.type === 'error' && 'border-rose-500/50',
            t.type === 'info' && 'border-indigo-400/40'
          )}
        >
          {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {t.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
          {t.type === 'info' && <Info className="w-4 h-4 text-indigo-400 shrink-0" />}
          <span className="flex-1">{t.text}</span>
          <button onClick={() => dismiss(t.id)} className="text-stone-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = 'neutral',
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ReactNode;
  tone?: 'neutral' | 'teal' | 'indigo' | 'amber' | 'rose';
}) {
  const toneBg = {
    neutral: 'bg-stone-100 text-stone-800',
    teal: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70',
    indigo: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70',
    amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70',
    rose: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70',
  };
  return (
    <div className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card hover:shadow-soft transition-all duration-200">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">{label}</p>
          <p className="mt-2 text-2xl md:text-3xl font-extrabold text-ink font-display tracking-tight">{value}</p>
          {sub && <p className="mt-1 text-xs text-stone-500 font-medium">{sub}</p>}
        </div>
        <div className={cn('w-11 h-11 rounded-2xl flex items-center justify-center shrink-0', toneBg[tone])}>
          {icon}
        </div>
      </div>
    </div>
  );
}
