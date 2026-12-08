import { describe, expect, it } from 'vitest';

import {
  buildWaterReminderSlots,
  classifyBloodPressure,
  classifyBloodSugar,
  classifyHeartRate,
  effectiveWaterTargetMl,
  recommendedWaterMl,
} from './health-calc';

describe('health-calc', () => {
  it('menghitung rekomendasi air minum dari berat badan dan aktivitas', () => {
    const base = recommendedWaterMl(null);
    expect(base.targetMl).toBe(2000);
    expect(base.glasses).toBe(8);

    const byWeight = recommendedWaterMl(60);
    expect(byWeight.targetMl).toBe(2000);
    expect(byWeight.basedOnWeightKg).toBe(60);

    const withRun = recommendedWaterMl(70, 60);
    expect(withRun.baseMl).toBe(2300);
    expect(withRun.activityBonusMl).toBe(700);
    expect(withRun.targetMl).toBe(3000);
  });

  it('memprioritaskan target air khusus bila diisi', () => {
    const result = effectiveWaterTargetMl(
      { weightKg: 60, heightCm: 170, dailyStepGoal: 8000, customWaterTargetMl: 2500 },
      0,
    );
    expect(result.targetMl).toBe(2500);
    expect(result.glasses).toBe(10);
  });

  it('mengklasifikasi tekanan darah, gula darah, dan detak jantung', () => {
    expect(classifyBloodPressure(115, 75).label).toBe('Normal');
    expect(classifyBloodPressure(130, 82).label).toBe('Pra-hipertensi');
    expect(classifyBloodPressure(148, 92).label).toBe('Hipertensi');
    expect(classifyBloodPressure(85, 55).label).toBe('Tekanan rendah');

    expect(classifyBloodSugar(90, 'fasting').label).toBe('Normal');
    expect(classifyBloodSugar(112, 'fasting').label).toBe('Waspada');
    expect(classifyBloodSugar(140, 'fasting').label).toBe('Tinggi');
    expect(classifyBloodSugar(62, 'random').label).toBe('Rendah');
    expect(classifyBloodSugar(155, 'post_meal').label).toBe('Waspada');

    expect(classifyHeartRate(72).label).toBe('Normal');
    expect(classifyHeartRate(52).label).toBe('Rendah');
    expect(classifyHeartRate(115).label).toBe('Cepat');
  });

  it('menyusun jadwal pengingat air minum sesuai jam dan interval', () => {
    expect(
      buildWaterReminderSlots({ enabled: false, intervalMinutes: 120, startHour: 7, endHour: 21 }),
    ).toEqual([]);

    const slots = buildWaterReminderSlots({
      enabled: true,
      intervalMinutes: 120,
      startHour: 8,
      endHour: 14,
    });
    expect(slots.map((s) => s.label)).toEqual(['08:00', '10:00', '12:00', '14:00']);
  });
});
