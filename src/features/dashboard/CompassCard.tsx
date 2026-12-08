import { Compass } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

function direction(degrees: number) {
  return [
    'Utara',
    'Timur Laut',
    'Timur',
    'Tenggara',
    'Selatan',
    'Barat Daya',
    'Barat',
    'Barat Laut',
  ][Math.round(degrees / 45) % 8];
}

export function CompassCard() {
  const [heading, setHeading] = useState<number | null>(null);
  const [permissionNeeded, setPermissionNeeded] = useState(false);

  useEffect(() => {
    const onOrientation = (event: DeviceOrientationEvent) => {
      const value = event.alpha;
      if (typeof value === 'number') setHeading((360 - value) % 360);
    };
    window.addEventListener('deviceorientation', onOrientation, true);
    return () => window.removeEventListener('deviceorientation', onOrientation, true);
  }, []);

  const enable = async () => {
    const request = (
      DeviceOrientationEvent as typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<string>;
      }
    ).requestPermission;
    if (request && (await request()) !== 'granted') {
      setPermissionNeeded(true);
      return;
    }
    setPermissionNeeded(false);
  };

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Compass size={18} weight="duotone" aria-hidden="true" className="text-accent" />
          <span>Kompas</span>
        </div>
        <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
          Offline
        </span>
      </div>

      <div className="mt-4 flex items-center gap-5">
        <div
          aria-hidden="true"
          className="relative flex size-22 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-subtle"
        >
          <span className="absolute top-1 text-[10px] font-bold text-accent">U</span>
          <span className="absolute right-1.5 text-[10px] font-semibold text-ink-muted">T</span>
          <span className="absolute bottom-1 text-[10px] font-semibold text-ink-muted">S</span>
          <span className="absolute left-1.5 text-[10px] font-semibold text-ink-muted">B</span>
          <div
            className="flex size-12 items-center justify-center transition-transform duration-150"
            style={{ transform: `rotate(${heading ?? 0}deg)` }}
          >
            <svg viewBox="0 0 24 44" className="h-11 w-6">
              <polygon points="12,2 17,22 7,22" fill="var(--accent)" />
              <polygon points="12,42 17,22 7,22" fill="var(--ink-muted)" opacity="0.45" />
              <circle cx="12" cy="22" r="2.5" fill="var(--surface)" />
            </svg>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-3xl font-bold tracking-tight tabular-nums">
            {heading === null ? '--°' : `${Math.round(heading)}°`}
          </p>
          <p className="mt-0.5 text-sm font-medium text-ink-muted">
            {heading === null ? 'Sensor belum aktif' : direction(heading)}
          </p>
          {heading === null ? (
            <Button variant="secondary" size="sm" onClick={() => void enable()} className="mt-3">
              Aktifkan kompas
            </Button>
          ) : null}
        </div>
      </div>

      {permissionNeeded ? (
        <p className="mt-3 text-[13px] text-danger">
          Izin sensor ditolak. Buka izin sensor di pengaturan browser.
        </p>
      ) : null}
    </Card>
  );
}
