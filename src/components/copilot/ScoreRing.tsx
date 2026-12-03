import { motion } from 'framer-motion';

export function scoreColor(score: number): string {
  if (score >= 85) return '#10b981';
  if (score >= 70) return '#6366f1';
  if (score >= 55) return '#f59e0b';
  return '#ef4444';
}

export function ScoreRing({ score, size = 84, label }: { score: number; size?: number; label?: string }) {
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = scoreColor(score);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="currentColor" strokeWidth={stroke} fill="none" className="text-zinc-200 dark:text-zinc-800" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - score / 100) }}
          transition={{ type: 'spring', stiffness: 80, damping: 18 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" role="img" aria-label={`${label ?? 'Score'} ${score} out of 100`}>
        <span className="text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-100">{score}</span>
        {label && <span className="text-[9px] font-medium uppercase tracking-wider text-zinc-500">{label}</span>}
      </div>
    </div>
  );
}

export function Bar({ value, color }: { value: number; color?: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
      <motion.div className="h-full rounded-full" style={{ background: color ?? scoreColor(value) }} initial={false} animate={{ width: `${value}%` }} transition={{ type: 'spring', stiffness: 90, damping: 20 }} />
    </div>
  );
}
