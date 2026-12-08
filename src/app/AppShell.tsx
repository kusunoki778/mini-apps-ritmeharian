import { lazy, Suspense } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Alarm,
  Calculator,
  GearSix,
  Heartbeat,
  House,
  NotePencil,
  type Icon,
} from '@phosphor-icons/react';

import { Banner } from '@/components/ui/Banner';
import { Toaster } from '@/components/ui/Toaster';
import { useOnline } from '@/lib/hooks/useOnline';
import { cn } from '@/lib/utils/cn';
import { PwaUpdater } from './PwaUpdater';

// Mesin alarm dimuat malas supaya Dexie dan Web Audio tidak masuk bundel awal.
const AlarmEngine = lazy(() =>
  import('@/features/alarms/AlarmEngine').then((module) => ({ default: module.AlarmEngine })),
);

// Penjadwal native hanya dibutuhkan di dalam pembungkus Capacitor, jadi dimuat malas.
const NativeAlarmSync = lazy(() =>
  import('@/features/alarms/NativeAlarmSync').then((module) => ({
    default: module.NativeAlarmSync,
  })),
);

// Layar Matikan cadangan untuk alarm native, dipakai bila layar penuh diblokir.
const NativeAlarmOverlay = lazy(() =>
  import('@/features/alarms/NativeAlarmOverlay').then((module) => ({
    default: module.NativeAlarmOverlay,
  })),
);

// Pengingat agenda memakai Dexie dan Web Audio, jadi juga dimuat malas.
const CalendarReminderEngine = lazy(() =>
  import('@/features/calendar/CalendarReminderEngine').then((module) => ({
    default: module.CalendarReminderEngine,
  })),
);

// Pengingat minum air berkala (Web & Android LocalNotifications).
const WaterReminderEngine = lazy(() =>
  import('@/features/health/WaterReminderEngine').then((module) => ({
    default: module.WaterReminderEngine,
  })),
);

interface NavItem {
  to: string;
  label: string;
  icon: Icon;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Beranda', icon: House, end: true },
  { to: '/catatan', label: 'Catatan', icon: NotePencil },
  { to: '/kesehatan', label: 'Kesehatan', icon: Heartbeat },
  { to: '/kalkulator', label: 'Kalkulator', icon: Calculator },
  { to: '/alarm', label: 'Alarm', icon: Alarm },
];

export function AppShell() {
  const online = useOnline();

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-elevated"
      >
        Lewati ke konten
      </a>

      <aside className="hidden border-r border-line bg-surface md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col">
        <div className="px-6 py-7">
          <Link to="/" className="group inline-flex items-center gap-3">
            <img
              src="/icons/icon.svg"
              alt=""
              aria-hidden="true"
              className="size-9 rounded-[11px] shadow-sm transition-transform duration-200 group-hover:scale-105"
            />
            <div>
              <span className="block text-xl font-bold leading-none tracking-tight">
                Nadi<span className="text-accent">.</span>
              </span>
              <span className="mt-1 block text-[12px] text-ink-muted">Ritme harianmu</span>
            </div>
          </Link>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 px-3">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-control px-3.5 text-sm font-medium transition-all duration-150',
                      isActive
                        ? 'bg-accent-soft text-accent font-semibold'
                        : 'text-ink-muted hover:bg-surface-subtle hover:text-ink',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        size={20}
                        weight={isActive ? 'fill' : 'regular'}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-line px-6 py-4 text-[12px] text-ink-muted">
          Nadi · Tersimpan di perangkat
        </div>
      </aside>

      <div className="md:pl-64">
        <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
          <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between px-4 md:justify-end md:px-8">
            <Link to="/" className="inline-flex items-center gap-2.5 md:hidden">
              <img
                src="/icons/icon.svg"
                alt=""
                aria-hidden="true"
                className="size-7 rounded-[8px] shadow-sm"
              />
              <span className="text-lg font-bold leading-none tracking-tight">
                Nadi<span className="text-accent">.</span>
              </span>
            </Link>

            <NavLink
              to="/pengaturan"
              aria-label="Pengaturan"
              title="Pengaturan"
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-10 items-center gap-2 rounded-control px-3 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-ink-muted hover:bg-surface-subtle hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <GearSix
                    size={20}
                    weight={isActive ? 'fill' : 'regular'}
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">Pengaturan</span>
                </>
              )}
            </NavLink>
          </div>
        </header>

        <main
          id="konten"
          className="mx-auto w-full max-w-5xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-5 md:px-8 md:pb-12 md:pt-7"
        >
          {!online ? (
            <div className="mb-5">
              <Banner variant="warning">
                Kamu sedang offline. Sebagian data mungkin tertinggal versi lama.
              </Banner>
            </div>
          ) : null}
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line/90 bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5 px-1.5 py-1.5">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-14 flex-col items-center justify-center gap-1 rounded-control text-[11px] font-medium transition-colors',
                    isActive ? 'text-accent font-semibold' : 'text-ink-muted hover:text-ink',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        'flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-150',
                        isActive ? 'bg-accent-soft' : 'bg-transparent',
                      )}
                    >
                      <item.icon
                        size={20}
                        weight={isActive ? 'fill' : 'regular'}
                        aria-hidden="true"
                      />
                    </span>
                    <span className="leading-none">{item.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <PwaUpdater />
      <Suspense fallback={null}>
        <AlarmEngine />
        <CalendarReminderEngine />
        <WaterReminderEngine />
        <NativeAlarmSync />
        <NativeAlarmOverlay />
      </Suspense>
      <Toaster />
    </div>
  );
}
