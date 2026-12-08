import { Footprints, PersonSimpleRun, Trash } from '@phosphor-icons/react';
import { useMemo, useState, type FormEvent } from 'react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { toast } from '@/components/ui/toast-store';
import type { ActivityKind, HealthActivity } from '@/lib/db/db';
import { cn } from '@/lib/utils/cn';
import {
  formatDecimal,
  formatInteger,
  localDateKey,
  recentDateKeys,
  type HealthProfile,
} from './health-calc';
import { addHealthActivity, deleteHealthActivity, writeHealthProfile } from './health-repo';
import { LiveRunTrackerCard } from './LiveRunTrackerCard';

const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  steps: 'Langkah',
  walk: 'Jalan',
  run: 'Lari',
  workout: 'Olahraga',
};

const SHORT_DAY = new Intl.DateTimeFormat('id-ID', { weekday: 'short' });
const TIME_FMT = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function parsePositive(value: string): number | undefined {
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return undefined;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

interface ActivitySectionProps {
  profile: HealthProfile;
  activities: HealthActivity[];
}

export function ActivitySection({ profile, activities }: ActivitySectionProps) {
  const [kind, setKind] = useState<ActivityKind>('run');
  const [stepsText, setStepsText] = useState('');
  const [distanceText, setDistanceText] = useState('');
  const [durationText, setDurationText] = useState('');
  const [caloriesText, setCaloriesText] = useState('');
  const [avgHrText, setAvgHrText] = useState('');
  const [note, setNote] = useState('');
  const [goalDraft, setGoalDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const goalText = goalDraft ?? String(profile.dailyStepGoal);

  const todayKey = localDateKey();

  const todaySummary = useMemo(() => {
    let steps = 0;
    let distanceKm = 0;
    let durationMin = 0;
    for (const item of activities) {
      if (item.dateKey !== todayKey) continue;
      steps += item.steps ?? 0;
      distanceKm += item.distanceKm ?? 0;
      durationMin += item.durationMin ?? 0;
    }
    return { steps, distanceKm, durationMin };
  }, [activities, todayKey]);

  const chartData = useMemo(() => {
    const keys = recentDateKeys(7);
    const byDay = new Map<string, number>();
    for (const item of activities) {
      byDay.set(item.dateKey, (byDay.get(item.dateKey) ?? 0) + (item.steps ?? 0));
    }
    return keys.map((key) => {
      const [y, m, d] = key.split('-').map(Number);
      const label = SHORT_DAY.format(new Date(y, (m ?? 1) - 1, d ?? 1));
      return { day: label, steps: byDay.get(key) ?? 0 };
    });
  }, [activities]);

  const progressPct = Math.min(
    100,
    Math.round((todaySummary.steps / Math.max(1, profile.dailyStepGoal)) * 100),
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const steps = parsePositive(stepsText);
    const distanceKm = parsePositive(distanceText);
    const durationMin = parsePositive(durationText);
    const caloriesKcal = parsePositive(caloriesText);
    const avgHeartRate = parsePositive(avgHrText);

    if (!steps && !distanceKm && !durationMin) {
      setError('Isi minimal jumlah langkah, jarak, atau durasi aktivitas.');
      return;
    }

    setError(null);
    await addHealthActivity({
      kind,
      steps,
      distanceKm,
      durationMin,
      caloriesKcal,
      avgHeartRate,
      note,
    });
    setStepsText('');
    setDistanceText('');
    setDurationText('');
    setCaloriesText('');
    setAvgHrText('');
    setNote('');
    toast(`${ACTIVITY_LABELS[kind]} berhasil dicatat.`);
  };

  const handleSaveGoal = async () => {
    const parsed = parsePositive(goalText);
    if (!parsed || parsed < 500 || parsed > 100000) {
      toast('Target langkah harus antara 500 sampai 100.000.');
      return;
    }
    await writeHealthProfile({ dailyStepGoal: Math.round(parsed) });
    setGoalDraft(null);
    toast('Target langkah harian disimpan.');
  };

  return (
    <div className="space-y-6">
      <LiveRunTrackerCard />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0 space-y-5 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] font-medium text-ink-muted">Langkah hari ini</p>
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="tabular text-3xl font-bold tracking-tight">
                  {formatInteger(todaySummary.steps)}
                </span>
                <span className="text-sm text-ink-muted">
                  / {formatInteger(profile.dailyStepGoal)} langkah
                </span>
              </p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Footprints size={20} weight="duotone" aria-hidden="true" />
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Progres langkah harian"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle"
          >
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-card border border-line bg-paper p-3 text-center">
            <div>
              <p className="text-[12px] text-ink-muted">Progres</p>
              <p className="mt-0.5 text-sm font-semibold tabular">{progressPct}%</p>
            </div>
            <div>
              <p className="text-[12px] text-ink-muted">Jarak</p>
              <p className="mt-0.5 text-sm font-semibold tabular">
                {formatDecimal(todaySummary.distanceKm, 2)} km
              </p>
            </div>
            <div>
              <p className="text-[12px] text-ink-muted">Durasi</p>
              <p className="mt-0.5 text-sm font-semibold tabular">{todaySummary.durationMin} mnt</p>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2 border-t border-line pt-4">
            <div className="min-w-36 flex-1">
              <Input
                label="Target langkah harian"
                inputMode="numeric"
                value={goalText}
                onChange={(event) => setGoalDraft(event.target.value)}
              />
            </div>
            <Button variant="secondary" onClick={() => void handleSaveGoal()}>
              Simpan target
            </Button>
          </div>
        </Card>

        <Card className="min-w-0 p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Catat aktivitas & olahraga</h2>
              <p className="text-[13px] text-ink-muted">Jalan, lari, langkah, atau latihan harian.</p>
            </div>
            <PersonSimpleRun size={20} className="text-accent" aria-hidden="true" />
          </div>

          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
            <div
              role="group"
              aria-label="Jenis aktivitas"
              className="grid grid-cols-2 gap-1.5 rounded-control border border-line bg-surface-subtle p-1 sm:grid-cols-4"
            >
              {(
                [
                  { value: 'run', label: 'Lari' },
                  { value: 'walk', label: 'Jalan' },
                  { value: 'steps', label: 'Langkah' },
                  { value: 'workout', label: 'Olahraga' },
                ] as const
              ).map((option) => {
                const active = option.value === kind;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setKind(option.value)}
                    className={cn(
                      'min-h-10 rounded-[9px] px-2 text-sm font-semibold transition-all duration-150',
                      active ? 'bg-accent text-paper shadow-sm' : 'text-ink-muted hover:text-ink',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Langkah"
                inputMode="numeric"
                placeholder="5000"
                value={stepsText}
                onChange={(event) => setStepsText(event.target.value)}
              />
              <Input
                label="Jarak (km)"
                inputMode="decimal"
                placeholder="3,5"
                value={distanceText}
                onChange={(event) => setDistanceText(event.target.value)}
              />
              <Input
                label="Durasi (menit)"
                inputMode="numeric"
                placeholder="30"
                value={durationText}
                onChange={(event) => setDurationText(event.target.value)}
              />
              <Input
                label="Detak rata-rata (bpm)"
                inputMode="numeric"
                placeholder="132"
                value={avgHrText}
                onChange={(event) => setAvgHrText(event.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Kalori (kkal)"
                inputMode="numeric"
                placeholder="220"
                value={caloriesText}
                onChange={(event) => setCaloriesText(event.target.value)}
              />
              <Input
                label="Catatan (opsional)"
                placeholder="Lari pagi taman"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>

            {error ? <p className="text-[13px] text-danger">{error}</p> : null}

            <Button type="submit" className="w-full">
              Simpan aktivitas
            </Button>
          </form>
        </Card>
      </div>

      <Card className="min-w-0 overflow-hidden p-5">
        <h2 className="text-base font-semibold">Langkah 7 hari terakhir</h2>
        <p className="mt-0.5 text-[13px] text-ink-muted">Total langkah tercatat per hari.</p>
        <div className="mt-4 h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip
                formatter={(value) => [`${formatInteger(Number(value ?? 0))} langkah`, 'Langkah']}
              />
              <Bar dataKey="steps" fill="var(--color-accent)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold">Riwayat aktivitas terakhir</h2>
        {activities.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">
            Belum ada aktivitas dicatat dalam 7 hari terakhir.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {activities.slice(0, 12).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {ACTIVITY_LABELS[item.kind]}
                    {item.note ? (
                      <span className="font-normal text-ink-muted"> · {item.note}</span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[13px] text-ink-muted">
                    {[
                      item.steps ? `${formatInteger(item.steps)} langkah` : null,
                      item.distanceKm ? `${formatDecimal(item.distanceKm, 2)} km` : null,
                      item.durationMin ? `${item.durationMin} menit` : null,
                      item.avgHeartRate ? `${item.avgHeartRate} bpm` : null,
                      item.caloriesKcal ? `${item.caloriesKcal} kkal` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p className="mt-0.5 text-[12px] text-ink-muted">
                    {TIME_FMT.format(new Date(item.startedAt))}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Hapus aktivitas"
                  onClick={() => void deleteHealthActivity(item.id)}
                >
                  <Trash size={16} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
