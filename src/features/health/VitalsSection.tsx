import { DropHalf, Heartbeat, Pulse, Trash } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { toast } from '@/components/ui/toast-store';
import type { BloodSugarContext, HealthVital } from '@/lib/db/db';
import { cn } from '@/lib/utils/cn';
import {
  classifyBloodPressure,
  classifyBloodSugar,
  classifyHeartRate,
  glucoseContextLabel,
  type HealthTone,
} from './health-calc';
import { HeartRateCameraCard } from './HeartRateCameraCard';
import {
  addBloodPressure,
  addBloodSugar,
  addHeartRate,
  deleteHealthVital,
} from './health-repo';

const TONE_CLASS: Record<HealthTone, string> = {
  normal: 'border border-line bg-surface text-ink',
  caution: 'bg-accent-soft text-ink',
  warn: 'bg-danger-soft text-danger',
};

const DATE_TIME_FMT = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const SHORT_DATE = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });

interface VitalsSectionProps {
  vitals: HealthVital[];
}

export function VitalsSection({ vitals }: VitalsSectionProps) {
  const [sysText, setSysText] = useState('');
  const [diaText, setDiaText] = useState('');
  const [bpPulseText, setBpPulseText] = useState('');

  const [glucoseText, setGlucoseText] = useState('');
  const [glucoseContext, setGlucoseContext] = useState<BloodSugarContext>('fasting');

  const [hrText, setHrText] = useState('');

  const bpList = vitals.filter((item) => item.kind === 'blood_pressure');
  const sugarList = vitals.filter((item) => item.kind === 'blood_sugar');
  const hrList = vitals.filter((item) => item.kind === 'heart_rate');

  const latestBp = bpList[0];
  const latestSugar = sugarList[0];
  const latestHr = hrList[0];

  const handleSaveBp = async (event: FormEvent) => {
    event.preventDefault();
    const systolic = Number(sysText);
    const diastolic = Number(diaText);
    const pulse = bpPulseText.trim() ? Number(bpPulseText) : undefined;
    if (!Number.isFinite(systolic) || systolic < 50 || systolic > 260) {
      toast('Nilai sistolik harus antara 50–260 mmHg.');
      return;
    }
    if (!Number.isFinite(diastolic) || diastolic < 30 || diastolic > 180) {
      toast('Nilai diastolik harus antara 30–180 mmHg.');
      return;
    }
    await addBloodPressure({
      systolic,
      diastolic,
      pulse: pulse && Number.isFinite(pulse) && pulse > 20 ? pulse : undefined,
    });
    setSysText('');
    setDiaText('');
    setBpPulseText('');
    toast('Tekanan darah berhasil dicatat.');
  };

  const handleSaveSugar = async (event: FormEvent) => {
    event.preventDefault();
    const glucoseMgDl = Number(glucoseText);
    if (!Number.isFinite(glucoseMgDl) || glucoseMgDl < 20 || glucoseMgDl > 700) {
      toast('Nilai gula darah harus antara 20–700 mg/dL.');
      return;
    }
    await addBloodSugar({ glucoseMgDl, glucoseContext });
    setGlucoseText('');
    toast('Gula darah berhasil dicatat.');
  };

  const handleSaveHr = async (event: FormEvent) => {
    event.preventDefault();
    const bpm = Number(hrText);
    if (!Number.isFinite(bpm) || bpm < 30 || bpm > 230) {
      toast('Detak jantung harus antara 30–230 bpm.');
      return;
    }
    await addHeartRate({ bpm });
    setHrText('');
    toast('Detak jantung berhasil dicatat.');
  };

  const bpChartData = [...bpList]
    .slice(0, 10)
    .reverse()
    .map((item) => ({
      date: SHORT_DATE.format(new Date(item.measuredAt)),
      sistolik: item.systolic ?? 0,
      diastolik: item.diastolic ?? 0,
    }));

  const sugarChartData = [...sugarList]
    .slice(0, 10)
    .reverse()
    .map((item) => ({
      date: SHORT_DATE.format(new Date(item.measuredAt)),
      gula: item.glucoseMgDl ?? 0,
    }));

  return (
    <div className="space-y-6">
      <HeartRateCameraCard />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Tekanan darah</h2>
              <p className="text-[12px] text-ink-muted">Sistolik / Diastolik (mmHg)</p>
            </div>
            <Pulse size={20} className="text-accent" aria-hidden="true" />
          </div>

          {latestBp && latestBp.systolic && latestBp.diastolic ? (
            <div className="rounded-card border border-line bg-paper p-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-2xl font-bold tabular">
                  {latestBp.systolic}/{latestBp.diastolic}{' '}
                  <span className="text-xs font-normal text-ink-muted">mmHg</span>
                </p>
                {(() => {
                  const status = classifyBloodPressure(latestBp.systolic, latestBp.diastolic);
                  return (
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
                        TONE_CLASS[status.tone],
                      )}
                    >
                      {status.label}
                    </span>
                  );
                })()}
              </div>
              <p className="mt-1 text-[12px] text-ink-muted">
                {classifyBloodPressure(latestBp.systolic, latestBp.diastolic).hint}
              </p>
            </div>
          ) : null}

          <form onSubmit={(event) => void handleSaveBp(event)} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <Input
                label="Sistolik"
                inputMode="numeric"
                placeholder="118"
                value={sysText}
                onChange={(event) => setSysText(event.target.value)}
              />
              <Input
                label="Diastolik"
                inputMode="numeric"
                placeholder="76"
                value={diaText}
                onChange={(event) => setDiaText(event.target.value)}
              />
            </div>
            <Input
              label="Nadi saat ukur (bpm, opsional)"
              inputMode="numeric"
              placeholder="72"
              value={bpPulseText}
              onChange={(event) => setBpPulseText(event.target.value)}
            />
            <Button type="submit" className="w-full">
              Catat tekanan darah
            </Button>
          </form>
        </Card>

        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Gula darah</h2>
              <p className="text-[12px] text-ink-muted">Glukosa darah (mg/dL)</p>
            </div>
            <DropHalf size={20} className="text-accent" aria-hidden="true" />
          </div>

          {latestSugar && latestSugar.glucoseMgDl ? (
            <div className="rounded-card border border-line bg-paper p-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-2xl font-bold tabular">
                  {latestSugar.glucoseMgDl}{' '}
                  <span className="text-xs font-normal text-ink-muted">mg/dL</span>
                </p>
                {(() => {
                  const status = classifyBloodSugar(
                    latestSugar.glucoseMgDl,
                    latestSugar.glucoseContext ?? 'random',
                  );
                  return (
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
                        TONE_CLASS[status.tone],
                      )}
                    >
                      {status.label}
                    </span>
                  );
                })()}
              </div>
              <p className="mt-1 text-[12px] text-ink-muted">
                {glucoseContextLabel(latestSugar.glucoseContext)} ·{' '}
                {
                  classifyBloodSugar(
                    latestSugar.glucoseMgDl,
                    latestSugar.glucoseContext ?? 'random',
                  ).hint
                }
              </p>
            </div>
          ) : null}

          <form onSubmit={(event) => void handleSaveSugar(event)} className="space-y-3">
            <Input
              label="Kadar gula (mg/dL)"
              inputMode="numeric"
              placeholder="92"
              value={glucoseText}
              onChange={(event) => setGlucoseText(event.target.value)}
            />
            <Select
              label="Kondisi pengukuran"
              value={glucoseContext}
              onChange={(event) => setGlucoseContext(event.target.value as BloodSugarContext)}
            >
              <option value="fasting">Puasa</option>
              <option value="post_meal">2 jam setelah makan</option>
              <option value="random">Sewaktu</option>
            </Select>
            <Button type="submit" className="w-full">
              Catat gula darah
            </Button>
          </form>
        </Card>

        <Card className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold">Detak jantung</h2>
              <p className="text-[12px] text-ink-muted">Denyut nadi istirahat (bpm)</p>
            </div>
            <Heartbeat size={20} className="text-accent" aria-hidden="true" />
          </div>

          {latestHr && latestHr.bpm ? (
            <div className="rounded-card border border-line bg-paper p-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-2xl font-bold tabular">
                  {latestHr.bpm} <span className="text-xs font-normal text-ink-muted">bpm</span>
                </p>
                {(() => {
                  const status = classifyHeartRate(latestHr.bpm);
                  return (
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
                        TONE_CLASS[status.tone],
                      )}
                    >
                      {status.label}
                    </span>
                  );
                })()}
              </div>
              <p className="mt-1 text-[12px] text-ink-muted">
                {classifyHeartRate(latestHr.bpm).hint}
              </p>
            </div>
          ) : null}

          <form onSubmit={(event) => void handleSaveHr(event)} className="space-y-3">
            <Input
              label="Detak jantung (bpm)"
              inputMode="numeric"
              placeholder="72"
              value={hrText}
              onChange={(event) => setHrText(event.target.value)}
            />
            <Button type="submit" className="w-full">
              Catat detak jantung
            </Button>
          </form>
        </Card>
      </div>

      {bpChartData.length >= 2 || sugarChartData.length >= 2 ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {bpChartData.length >= 2 ? (
            <Card className="p-5">
              <h3 className="text-base font-semibold">Tren tekanan darah</h3>
              <div className="mt-4 h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={bpChartData}>
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12 }} width={34} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="sistolik"
                      name="Sistolik"
                      stroke="var(--color-accent)"
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="diastolik"
                      name="Diastolik"
                      stroke="var(--color-ink-muted)"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          ) : null}

          {sugarChartData.length >= 2 ? (
            <Card className="p-5">
              <h3 className="text-base font-semibold">Tren gula darah</h3>
              <div className="mt-4 h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sugarChartData}>
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12 }} width={34} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="gula"
                      name="Gula darah (mg/dL)"
                      stroke="var(--color-accent)"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          ) : null}
        </div>
      ) : null}

      <Card className="p-5">
        <h2 className="text-base font-semibold">Riwayat catatan vital</h2>
        {bpList.length + sugarList.length + hrList.length === 0 ? (
          <p className="mt-3 text-sm text-ink-muted">Belum ada catatan vital tersimpan.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {vitals
              .filter((item) => item.kind !== 'weight')
              .slice(0, 15)
              .map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-semibold tabular">
                      {item.kind === 'blood_pressure'
                        ? `Tekanan darah ${item.systolic}/${item.diastolic} mmHg${item.pulse ? ` · Nadi ${item.pulse} bpm` : ''}`
                        : item.kind === 'blood_sugar'
                          ? `Gula darah ${item.glucoseMgDl} mg/dL (${glucoseContextLabel(item.glucoseContext)})`
                          : `Detak jantung ${item.bpm} bpm`}
                    </p>
                    <p className="text-[12px] text-ink-muted">
                      {DATE_TIME_FMT.format(new Date(item.measuredAt))}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Hapus catatan vital"
                    onClick={() => void deleteHealthVital(item.id)}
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
