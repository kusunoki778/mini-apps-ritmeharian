import { Scales, Trash } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { toast } from '@/components/ui/toast-store';
import { GrowthCalculatorSection } from '@/features/growth/GrowthPage';
import type { HealthVital } from '@/lib/db/db';
import { formatDecimal, type HealthProfile } from './health-calc';
import { addWeightLog, deleteHealthVital } from './health-repo';

const DATE_FMT = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const SHORT_DATE = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });

interface BodySectionProps {
  profile: HealthProfile;
  weightLogs: HealthVital[];
}

export function BodySection({ profile, weightLogs }: BodySectionProps) {
  const [weightDraft, setWeightDraft] = useState<string | null>(null);
  const [heightDraft, setHeightDraft] = useState<string | null>(null);
  const weightText = weightDraft ?? (profile.weightKg ? String(profile.weightKg) : '');
  const heightText = heightDraft ?? (profile.heightCm ? String(profile.heightCm) : '');

  const handleSaveWeight = async (event: FormEvent) => {
    event.preventDefault();
    const weightKg = Number(weightText.trim().replace(',', '.'));
    const heightCm = heightText.trim() ? Number(heightText.trim().replace(',', '.')) : undefined;
    if (!Number.isFinite(weightKg) || weightKg < 2 || weightKg > 350) {
      toast('Masukkan berat badan yang valid (2–350 kg).');
      return;
    }
    await addWeightLog({
      weightKg,
      heightCm:
        heightCm !== undefined && Number.isFinite(heightCm) && heightCm >= 30 && heightCm <= 250
          ? heightCm
          : undefined,
    });
    setWeightDraft(null);
    setHeightDraft(null);
    toast('Berat badan dicatat & target air minum diperbarui.');
  };

  const chartData = [...weightLogs]
    .slice(0, 12)
    .reverse()
    .map((item) => ({
      date: SHORT_DATE.format(new Date(item.measuredAt)),
      berat: item.weightKg ?? 0,
    }));

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Catat berat badan</h2>
              <p className="text-[13px] text-ink-muted">
                Otomatis menyesuaikan rekomendasi target air minum harianmu.
              </p>
            </div>
            <Scales size={20} className="text-accent" aria-hidden="true" />
          </div>

          <form onSubmit={(event) => void handleSaveWeight(event)} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Berat badan (kg)"
                inputMode="decimal"
                placeholder="62,5"
                value={weightText}
                onChange={(event) => setWeightDraft(event.target.value)}
              />
              <Input
                label="Tinggi badan (cm, opsional)"
                inputMode="decimal"
                placeholder="170"
                value={heightText}
                onChange={(event) => setHeightDraft(event.target.value)}
              />
            </div>
            <Button type="submit" className="w-full">
              Simpan berat badan
            </Button>
          </form>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold">Riwayat & tren berat badan</h2>
          {chartData.length >= 2 ? (
            <div className="mt-3 h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    width={36}
                    domain={['auto', 'auto']}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip formatter={(value) => [`${formatDecimal(Number(value ?? 0))} kg`, 'Berat']} />
                  <Line
                    type="monotone"
                    dataKey="berat"
                    stroke="var(--color-accent)"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : null}

          {weightLogs.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">Belum ada catatan berat badan tersimpan.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {weightLogs.slice(0, 6).map((log) => (
                <li key={log.id} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <p className="text-sm font-semibold tabular">
                      {formatDecimal(log.weightKg ?? 0)} kg
                    </p>
                    <p className="text-[12px] text-ink-muted">
                      {DATE_FMT.format(new Date(log.measuredAt))}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Hapus catatan berat badan"
                    onClick={() => void deleteHealthVital(log.id)}
                  >
                    <Trash size={16} aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="border-t border-line pt-6">
        <div className="mb-4">
          <h2 className="text-lg font-bold tracking-tight">Kalkulator BMI & Tumbuh Kembang</h2>
          <p className="text-sm text-ink-muted">
            Hitung tinggi & berat badan ideal serta status gizi (WHO & IMT Asia-Pasifik).
          </p>
        </div>
        <GrowthCalculatorSection
          initialWeightKg={profile.weightKg}
          initialHeightCm={profile.heightCm}
        />
      </div>
    </div>
  );
}
