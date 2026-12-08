import type { BloodSugarContext } from '@/lib/db/db';

export type HealthTone = 'normal' | 'caution' | 'warn';

export interface HealthClassification {
  label: string;
  tone: HealthTone;
  hint: string;
}

export interface WaterRecommendation {
  targetMl: number;
  glasses: number;
  baseMl: number;
  activityBonusMl: number;
  basedOnWeightKg: number | null;
}

export interface WaterReminderConfig {
  enabled: boolean;
  intervalMinutes: 60 | 90 | 120 | 180;
  startHour: number;
  endHour: number;
}

export interface WaterReminderSlot {
  hour: number;
  minute: number;
  label: string;
}

export interface HealthProfile {
  weightKg: number | null;
  heightCm: number | null;
  dailyStepGoal: number;
  customWaterTargetMl: number | null;
}

export const DEFAULT_HEALTH_PROFILE: HealthProfile = {
  weightKg: null,
  heightCm: null,
  dailyStepGoal: 8000,
  customWaterTargetMl: null,
};

export const DEFAULT_WATER_REMINDER: WaterReminderConfig = {
  enabled: false,
  intervalMinutes: 120,
  startHour: 7,
  endHour: 21,
};

export const GLASS_SIZE_ML = 250;

export function localDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function recentDateKeys(days: number, from: Date = new Date()): string[] {
  const keys: string[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate() - offset);
    keys.push(localDateKey(cursor));
  }
  return keys;
}

// Rekomendasi hidrasi harian umum: ~33 ml per kg berat badan (rentang aman 1.500–4.500 ml),
// ditambah ~350 ml per 30 menit olahraga aktif.
export function recommendedWaterMl(
  weightKg: number | null,
  activeMinutesToday = 0,
): WaterRecommendation {
  const validWeight = weightKg !== null && Number.isFinite(weightKg) && weightKg > 0;
  const rawBase = validWeight ? Math.round((weightKg * 33) / 50) * 50 : 2000;
  const baseMl = Math.min(4500, Math.max(1500, rawBase));
  const activityBonusMl =
    activeMinutesToday > 0 ? Math.min(1500, Math.floor(activeMinutesToday / 30) * 350) : 0;
  const targetMl = Math.min(5000, baseMl + activityBonusMl);

  return {
    targetMl,
    glasses: Math.max(1, Math.round(targetMl / GLASS_SIZE_ML)),
    baseMl,
    activityBonusMl,
    basedOnWeightKg: validWeight ? weightKg : null,
  };
}

export function effectiveWaterTargetMl(
  profile: HealthProfile,
  activeMinutesToday = 0,
): WaterRecommendation {
  const recommended = recommendedWaterMl(profile.weightKg, activeMinutesToday);
  if (
    profile.customWaterTargetMl !== null &&
    Number.isFinite(profile.customWaterTargetMl) &&
    profile.customWaterTargetMl >= 500
  ) {
    const custom = Math.min(6000, Math.round(profile.customWaterTargetMl));
    return {
      ...recommended,
      targetMl: custom,
      glasses: Math.max(1, Math.round(custom / GLASS_SIZE_ML)),
    };
  }
  return recommended;
}

export function classifyBloodPressure(systolic: number, diastolic: number): HealthClassification {
  if (systolic >= 140 || diastolic >= 90) {
    return {
      label: 'Hipertensi',
      tone: 'warn',
      hint: 'Di atas ambang normal (≥140/90 mmHg). Pantau rutin atau konsultasi dokter.',
    };
  }
  if (systolic >= 120 || diastolic >= 80) {
    return {
      label: 'Pra-hipertensi',
      tone: 'caution',
      hint: 'Sedikit meningkat (120–139 / 80–89 mmHg). Jaga pola makan dan istirahat.',
    };
  }
  if (systolic < 90 || diastolic < 60) {
    return {
      label: 'Tekanan rendah',
      tone: 'caution',
      hint: 'Di bawah 90/60 mmHg. Pastikan cukup minum dan istirahat.',
    };
  }
  return {
    label: 'Normal',
    tone: 'normal',
    hint: 'Dalam rentang sehat (<120/80 mmHg).',
  };
}

export function classifyBloodSugar(
  glucoseMgDl: number,
  context: BloodSugarContext,
): HealthClassification {
  if (glucoseMgDl < 70) {
    return {
      label: 'Rendah',
      tone: 'warn',
      hint: 'Di bawah 70 mg/dL (hipoglikemia). Segera konsumsi asupan gula bila bergejala.',
    };
  }

  if (context === 'fasting') {
    if (glucoseMgDl >= 126) {
      return {
        label: 'Tinggi',
        tone: 'warn',
        hint: 'Gula darah puasa ≥126 mg/dL. Perlu pemeriksaan lanjutan.',
      };
    }
    if (glucoseMgDl >= 100) {
      return {
        label: 'Waspada',
        tone: 'caution',
        hint: 'Gula darah puasa 100–125 mg/dL (pradiabetes).',
      };
    }
    return {
      label: 'Normal',
      tone: 'normal',
      hint: 'Gula darah puasa ideal (70–99 mg/dL).',
    };
  }

  if (glucoseMgDl >= 200) {
    return {
      label: 'Tinggi',
      tone: 'warn',
      hint: 'Gula darah ≥200 mg/dL. Sebaiknya konsultasi dengan tenaga medis.',
    };
  }
  if (glucoseMgDl >= 140) {
    return {
      label: 'Waspada',
      tone: 'caution',
      hint: 'Gula darah 140–199 mg/dL. Perhatikan asupan karbohidrat dan aktivitas.',
    };
  }
  return {
    label: 'Normal',
    tone: 'normal',
    hint: 'Dalam rentang normal (<140 mg/dL).',
  };
}

export function classifyHeartRate(bpm: number): HealthClassification {
  if (bpm < 60) {
    return {
      label: 'Rendah',
      tone: 'caution',
      hint: 'Di bawah 60 bpm. Bisa normal pada orang yang rutin berolahraga.',
    };
  }
  if (bpm > 100) {
    return {
      label: 'Cepat',
      tone: 'warn',
      hint: 'Di atas 100 bpm saat istirahat. Ukur ulang setelah duduk tenang 5 menit.',
    };
  }
  return {
    label: 'Normal',
    tone: 'normal',
    hint: 'Detak jantung istirahat ideal (60–100 bpm).',
  };
}

export function buildWaterReminderSlots(config: WaterReminderConfig): WaterReminderSlot[] {
  if (!config.enabled) return [];
  const startMin = Math.max(0, Math.min(23, Math.floor(config.startHour))) * 60;
  const endMin = Math.max(startMin, Math.min(23, Math.floor(config.endHour)) * 60);
  const step = Math.max(30, config.intervalMinutes);

  const slots: WaterReminderSlot[] = [];
  for (let current = startMin; current <= endMin; current += step) {
    const hour = Math.floor(current / 60);
    const minute = current % 60;
    slots.push({
      hour,
      minute,
      label: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    });
  }
  return slots;
}

export function formatDecimal(value: number, digits = 1): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  }).format(value);
}

export function formatInteger(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function glucoseContextLabel(context: BloodSugarContext | undefined): string {
  if (context === 'fasting') return 'Puasa';
  if (context === 'post_meal') return '2 jam setelah makan';
  return 'Sewaktu';
}
