import { SunHorizon } from '@phosphor-icons/react';

import { clockFraction, dayFraction } from './day-line';

interface DayLineProps {
  now: Date;
  sunrise?: string | null;
  sunset?: string | null;
  nextEvent?: { title: string; time: string } | null;
}

function percent(fraction: number): string {
  return `${(fraction * 100).toFixed(2)}%`;
}

export function DayLine({ now, sunrise, sunset, nextEvent }: DayLineProps) {
  const fraction = dayFraction(now);
  const visibleFraction = Math.min(0.99, Math.max(0.01, fraction));
  const sunriseFraction = sunrise ? clockFraction(sunrise) : null;
  const sunsetFraction = sunset ? clockFraction(sunset) : null;

  const summary = [
    `${Math.round(fraction * 100)} persen hari berjalan.`,
    sunrise && sunset ? `Matahari terbit ${sunrise}, terbenam ${sunset}.` : '',
    nextEvent
      ? `Agenda berikutnya ${nextEvent.title} pukul ${nextEvent.time}.`
      : 'Tidak ada agenda lagi hari ini.',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <section aria-label="Garis hari">
      <div role="img" aria-label={summary} className="px-1">
        <div aria-hidden="true" className="relative h-2 rounded-full bg-line/80">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-accent/45"
            style={{ width: percent(fraction) }}
          />

          {sunriseFraction !== null ? (
            <span
              className="absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-muted/60"
              style={{ left: percent(sunriseFraction) }}
            />
          ) : null}

          {sunsetFraction !== null ? (
            <span
              className="absolute top-1/2 h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-muted/60"
              style={{ left: percent(sunsetFraction) }}
            />
          ) : null}

          <span
            className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent shadow-sm"
            style={{ left: percent(visibleFraction) }}
          />
        </div>
      </div>

      <div
        aria-hidden="true"
        className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[12px] text-ink-muted"
      >
        {sunrise ? (
          <span className="inline-flex items-center gap-1 tabular">
            <SunHorizon size={14} className="text-accent/80" />
            Terbit {sunrise}
          </span>
        ) : (
          <span />
        )}
        <span className="rounded-full bg-surface/80 px-2.5 py-0.5 font-medium text-ink">
          {nextEvent
            ? `Berikutnya ${nextEvent.time} · ${nextEvent.title}`
            : 'Tidak ada agenda lagi'}
        </span>
        {sunset ? <span className="tabular">Terbenam {sunset}</span> : <span />}
      </div>
    </section>
  );
}
