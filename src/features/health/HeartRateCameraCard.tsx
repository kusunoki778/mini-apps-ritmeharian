import { Camera, Heartbeat, Stop } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { toast } from '@/components/ui/toast-store';
import { addHeartRate } from './health-repo';
import {
  estimateBpmFromSamples,
  isFingerCoveringLens,
  type PpgSample,
} from './heart-rate-ppg';

const MEASURE_DURATION_MS = 15_000;

export function HeartRateCameraCard() {
  const [measuring, setMeasuring] = useState(false);
  const [fingerDetected, setFingerDetected] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [liveBpm, setLiveBpm] = useState<number | null>(null);
  const [finalBpm, setFinalBpm] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const samplesRef = useRef<PpgSample[]>([]);
  const startTimeRef = useRef<number>(0);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setMeasuring(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const startMeasurement = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Kamera tidak didukung di browser/perangkat ini.');
      return;
    }

    setError(null);
    setFinalBpm(null);
    setLiveBpm(null);
    setProgressPct(0);
    setFingerDetected(false);
    samplesRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 160 },
          height: { ideal: 120 },
        },
        audio: false,
      });

      streamRef.current = stream;

      // Coba nyalakan lampu flash/torch bila perangkat mendukung.
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        try {
          await videoTrack.applyConstraints({
            advanced: [{ torch: true } as MediaTrackConstraintSet],
          });
        } catch {
          // Tidak semua browser/perangkat mendukung kontrol torch, lanjut dengan cahaya sekitar.
        }
      }

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }

      startTimeRef.current = performance.now();
      setMeasuring(true);

      const sampleFrame = () => {
        const currentVideo = videoRef.current;
        const canvas = canvasRef.current;
        if (!currentVideo || !canvas || !streamRef.current) return;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        if (currentVideo.readyState >= 2) {
          ctx.drawImage(currentVideo, 0, 0, canvas.width, canvas.height);
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          const pixels = data.length / 4;
          for (let i = 0; i < data.length; i += 4) {
            rSum += data[i];
            gSum += data[i + 1];
            bSum += data[i + 2];
          }
          const avgR = rSum / pixels;
          const avgG = gSum / pixels;
          const avgB = bSum / pixels;
          const covered = isFingerCoveringLens(avgR, avgG, avgB);
          setFingerDetected(covered);

          const now = performance.now();
          if (covered) {
            samplesRef.current.push({ timeMs: now, value: avgR });
            // Simpan 12 detik terakhir untuk estimasi stabil.
            const cutoff = now - 12_000;
            while (samplesRef.current.length > 0 && samplesRef.current[0].timeMs < cutoff) {
              samplesRef.current.shift();
            }
            const est = estimateBpmFromSamples(samplesRef.current);
            if (est) setLiveBpm(est.bpm);
          }

          const elapsed = now - startTimeRef.current;
          const pct = Math.min(100, Math.round((elapsed / MEASURE_DURATION_MS) * 100));
          setProgressPct(pct);

          if (elapsed >= MEASURE_DURATION_MS) {
            const finalEst = estimateBpmFromSamples(samplesRef.current);
            stopCamera();
            if (finalEst) {
              setFinalBpm(finalEst.bpm);
              toast(`Estimasi detak jantung: ${finalEst.bpm} bpm.`);
            } else {
              setError(
                'Sinyal belum terbaca jelas. Pastikan ujung jari menutupi lensa kamera & flash dengan lembut lalu coba lagi.',
              );
            }
            return;
          }
        }

        rafRef.current = window.requestAnimationFrame(sampleFrame);
      };

      rafRef.current = window.requestAnimationFrame(sampleFrame);
    } catch {
      stopCamera();
      setError('Izin kamera ditolak atau kamera sedang dipakai aplikasi lain.');
    }
  };

  const handleSave = async () => {
    if (!finalBpm) return;
    await addHeartRate({ bpm: finalBpm, note: 'Kamera HP (PPG)' });
    toast(`Detak jantung ${finalBpm} bpm berhasil disimpan.`);
    setFinalBpm(null);
  };

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Camera size={20} weight="duotone" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold">Ukur detak jantung lewat kamera HP</h2>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              Tempelkan ujung jari telunjuk dengan lembut menutupi kamera belakang &amp; flash selama
              15 detik.
            </p>
          </div>
        </div>

        {measuring ? (
          <Button variant="secondary" size="sm" onClick={stopCamera}>
            <Stop size={16} aria-hidden="true" />
            Berhenti
          </Button>
        ) : (
          <Button size="sm" onClick={() => void startMeasurement()}>
            <Heartbeat size={16} aria-hidden="true" />
            Mulai ukur
          </Button>
        )}
      </div>

      {/* Video & canvas tersembunyi untuk pembacaan warna PPG */}
      <video ref={videoRef} playsInline muted className="sr-only" />
      <canvas ref={canvasRef} width={40} height={40} className="hidden" />

      {measuring ? (
        <div className="space-y-3 rounded-card border border-line bg-paper p-4">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-medium">
              {fingerDetected ? 'Jari terdeteksi · tetap diam...' : 'Tempelkan jari ke lensa kamera'}
            </span>
            <span className="tabular font-bold text-accent">
              {liveBpm ? `${liveBpm} bpm` : `${progressPct}%`}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-subtle">
            <div
              className="h-full rounded-full bg-accent transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      ) : null}

      {finalBpm !== null ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-paper px-4 py-3">
          <div>
            <p className="text-[12px] text-ink-muted">Hasil estimasi kamera</p>
            <p className="text-2xl font-bold tabular">
              {finalBpm} <span className="text-sm font-normal text-ink-muted">bpm</span>
            </p>
          </div>
          <Button size="sm" onClick={() => void handleSave()}>
            Simpan ke riwayat
          </Button>
        </div>
      ) : null}

      {error ? <p className="text-[13px] text-danger">{error}</p> : null}
    </Card>
  );
}
