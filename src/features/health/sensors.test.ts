import { describe, expect, it } from 'vitest';

import { estimateBpmFromSamples, isFingerCoveringLens } from './heart-rate-ppg';
import {
  estimateStepsFromDistanceKm,
  formatElapsedTimer,
  formatPaceMinPerKm,
  haversineDistanceKm,
} from './run-tracker';

describe('heart-rate-ppg', () => {
  it('mendeteksi jari menutupi lensa dari dominasi kanal merah', () => {
    expect(isFingerCoveringLens(200, 40, 35)).toBe(true);
    expect(isFingerCoveringLens(120, 115, 110)).toBe(false);
    expect(isFingerCoveringLens(60, 20, 20)).toBe(false);
  });

  it('mengestimasi BPM secara akurat dari sinyal sinus 75 bpm', () => {
    // 75 bpm = 1.25 Hz, sampling 30 fps selama 8 detik (240 sampel)
    const samples = Array.from({ length: 240 }, (_, index) => {
      const timeMs = index * (1000 / 30);
      const value = 180 + Math.sin((2 * Math.PI * 1.25 * timeMs) / 1000) * 6;
      return { timeMs, value };
    });

    const result = estimateBpmFromSamples(samples);
    expect(result).not.toBeNull();
    expect(result!.bpm).toBeGreaterThanOrEqual(72);
    expect(result!.bpm).toBeLessThanOrEqual(78);
  });
});

describe('run-tracker', () => {
  it('menghitung jarak Haversine, estimasi langkah, pace, dan format timer', () => {
    // ~1.11 km untuk selisih 0.01 derajat lintang
    const km = haversineDistanceKm(-6.2, 106.8, -6.21, 106.8);
    expect(km).toBeGreaterThan(1.05);
    expect(km).toBeLessThan(1.15);

    expect(estimateStepsFromDistanceKm(2, 'run')).toBe(2500);
    expect(estimateStepsFromDistanceKm(2, 'walk')).toBe(2700);
    expect(formatPaceMinPerKm(600, 2)).toBe('5:00 /km');
    expect(formatPaceMinPerKm(10, 0.01)).toBe('—');
    expect(formatElapsedTimer(125)).toBe('02:05');
    expect(formatElapsedTimer(3665)).toBe('01:01:05');
  });
});
