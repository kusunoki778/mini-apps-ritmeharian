import { Info, WarningCircle } from '@phosphor-icons/react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils/cn';

interface BannerProps {
  children: ReactNode;
  variant?: 'info' | 'warning';
  action?: ReactNode;
}

export function Banner({ children, variant = 'info', action }: BannerProps) {
  const Icon = variant === 'warning' ? WarningCircle : Info;

  return (
    <div
      role="status"
      className={cn(
        'flex flex-col gap-3 rounded-card border px-4 py-3.5 text-sm sm:flex-row sm:items-center',
        variant === 'warning'
          ? 'border-danger/40 bg-danger-soft text-ink'
          : 'border-line bg-surface shadow-card',
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
        <Icon
          size={18}
          weight="fill"
          aria-hidden="true"
          className={cn(
            'mt-0.5 shrink-0 sm:mt-0',
            variant === 'warning' ? 'text-danger' : 'text-accent',
          )}
        />
        <p className="min-w-0 flex-1 leading-relaxed text-ink">{children}</p>
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </div>
  );
}
