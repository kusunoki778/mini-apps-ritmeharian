import { Drop, Sun, Wind } from '@phosphor-icons/react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatTemperature } from '@/lib/format/units';
import { DayStrip } from './DayStrip';
import type { WeatherResult } from './weather-service';
import { comfortIndex, formatUpdatedAt, uvLevel } from './weather-utils';
import { WeatherGlyph } from './WeatherGlyph';
import { describeWeather } from './wmo';

interface WeatherCardProps {
  result: WeatherResult | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  onOpenDetail: () => void;
}

export function WeatherCard({
  result,
  isPending,
  isError,
  onRetry,
  onOpenDetail,
}: WeatherCardProps) {
  if (!result && isPending) {
    return (
      <Card className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="w-full space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-28" />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="size-14 rounded-full" />
        </div>
        <div className="mt-5 flex gap-2" aria-hidden="true">
          <Skeleton className="h-24 w-16" />
          <Skeleton className="h-24 w-16" />
          <Skeleton className="h-24 w-16" />
          <Skeleton className="h-24 w-16" />
        </div>
      </Card>
    );
  }

  if (!result) {
    return (
      <ErrorState
        description={
          isError
            ? 'Data cuaca belum bisa dimuat dan belum ada salinan tersimpan.'
            : 'Data cuaca belum tersedia.'
        }
        onRetry={onRetry}
      />
    );
  }

  const { data, fetchedAt, stale } = result;
  const { current, hourly, daily } = data;
  const description = describeWeather(current.weather_code);
  const uv = current.uv_index ?? 0;
  const comfort = comfortIndex({
    apparentTemperature: current.apparent_temperature,
    humidity: current.relative_humidity_2m,
    windSpeed: current.wind_speed_10m,
    uvIndex: uv,
    precipitation: current.precipitation,
  });

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-accent">
            {description.label}
          </p>
          <p className="tabular mt-1 text-4xl font-bold tracking-tight">
            {formatTemperature(current.temperature_2m)}
          </p>
          <p className="mt-1.5 text-[13px] text-ink-muted">
            Terasa {formatTemperature(current.apparent_temperature)} · Tinggi{' '}
            {formatTemperature(daily.temperature_2m_max[0])} · Rendah{' '}
            {formatTemperature(daily.temperature_2m_min[0])}
          </p>
        </div>
        <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-accent-soft/70 text-accent">
          <WeatherGlyph code={current.weather_code} isDay={current.is_day === 1} size={42} />
        </div>
      </div>

      <div className="mt-5">
        <DayStrip hourly={hourly} sunrise={daily.sunrise} sunset={daily.sunset} />
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <div className="rounded-control bg-surface-subtle p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
            <Drop size={14} weight="duotone" aria-hidden="true" className="text-accent" />
            Kelembapan
          </div>
          <p className="tabular mt-1 text-sm font-semibold">{current.relative_humidity_2m}%</p>
        </div>
        <div className="rounded-control bg-surface-subtle p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
            <Wind size={14} weight="duotone" aria-hidden="true" className="text-accent" />
            Angin
          </div>
          <p className="tabular mt-1 text-sm font-semibold">
            {Math.round(current.wind_speed_10m)} km/j
          </p>
        </div>
        <div className="rounded-control bg-surface-subtle p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
            <Sun size={14} weight="duotone" aria-hidden="true" className="text-accent" />
            Sinar UV
          </div>
          <p className="tabular mt-1 truncate text-sm font-semibold">
            {uv} · {uvLevel(uv)}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-control border border-line/80 bg-paper/60 p-3.5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] font-semibold">Indeks kenyamanan</p>
          <p className="tabular text-[13px] font-bold text-accent">
            {comfort.label} · {comfort.score}
          </p>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${comfort.score}%` }}
          />
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-ink-muted">{comfort.advice}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-ink-muted">
          {stale ? `Data tersimpan · ${formatUpdatedAt(fetchedAt)}` : formatUpdatedAt(fetchedAt)}
        </p>
        <Button variant="secondary" size="sm" onClick={onOpenDetail}>
          Detail 7 hari
        </Button>
      </div>
    </Card>
  );
}
