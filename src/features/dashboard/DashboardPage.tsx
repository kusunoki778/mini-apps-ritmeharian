import { Alarm, Calculator, CaretRight, Heartbeat, NotePencil } from '@phosphor-icons/react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { AqiCard } from '@/features/air/AqiCard';
import { useAirQuality } from '@/features/air/useAirQuality';
import { ApkInstallBanner } from '@/features/install/ApkInstallBanner';
import { useLocationStore } from '@/features/location/location-store';
import { ForecastSheet } from '@/features/weather/ForecastSheet';
import { WeatherCard } from '@/features/weather/WeatherCard';
import { useWeather } from '@/features/weather/useWeather';
import { AgendaCard } from './AgendaCard';
import { ClockPanel } from './ClockPanel';
import { CompassCard } from './CompassCard';
import { NotesCard } from './NotesCard';

const QUICK_LINKS = [
  { to: '/catatan', label: 'Catatan', icon: NotePencil },
  { to: '/kesehatan', label: 'Kesehatan', icon: Heartbeat },
  { to: '/alarm', label: 'Alarm', icon: Alarm },
  { to: '/kalkulator', label: 'Kalkulator', icon: Calculator },
];

export default function DashboardPage() {
  const location = useLocationStore((state) => state.location);
  const weather = useWeather(location.lat, location.lon);
  const air = useAirQuality(location.lat, location.lon);
  const [detailOpen, setDetailOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-12 lg:gap-7">
        <div className="min-w-0 space-y-5 lg:col-span-7">
          <ClockPanel />

          <nav aria-label="Akses cepat" className="grid grid-cols-4 gap-2.5">
            {QUICK_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex flex-col items-center justify-center gap-1.5 rounded-card border border-line bg-surface px-2 py-3 text-center shadow-card transition-all duration-150 hover:border-line-strong hover:bg-surface-subtle active:scale-[0.97]"
              >
                <span className="flex size-9 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <item.icon size={18} weight="duotone" aria-hidden="true" />
                </span>
                <span className="text-[12px] font-semibold text-ink">{item.label}</span>
              </Link>
            ))}
          </nav>

          <AgendaCard />
          <NotesCard />
        </div>

        <section className="min-w-0 space-y-5 lg:col-span-5" aria-label="Cuaca dan kualitas udara">
          <WeatherCard
            result={weather.data}
            isPending={weather.isPending}
            isError={weather.isError}
            onRetry={() => void weather.refetch()}
            onOpenDetail={() => setDetailOpen(true)}
          />

          <AqiCard
            result={air.data}
            isPending={air.isPending}
            isError={air.isError}
            onRetry={() => void air.refetch()}
          />

          <CompassCard />

          <Link
            to="/kesehatan"
            className="flex items-center justify-between gap-4 rounded-card border border-line bg-surface px-5 py-4 shadow-card transition-all duration-150 hover:border-line-strong hover:bg-surface-subtle active:scale-[0.99]"
          >
            <span className="flex items-center gap-3.5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                <Heartbeat size={20} weight="duotone" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold">Kesehatan &amp; Olahraga</span>
                <span className="block text-[13px] text-ink-muted">
                  Langkah, air minum, tensi, gula darah &amp; BMI.
                </span>
              </span>
            </span>
            <CaretRight size={18} aria-hidden="true" className="shrink-0 text-ink-muted" />
          </Link>
        </section>
      </div>

      <ApkInstallBanner />

      {weather.data ? (
        <ForecastSheet
          open={detailOpen}
          onClose={() => setDetailOpen(false)}
          daily={weather.data.data.daily}
        />
      ) : null}
    </div>
  );
}
