import { NavigationArrow, Pause, Play, Stop } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { toast } from '@/components/ui/toast-store';
import { formatDecimal, formatInteger } from './health-calc';
import { addHealthActivity } from './health-repo';
import {
  estimateStepsFromDistanceKm,
  formatElapsedTimer,
  formatPaceMinPerKm,
  haversineDistanceKm,
} from './run-tracker';

interface GeoPoint {
  lat: number;
  lon: number;
  timeMs: number;
}

export function LiveRunTrackerCard() {
  const [mode, setMode] = useState<'run' | 'walk'>('run');
  const [status, setStatus] = useState<'idle' | 'running' | 'paused'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [distanceKm, setDistanceKm] = useState(0);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const lastPointRef = useRef<GeoPoint | null>(null);
  const startedAtRef = useRef<number>(0);

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    lastPointRef.current = null;
  }, []);

  useEffect(() => () => stopWatch(), [stopWatch]);

  useEffect(() => {
    if (status !== 'running') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  const startWatch = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsError('GPS tidak tersedia di perangkat/browser ini.');
      return;
    }
    setGpsError(null);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        if (accuracy > 45) return; // Abaikan sinyal GPS yang terlalu meleset.

        const now = position.timestamp || Date.now();
        const prev = lastPointRef.current;
        if (prev) {
          const deltaKm = haversineDistanceKm(prev.lat, prev.lon, latitude, longitude);
          const deltaSec = Math.max(0.5, (now - prev.timeMs) / 1000);
          const speedMs = (deltaKm * 1000) / deltaSec;
          // Abaikan jitter < 3 m atau lompatan GPS tidak realistis (> 12 m/s).
          if (deltaKm >= 0.003 && speedMs <= 12) {
            setDistanceKm((current) => current + deltaKm);
            lastPointRef.current = { lat: latitude, lon: longitude, timeMs: now };
          }
        } else {
          lastPointRef.current = { lat: latitude, lon: longitude, timeMs: now };
        }
      },
      () => {
        setGpsError('Izin lokasi dibutuhkan untuk melacak jarak lari/jalan secara langsung.');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 },
    );
  }, []);

  const handleStart = () => {
    setElapsedSec(0);
    setDistanceKm(0);
    startedAtRef.current = Date.now();
    setStatus('running');
    startWatch();
  };

  const handlePause = () => {
    stopWatch();
    setStatus('paused');
  };

  const handleResume = () => {
    setStatus('running');
    startWatch();
  };

  const handleFinish = async () => {
    stopWatch();
    const durationMin = Math.max(1, Math.round(elapsedSec / 60));
    const steps = estimateStepsFromDistanceKm(distanceKm, mode);
    if (elapsedSec >= 5 || distanceKm >= 0.01) {
      await addHealthActivity({
        kind: mode,
        distanceKm: distanceKm >= 0.01 ? distanceKm : undefined,
        durationMin,
        steps: steps > 0 ? steps : undefined,
        note: 'Pelacak GPS HP',
        startedAt: startedAtRef.current || Date.now(),
      });
      toast(
        `${mode === 'run' ? 'Lari' : 'Jalan'} tersimpan (${formatDecimal(distanceKm, 2)} km · ${durationMin} mnt).`,
      );
    }
    setStatus('idle');
    setElapsedSec(0);
    setDistanceKm(0);
  };

  const estimatedSteps = estimateStepsFromDistanceKm(distanceKm, mode);

  return (
    <Card className="min-w-0 space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <NavigationArrow size={20} weight="duotone" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold">Pelacak Lari &amp; Jalan (GPS HP)</h2>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              Hitung durasi, jarak, pace, dan estimasi langkah langsung pakai GPS HP.
            </p>
          </div>
        </div>

        {status === 'idle' ? (
          <SegmentedControl
            label="Mode pelacak"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'run', label: 'Lari' },
              { value: 'walk', label: 'Jalan' },
            ]}
          />
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-card border border-line bg-paper p-3 text-center sm:grid-cols-4">
        <div>
          <p className="text-[12px] text-ink-muted">Durasi</p>
          <p className="mt-0.5 text-lg font-bold tabular">{formatElapsedTimer(elapsedSec)}</p>
        </div>
        <div>
          <p className="text-[12px] text-ink-muted">Jarak</p>
          <p className="mt-0.5 text-lg font-bold tabular">{formatDecimal(distanceKm, 2)} km</p>
        </div>
        <div>
          <p className="text-[12px] text-ink-muted">Pace</p>
          <p className="mt-0.5 text-lg font-bold tabular">
            {formatPaceMinPerKm(elapsedSec, distanceKm)}
          </p>
        </div>
        <div>
          <p className="text-[12px] text-ink-muted">Est. langkah</p>
          <p className="mt-0.5 text-lg font-bold tabular">{formatInteger(estimatedSteps)}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {status === 'idle' ? (
          <Button onClick={handleStart}>
            <Play size={16} weight="fill" aria-hidden="true" />
            Mulai {mode === 'run' ? 'Lari' : 'Jalan'}
          </Button>
        ) : null}
        {status === 'running' ? (
          <>
            <Button variant="secondary" onClick={handlePause}>
              <Pause size={16} weight="fill" aria-hidden="true" />
              Jeda
            </Button>
            <Button onClick={() => void handleFinish()}>
              <Stop size={16} weight="fill" aria-hidden="true" />
              Selesai &amp; Simpan
            </Button>
          </>
        ) : null}
        {status === 'paused' ? (
          <>
            <Button onClick={handleResume}>
              <Play size={16} weight="fill" aria-hidden="true" />
              Lanjut
            </Button>
            <Button variant="secondary" onClick={() => void handleFinish()}>
              <Stop size={16} weight="fill" aria-hidden="true" />
              Selesai &amp; Simpan
            </Button>
          </>
        ) : null}
      </div>

      {gpsError ? <p className="text-[13px] text-danger">{gpsError}</p> : null}
    </Card>
  );
}
