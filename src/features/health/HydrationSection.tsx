import { Bell, Drop, Info, Trash } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Toggle } from '@/components/ui/Toggle';
import { toast } from '@/components/ui/toast-store';
import {
  notificationPermission,
  requestNotificationPermission,
} from '@/features/alarms/notifications';
import type { WaterLog } from '@/lib/db/db';
import {
  buildWaterReminderSlots,
  effectiveWaterTargetMl,
  formatInteger,
  type HealthProfile,
  type WaterReminderConfig,
} from './health-calc';
import {
  addWaterLog,
  deleteWaterLog,
  writeHealthProfile,
  writeWaterReminder,
} from './health-repo';

const QUICK_AMOUNTS = [150, 250, 350, 500];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const TIME_FMT = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });

interface HydrationSectionProps {
  profile: HealthProfile;
  todayLogs: WaterLog[];
  activeMinutesToday: number;
  reminder: WaterReminderConfig;
}

export function HydrationSection({
  profile,
  todayLogs,
  activeMinutesToday,
  reminder,
}: HydrationSectionProps) {
  const [customMlText, setCustomMlText] = useState('');
  const [targetOverrideDraft, setTargetOverrideDraft] = useState<string | null>(null);
  const targetOverrideText =
    targetOverrideDraft ??
    (profile.customWaterTargetMl ? String(profile.customWaterTargetMl) : '');

  const recommendation = effectiveWaterTargetMl(profile, activeMinutesToday);
  const totalTodayMl = todayLogs.reduce((sum, item) => sum + item.amountMl, 0);
  const remainingMl = Math.max(0, recommendation.targetMl - totalTodayMl);
  const progressPct = Math.min(
    100,
    Math.round((totalTodayMl / Math.max(1, recommendation.targetMl)) * 100),
  );
  const slots = buildWaterReminderSlots(reminder);

  const handleQuickAdd = async (amountMl: number) => {
    await addWaterLog(amountMl);
    toast(`+${amountMl} ml air minum dicatat.`);
  };

  const handleCustomSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(customMlText.trim());
    if (!Number.isFinite(parsed) || parsed < 50 || parsed > 3000) {
      toast('Masukkan jumlah antara 50 sampai 3.000 ml.');
      return;
    }
    await addWaterLog(parsed);
    setCustomMlText('');
    toast(`+${Math.round(parsed)} ml air minum dicatat.`);
  };

  const handleSaveCustomTarget = async () => {
    const trimmed = targetOverrideText.trim();
    if (trimmed === '') {
      await writeHealthProfile({ customWaterTargetMl: null });
      setTargetOverrideDraft(null);
      toast('Target air kembali ke perhitungan otomatis.');
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 500 || parsed > 6000) {
      toast('Target harian harus antara 500 sampai 6.000 ml.');
      return;
    }
    await writeHealthProfile({ customWaterTargetMl: Math.round(parsed) });
    setTargetOverrideDraft(null);
    toast('Target air minum khusus disimpan.');
  };

  const handleToggleReminder = async (enabled: boolean) => {
    if (enabled && notificationPermission() === 'default') {
      await requestNotificationPermission();
    }
    await writeWaterReminder({ enabled });
    toast(enabled ? 'Pengingat minum air diaktifkan.' : 'Pengingat minum air dimatikan.');
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-5 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] font-medium text-ink-muted">Asupan air hari ini</p>
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="tabular text-3xl font-bold tracking-tight">
                  {formatInteger(totalTodayMl)}
                </span>
                <span className="text-sm text-ink-muted">
                  / {formatInteger(recommendation.targetMl)} ml
                </span>
              </p>
              <p className="mt-1 text-[13px] text-ink-muted">
                {remainingMl === 0
                  ? 'Target minum hari ini sudah tercapai!'
                  : `Sisa ${formatInteger(remainingMl)} ml (~${Math.ceil(remainingMl / 250)} gelas lagi).`}
              </p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Drop size={20} weight="duotone" aria-hidden="true" />
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Progres minum air harian"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-3 w-full overflow-hidden rounded-full bg-surface-subtle"
          >
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div>
            <p className="mb-2 text-[13px] font-medium text-ink-muted">Tambah cepat</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {QUICK_AMOUNTS.map((ml) => (
                <Button
                  key={ml}
                  variant="secondary"
                  onClick={() => void handleQuickAdd(ml)}
                  className="tabular"
                >
                  +{ml} ml
                </Button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(event) => void handleCustomSubmit(event)}
            className="flex items-end gap-2 border-t border-line pt-4"
          >
            <div className="flex-1">
              <Input
                label="Jumlah lain (ml)"
                inputMode="numeric"
                placeholder="300"
                value={customMlText}
                onChange={(event) => setCustomMlText(event.target.value)}
              />
            </div>
            <Button type="submit">Catat</Button>
          </form>
        </Card>

        <Card className="space-y-5 p-5">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Info size={20} weight="duotone" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Berapa air minum yang bagus?</h2>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                Panduan umum kebutuhan cairan harian sekitar{' '}
                <strong className="text-ink">30–35 ml per kg berat badan</strong> (~8 gelas untuk
                dewasa rata-rata), ditambah ±350 ml tiap 30 menit olahraga.
              </p>
            </div>
          </div>

          <div className="rounded-card border border-line bg-paper px-4 py-3 text-[13px]">
            <p className="font-semibold text-ink">
              Target disarankan: {formatInteger(recommendation.targetMl)} ml (≈{' '}
              {recommendation.glasses} gelas @ 250 ml)
            </p>
            <p className="mt-1 text-ink-muted">
              {recommendation.basedOnWeightKg
                ? `Dihitung dari berat badan ${recommendation.basedOnWeightKg} kg (${formatInteger(recommendation.baseMl)} ml)`
                : 'Memakai standar umum 2.000 ml. Catat berat badan di tab Tubuh & BMI agar otomatis menyesuaikan'}
              {recommendation.activityBonusMl > 0
                ? ` + bonus aktivitas ${formatInteger(recommendation.activityBonusMl)} ml.`
                : '.'}
            </p>
          </div>

          <div className="flex items-end gap-2 border-t border-line pt-4">
            <div className="flex-1">
              <Input
                label="Target khusus (ml, opsional)"
                inputMode="numeric"
                placeholder={`Otomatis (${recommendation.baseMl})`}
                value={targetOverrideText}
                onChange={(event) => setTargetOverrideDraft(event.target.value)}
                hint="Kosongkan untuk kembali ke target otomatis dari berat badan."
              />
            </div>
            <Button variant="secondary" onClick={() => void handleSaveCustomTarget()}>
              Simpan
            </Button>
          </div>
        </Card>
      </div>

      <Card className="space-y-5 p-5">
        <div className="flex items-center gap-2.5">
          <Bell size={20} className="text-accent" aria-hidden="true" />
          <h2 className="text-base font-semibold">Pengingat minum air (Water Reminder)</h2>
        </div>

        <Toggle
          checked={reminder.enabled}
          onChange={(checked) => void handleToggleReminder(checked)}
          label="Aktifkan pengingat berkala"
          description="Mengingatkan minum air secara rutin di jam aktif harianmu."
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            label="Interval pengingat"
            value={String(reminder.intervalMinutes)}
            onChange={(event) =>
              void writeWaterReminder({
                intervalMinutes: Number(event.target.value) as 60 | 90 | 120 | 180,
              })
            }
          >
            <option value="60">Setiap 1 jam</option>
            <option value="90">Setiap 1,5 jam</option>
            <option value="120">Setiap 2 jam</option>
            <option value="180">Setiap 3 jam</option>
          </Select>

          <Select
            label="Mulai pukul"
            value={String(reminder.startHour)}
            onChange={(event) => void writeWaterReminder({ startHour: Number(event.target.value) })}
          >
            {HOURS.map((hour) => (
              <option key={hour} value={hour}>
                {String(hour).padStart(2, '0')}:00
              </option>
            ))}
          </Select>

          <Select
            label="Berakhir pukul"
            value={String(reminder.endHour)}
            onChange={(event) => void writeWaterReminder({ endHour: Number(event.target.value) })}
          >
            {HOURS.map((hour) => (
              <option key={hour} value={hour}>
                {String(hour).padStart(2, '0')}:00
              </option>
            ))}
          </Select>
        </div>

        {reminder.enabled && slots.length > 0 ? (
          <div className="rounded-card border border-line bg-paper px-4 py-3">
            <p className="text-[13px] font-medium text-ink-muted">
              Jadwal pengingat ({slots.length} kali sehari)
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {slots.map((slot) => (
                <span
                  key={slot.label}
                  className="rounded-full border border-line bg-surface px-2.5 py-1 text-[12px] font-medium tabular"
                >
                  {slot.label}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold">Catatan minum hari ini</h2>
        {todayLogs.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">
            Belum ada catatan minum hari ini. Tekan tombol tambah cepat di atas untuk mulai.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {todayLogs.map((log) => (
              <li key={log.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="text-sm font-semibold tabular">{formatInteger(log.amountMl)} ml</p>
                  <p className="text-[12px] text-ink-muted">
                    Pukul {TIME_FMT.format(new Date(log.createdAt))}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Hapus catatan minum"
                  onClick={() => void deleteWaterLog(log.id)}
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
