import { ClockCounterClockwise, Timer as TimerIcon } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { RingScreen } from '@/features/alarms/RingScreen';
import { startAlarmSound } from '@/features/alarms/alarm-sound';
import { useAlarmSoundId } from '@/features/settings/useSettings';
import { fullAlarmSupported, scheduleNativeTimer, cancelNativeTimer } from './native-alarm';

const MAX_TIMER_SECONDS = 99 * 3600 + 59 * 60 + 59;
const TIMER_PRESETS = [
  { label: '1 mnt', minutes: '1' },
  { label: '5 mnt', minutes: '5' },
  { label: '10 mnt', minutes: '10' },
  { label: '25 mnt', minutes: '25' },
];

function formatDuration(seconds: number) {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  return [hours, minutes, rest].map((value) => String(value).padStart(2, '0')).join(':');
}

function Stopwatch() {
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const baseElapsedRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    startedAtRef.current = Date.now();
    const id = window.setInterval(() => {
      if (startedAtRef.current === null) return;
      const delta = Math.floor((Date.now() - startedAtRef.current) / 1000);
      setElapsed(baseElapsedRef.current + delta);
    }, 250);
    return () => {
      window.clearInterval(id);
      if (startedAtRef.current !== null) {
        baseElapsedRef.current += Math.floor((Date.now() - startedAtRef.current) / 1000);
        startedAtRef.current = null;
      }
    };
  }, [running]);

  return (
    <div className="flex flex-col justify-between space-y-4">
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
            <ClockCounterClockwise size={17} weight="duotone" aria-hidden="true" />
          </span>
          <span>Stopwatch</span>
        </div>
        <p className="font-mono text-4xl font-bold tracking-tight tabular-nums">
          {formatDuration(elapsed)}
        </p>
      </div>
      <div className="flex gap-2">
        <Button onClick={() => setRunning((value) => !value)}>
          {running ? 'Jeda' : 'Mulai'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setRunning(false);
            baseElapsedRef.current = 0;
            startedAtRef.current = null;
            setElapsed(0);
          }}
        >
          Reset
        </Button>
      </div>
    </div>
  );
}

function Timer() {
  const soundId = useAlarmSoundId();
  const [hours, setHours] = useState('0');
  const [minutes, setMinutes] = useState('5');
  const [seconds, setSeconds] = useState('0');
  const [remaining, setRemaining] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [ringing, setRinging] = useState(false);
  const stopSoundRef = useRef<() => void>(() => {});
  const endAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running || endAtRef.current === null) return;
    const id = window.setInterval(() => {
      if (endAtRef.current === null) return;
      const next = Math.ceil((endAtRef.current - Date.now()) / 1000);
      if (next <= 0) {
        setRunning(false);
        endAtRef.current = null;
        // Di dalam APK, alarm native yang berbunyi. Hitungan web kembali ke awal
        // supaya siap dipakai lagi setelah alarm dimatikan.
        if (fullAlarmSupported()) {
          setRemaining(null);
          return;
        }
        setRemaining(0);
        setRinging(true);
        return;
      }
      setRemaining(next);
    }, 250);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!ringing) return;

    stopSoundRef.current = startAlarmSound(soundId);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.([300, 100, 300]);
    }

    return () => {
      stopSoundRef.current();
      stopSoundRef.current = () => {};
    };
  }, [ringing, soundId]);

  const toggleStartPause = () => {
    if (running) {
      if (endAtRef.current !== null) {
        setRemaining(Math.max(1, Math.ceil((endAtRef.current - Date.now()) / 1000)));
      }
      endAtRef.current = null;
      setRunning(false);
      void cancelNativeTimer().catch(() => {});
      return;
    }

    const h = Number(hours);
    const m = Number(minutes);
    const s = Number(seconds);
    const typed =
      (Number.isFinite(h) ? Math.max(0, h) : 0) * 3600 +
      (Number.isFinite(m) ? Math.max(0, m) : 0) * 60 +
      (Number.isFinite(s) ? Math.max(0, s) : 0);
    const value = Math.min(MAX_TIMER_SECONDS, Math.max(1, Math.floor(typed)));
    const duration = remaining && remaining > 0 ? remaining : value;
    endAtRef.current = Date.now() + duration * 1000;
    setRemaining(duration);
    setRunning(true);
    if (fullAlarmSupported()) {
      void scheduleNativeTimer(endAtRef.current, 'Timer', soundId).catch(() => {});
    }
  };

  const reset = () => {
    setRunning(false);
    endAtRef.current = null;
    setRemaining(null);
    setRinging(false);
    void cancelNativeTimer().catch(() => {});
  };

  return (
    <div className="space-y-4 border-t border-line pt-5 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
      <div className="flex items-center gap-2 text-sm font-bold">
        <span className="flex size-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <TimerIcon size={17} weight="duotone" aria-hidden="true" />
        </span>
        <span>Timer</span>
      </div>

      {remaining === null ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {TIMER_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setHours('0');
                  setMinutes(preset.minutes);
                  setSeconds('0');
                }}
                className="rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-[12px] font-semibold text-ink-muted transition-colors hover:border-line-strong hover:text-ink"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Input
              label="Jam"
              inputMode="numeric"
              value={hours}
              onChange={(event) => setHours(event.target.value)}
            />
            <Input
              label="Menit"
              inputMode="numeric"
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
            />
            <Input
              label="Detik"
              inputMode="numeric"
              value={seconds}
              onChange={(event) => setSeconds(event.target.value)}
            />
          </div>
        </div>
      ) : (
        <p className="font-mono text-4xl font-bold tracking-tight tabular-nums">
          {formatDuration(remaining)}
        </p>
      )}

      <div className="flex gap-2">
        <Button onClick={toggleStartPause}>
          {running ? 'Jeda' : remaining !== null ? 'Lanjut' : 'Mulai'}
        </Button>
        <Button variant="secondary" onClick={reset}>
          Reset
        </Button>
      </div>
      <p className="text-[12px] text-ink-muted">
        {fullAlarmSupported()
          ? 'Timer native tetap berbunyi saat Nadi tertutup.'
          : 'Timer web berjalan selama halaman terbuka.'}
      </p>

      {ringing ? (
        <RingScreen
          kind="Timer"
          time={formatDuration(0)}
          title="Waktu habis"
          onDismiss={() => {
            setRinging(false);
            setRemaining(null);
            void cancelNativeTimer().catch(() => {});
          }}
          hint="Tekan Matikan untuk menghentikan bunyi."
        />
      ) : null}
    </div>
  );
}

export function AlarmTools() {
  return (
    <Card className="mb-6 mt-5 grid gap-6 p-5 sm:grid-cols-2">
      <Stopwatch />
      <Timer />
    </Card>
  );
}
