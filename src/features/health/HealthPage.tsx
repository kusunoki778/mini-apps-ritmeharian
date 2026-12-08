import { Drop, Footprints, Heartbeat, Scales } from '@phosphor-icons/react';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { cn } from '@/lib/utils/cn';
import { ActivitySection } from './ActivitySection';
import { BodySection } from './BodySection';
import {
  effectiveWaterTargetMl,
  formatDecimal,
  formatInteger,
  localDateKey,
} from './health-calc';
import { HealthConnectCard } from './HealthConnectCard';
import { HydrationSection } from './HydrationSection';
import {
  useHealthProfile,
  useHealthVitals,
  useRecentActivities,
  useTodayWaterLogs,
  useWaterReminder,
} from './useHealth';
import { VitalsSection } from './VitalsSection';

type HealthTab = 'aktivitas' | 'air' | 'vital' | 'tubuh';

const TABS: { value: HealthTab; label: string }[] = [
  { value: 'aktivitas', label: 'Olahraga' },
  { value: 'air', label: 'Air Minum' },
  { value: 'vital', label: 'Vital' },
  { value: 'tubuh', label: 'Tubuh & BMI' },
];

function parseTab(raw: string | null): HealthTab {
  if (raw === 'air' || raw === 'vital' || raw === 'tubuh' || raw === 'aktivitas') {
    return raw;
  }
  return 'aktivitas';
}

export default function HealthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = parseTab(searchParams.get('tab'));

  const profile = useHealthProfile();
  const reminder = useWaterReminder();
  const todayWaterLogs = useTodayWaterLogs();
  const activities = useRecentActivities(7);
  const vitals = useHealthVitals(undefined, 60);

  const todayKey = localDateKey();

  const { todaySteps, activeMinutesToday } = useMemo(() => {
    let steps = 0;
    let minutes = 0;
    for (const item of activities) {
      if (item.dateKey !== todayKey) continue;
      steps += item.steps ?? 0;
      minutes += item.durationMin ?? 0;
    }
    return { todaySteps: steps, activeMinutesToday: minutes };
  }, [activities, todayKey]);

  const waterTarget = effectiveWaterTargetMl(profile, activeMinutesToday);
  const todayWaterMl = todayWaterLogs.reduce((sum, item) => sum + item.amountMl, 0);

  const latestHr = vitals.find((item) => item.kind === 'heart_rate');
  const weightLogs = vitals.filter((item) => item.kind === 'weight');
  const latestWeight = weightLogs[0]?.weightKg ?? profile.weightKg;

  const setTab = (next: HealthTab) => {
    setSearchParams(next === 'aktivitas' ? {} : { tab: next }, { replace: true });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Kesehatan"
        title="Kesehatan & Olahraga"
        description="Pantau langkah, lari, air minum, detak jantung, tekanan darah, gula darah, serta berat & BMI."
      />

      <section aria-label="Ringkasan hari ini" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setTab('aktivitas')}
          className="text-left transition-transform active:scale-[0.98]"
        >
          <Card className="h-full p-4 hover:border-line-strong">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-ink-muted">Langkah</span>
              <Footprints size={18} className="text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-xl font-bold tabular">{formatInteger(todaySteps)}</p>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              Target {formatInteger(profile.dailyStepGoal)}
            </p>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => setTab('air')}
          className="text-left transition-transform active:scale-[0.98]"
        >
          <Card className="h-full p-4 hover:border-line-strong">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-ink-muted">Air minum</span>
              <Drop size={18} className="text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-xl font-bold tabular">{formatInteger(todayWaterMl)} ml</p>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              Target {formatInteger(waterTarget.targetMl)} ml
            </p>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => setTab('vital')}
          className="text-left transition-transform active:scale-[0.98]"
        >
          <Card className="h-full p-4 hover:border-line-strong">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-ink-muted">Detak jantung</span>
              <Heartbeat size={18} className="text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-xl font-bold tabular">
              {latestHr?.bpm ? `${latestHr.bpm} bpm` : '—'}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-muted">
              {latestHr ? 'Catatan terakhir' : 'Belum dicatat'}
            </p>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => setTab('tubuh')}
          className="text-left transition-transform active:scale-[0.98]"
        >
          <Card className="h-full p-4 hover:border-line-strong">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-ink-muted">Berat badan</span>
              <Scales size={18} className="text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-xl font-bold tabular">
              {latestWeight ? `${formatDecimal(latestWeight)} kg` : '—'}
            </p>
            <p className="mt-0.5 text-[12px] text-ink-muted">BMI & tumbuh kembang</p>
          </Card>
        </button>
      </section>

      <div
        role="tablist"
        aria-label="Bagian kesehatan"
        className="grid grid-cols-2 gap-1.5 rounded-card border border-line bg-surface-subtle p-1.5 sm:grid-cols-4"
      >
        {TABS.map((item) => {
          const active = item.value === tab;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.value)}
              className={cn(
                'min-h-10 rounded-[10px] px-3 text-sm font-semibold transition-all duration-150',
                active ? 'bg-accent text-paper shadow-sm' : 'text-ink-muted hover:text-ink',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div>
        {tab === 'aktivitas' ? <ActivitySection profile={profile} activities={activities} /> : null}
        {tab === 'air' ? (
          <HydrationSection
            profile={profile}
            todayLogs={todayWaterLogs}
            activeMinutesToday={activeMinutesToday}
            reminder={reminder}
          />
        ) : null}
        {tab === 'vital' ? <VitalsSection vitals={vitals} /> : null}
        {tab === 'tubuh' ? <BodySection profile={profile} weightLogs={weightLogs} /> : null}
      </div>

      <HealthConnectCard />
    </div>
  );
}
