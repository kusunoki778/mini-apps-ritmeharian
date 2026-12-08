import { CaretRight, MapPin } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';

import { dayEnd, dayStart, formatTime } from '@/features/calendar/calendar-utils';
import { useEventsBetween } from '@/features/calendar/useEvents';
import { useLocationStore } from '@/features/location/location-store';
import { SOURCE_LABEL } from '@/features/location/types';
import { useWeather } from '@/features/weather/useWeather';
import { formatClock } from '@/features/weather/weather-utils';
import { formatTimeOfDay } from '@/lib/format/time';
import { useNow } from '@/lib/hooks/useNow';
import { getGreeting } from '@/lib/utils/greeting';
import { DayLine } from './DayLine';

export function ClockPanel() {
  const now = useNow();
  const location = useLocationStore((state) => state.location);
  const weather = useWeather(location.lat, location.lon);
  const dayEvents = useEventsBetween(dayStart(now), dayEnd(now));

  const time = formatTimeOfDay(now);
  const date = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  const greeting = getGreeting(now.getHours());

  const today = weather.data?.data.daily;
  const sunrise = today?.sunrise[0] ? formatClock(today.sunrise[0]) : null;
  const sunset = today?.sunset[0] ? formatClock(today.sunset[0]) : null;

  const nextEvent =
    (dayEvents ?? []).find((event) => !event.allDay && event.start >= now.getTime()) ?? null;

  return (
    <section
      aria-label="Jam dan garis hari"
      className="relative overflow-hidden rounded-[22px] border border-line bg-hero p-5 shadow-card md:p-7"
    >
      {/* Subtle decorative pulse glow in corner */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 size-48 rounded-full bg-accent/10 blur-3xl"
      />

      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="relative flex size-2.5" aria-hidden="true">
            <span className="animate-nadi-pulse absolute inset-0 rounded-full bg-accent/60" />
            <span className="relative size-2.5 rounded-full bg-accent" />
          </span>
          <h1 className="text-[13px] font-semibold tracking-tight text-ink-muted">
            {greeting}
          </h1>
        </div>

        <Link
          to="/pengaturan"
          aria-label={`Atur lokasi, saat ini ${location.name}`}
          title={SOURCE_LABEL[location.source]}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1 text-[12px] font-semibold text-ink backdrop-blur-xs transition-colors hover:border-line-strong hover:bg-surface"
        >
          <MapPin size={14} weight="fill" aria-hidden="true" className="text-accent" />
          <span>{location.name}</span>
          <CaretRight size={12} aria-hidden="true" className="text-ink-muted" />
        </Link>
      </div>

      <div className="relative mt-4">
        <p className="tabular text-[clamp(3.75rem,16vw,6.25rem)] font-bold leading-[0.95] tracking-[-0.05em] text-ink">
          {time}
        </p>
        <p className="mt-2.5 text-sm font-medium text-ink-muted">{date}</p>
      </div>

      <div className="relative mt-6 border-t border-line/70 pt-5">
        <DayLine
          now={now}
          sunrise={sunrise}
          sunset={sunset}
          nextEvent={
            nextEvent ? { title: nextEvent.title, time: formatTime(nextEvent.start) } : null
          }
        />
      </div>
    </section>
  );
}
