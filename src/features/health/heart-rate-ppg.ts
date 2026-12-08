export interface PpgSample {
  timeMs: number;
  value: number;
}

export interface PpgEstimate {
  bpm: number;
  peaksCount: number;
}

// Deteksi sederhana apakah ujung jari menutupi lensa kamera + flash:
// cahaya yang menembus jaringan jari menghasilkan dominasi kanal merah.
export function isFingerCoveringLens(avgRed: number, avgGreen: number, avgBlue: number): boolean {
  return avgRed >= 110 && avgRed > avgGreen * 1.35 && avgRed > avgBlue * 1.35;
}

// Estimasi detak jantung (bpm) dari rangkaian intensitas kanal merah PPG.
// Memakai detrending rata-rata bergerak + deteksi puncak + median interval antar denyut
// supaya tahan terhadap sedikit goyangan jari.
export function estimateBpmFromSamples(samples: PpgSample[]): PpgEstimate | null {
  if (samples.length < 40) return null;

  const spanMs = samples[samples.length - 1].timeMs - samples[0].timeMs;
  if (spanMs < 3500) return null;

  // Rata-rata bergerak (~15 sampel) untuk menghilangkan drift cahaya.
  const windowRadius = 7;
  const detrended: number[] = new Array(samples.length).fill(0);
  for (let i = 0; i < samples.length; i += 1) {
    const start = Math.max(0, i - windowRadius);
    const end = Math.min(samples.length - 1, i + windowRadius);
    let sum = 0;
    for (let j = start; j <= end; j += 1) sum += samples[j].value;
    detrended[i] = samples[i].value - sum / (end - start + 1);
  }

  // Hitung simpangan baku untuk ambang puncak adaptif.
  let sqSum = 0;
  for (const val of detrended) sqSum += val * val;
  const stdDev = Math.sqrt(sqSum / detrended.length);
  if (stdDev < 0.08) return null;

  const threshold = stdDev * 0.45;
  const minPeakDistanceMs = 330; // maks ~180 bpm
  const maxPeakDistanceMs = 1500; // min ~40 bpm

  const peakTimes: number[] = [];
  for (let i = 2; i < detrended.length - 2; i += 1) {
    const current = detrended[i];
    if (
      current > threshold &&
      current >= detrended[i - 1] &&
      current >= detrended[i + 1] &&
      current > detrended[i - 2] &&
      current >= detrended[i + 2]
    ) {
      const time = samples[i].timeMs;
      const prevTime = peakTimes[peakTimes.length - 1];
      if (prevTime === undefined || time - prevTime >= minPeakDistanceMs) {
        peakTimes.push(time);
      }
    }
  }

  if (peakTimes.length < 4) return null;

  const intervals: number[] = [];
  for (let i = 1; i < peakTimes.length; i += 1) {
    const dt = peakTimes[i] - peakTimes[i - 1];
    if (dt >= minPeakDistanceMs && dt <= maxPeakDistanceMs) {
      intervals.push(dt);
    }
  }

  if (intervals.length < 3) return null;

  intervals.sort((a, b) => a - b);
  const medianMs = intervals[Math.floor(intervals.length / 2)];
  const bpm = Math.round(60_000 / medianMs);
  if (bpm < 40 || bpm > 190) return null;

  return { bpm, peaksCount: peakTimes.length };
}
