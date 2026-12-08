import {
  db,
  type ActivityKind,
  type BloodSugarContext,
  type HealthActivity,
  type HealthVital,
  type WaterLog,
} from '@/lib/db/db';
import { createId } from '@/lib/utils/id';
import {
  DEFAULT_HEALTH_PROFILE,
  DEFAULT_WATER_REMINDER,
  localDateKey,
  type HealthProfile,
  type WaterReminderConfig,
} from './health-calc';

export const HEALTH_PROFILE_KEY = 'health.profile';
export const WATER_REMINDER_KEY = 'health.waterReminder';

export async function readHealthProfile(): Promise<HealthProfile> {
  const row = await db.settings.get(HEALTH_PROFILE_KEY);
  if (!row || typeof row.value !== 'object' || row.value === null) {
    return DEFAULT_HEALTH_PROFILE;
  }
  const raw = row.value as Partial<HealthProfile>;
  return {
    weightKg:
      typeof raw.weightKg === 'number' && Number.isFinite(raw.weightKg) && raw.weightKg > 0
        ? raw.weightKg
        : null,
    heightCm:
      typeof raw.heightCm === 'number' && Number.isFinite(raw.heightCm) && raw.heightCm > 0
        ? raw.heightCm
        : null,
    dailyStepGoal:
      typeof raw.dailyStepGoal === 'number' &&
      Number.isFinite(raw.dailyStepGoal) &&
      raw.dailyStepGoal >= 500
        ? Math.round(raw.dailyStepGoal)
        : DEFAULT_HEALTH_PROFILE.dailyStepGoal,
    customWaterTargetMl:
      typeof raw.customWaterTargetMl === 'number' &&
      Number.isFinite(raw.customWaterTargetMl) &&
      raw.customWaterTargetMl >= 500
        ? Math.round(raw.customWaterTargetMl)
        : null,
  };
}

export async function writeHealthProfile(patch: Partial<HealthProfile>): Promise<HealthProfile> {
  const current = await readHealthProfile();
  const next: HealthProfile = { ...current, ...patch };
  await db.settings.put({ key: HEALTH_PROFILE_KEY, value: next });
  return next;
}

export async function readWaterReminder(): Promise<WaterReminderConfig> {
  const row = await db.settings.get(WATER_REMINDER_KEY);
  if (!row || typeof row.value !== 'object' || row.value === null) {
    return DEFAULT_WATER_REMINDER;
  }
  const raw = row.value as Partial<WaterReminderConfig>;
  const validIntervals = [60, 90, 120, 180] as const;
  const intervalMinutes = validIntervals.includes(raw.intervalMinutes as 60 | 90 | 120 | 180)
    ? (raw.intervalMinutes as 60 | 90 | 120 | 180)
    : DEFAULT_WATER_REMINDER.intervalMinutes;

  return {
    enabled: Boolean(raw.enabled),
    intervalMinutes,
    startHour:
      typeof raw.startHour === 'number' && raw.startHour >= 0 && raw.startHour <= 23
        ? Math.floor(raw.startHour)
        : DEFAULT_WATER_REMINDER.startHour,
    endHour:
      typeof raw.endHour === 'number' && raw.endHour >= 0 && raw.endHour <= 23
        ? Math.floor(raw.endHour)
        : DEFAULT_WATER_REMINDER.endHour,
  };
}

export async function writeWaterReminder(
  patch: Partial<WaterReminderConfig>,
): Promise<WaterReminderConfig> {
  const current = await readWaterReminder();
  const next: WaterReminderConfig = { ...current, ...patch };
  if (next.endHour < next.startHour) {
    next.endHour = next.startHour;
  }
  await db.settings.put({ key: WATER_REMINDER_KEY, value: next });
  return next;
}

export async function addWaterLog(amountMl: number, now: Date = new Date()): Promise<WaterLog> {
  const safeAmount = Math.max(50, Math.min(3000, Math.round(amountMl)));
  const entry: WaterLog = {
    id: createId(),
    dateKey: localDateKey(now),
    amountMl: safeAmount,
    createdAt: now.getTime(),
    source: 'manual',
  };
  await db.waterLogs.put(entry);
  return entry;
}

export async function deleteWaterLog(id: string): Promise<void> {
  await db.waterLogs.delete(id);
}

export async function addBloodPressure(input: {
  systolic: number;
  diastolic: number;
  pulse?: number;
  note?: string;
  measuredAt?: number;
}): Promise<HealthVital> {
  const entry: HealthVital = {
    id: createId(),
    kind: 'blood_pressure',
    measuredAt: input.measuredAt ?? Date.now(),
    systolic: Math.round(input.systolic),
    diastolic: Math.round(input.diastolic),
    pulse: input.pulse !== undefined ? Math.round(input.pulse) : undefined,
    note: input.note?.trim() || undefined,
    source: 'manual',
  };
  await db.healthVitals.put(entry);
  return entry;
}

export async function addBloodSugar(input: {
  glucoseMgDl: number;
  glucoseContext: BloodSugarContext;
  note?: string;
  measuredAt?: number;
}): Promise<HealthVital> {
  const entry: HealthVital = {
    id: createId(),
    kind: 'blood_sugar',
    measuredAt: input.measuredAt ?? Date.now(),
    glucoseMgDl: Math.round(input.glucoseMgDl),
    glucoseContext: input.glucoseContext,
    note: input.note?.trim() || undefined,
    source: 'manual',
  };
  await db.healthVitals.put(entry);
  return entry;
}

export async function addHeartRate(input: {
  bpm: number;
  note?: string;
  measuredAt?: number;
}): Promise<HealthVital> {
  const entry: HealthVital = {
    id: createId(),
    kind: 'heart_rate',
    measuredAt: input.measuredAt ?? Date.now(),
    bpm: Math.round(input.bpm),
    note: input.note?.trim() || undefined,
    source: 'manual',
  };
  await db.healthVitals.put(entry);
  return entry;
}

export async function addWeightLog(input: {
  weightKg: number;
  heightCm?: number | null;
  note?: string;
  measuredAt?: number;
}): Promise<HealthVital> {
  const roundedWeight = Math.round(input.weightKg * 10) / 10;
  const entry: HealthVital = {
    id: createId(),
    kind: 'weight',
    measuredAt: input.measuredAt ?? Date.now(),
    weightKg: roundedWeight,
    note: input.note?.trim() || undefined,
    source: 'manual',
  };
  await db.healthVitals.put(entry);
  await writeHealthProfile({
    weightKg: roundedWeight,
    ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
  });
  return entry;
}

export async function deleteHealthVital(id: string): Promise<void> {
  await db.healthVitals.delete(id);
}

export async function addHealthActivity(input: {
  kind: ActivityKind;
  steps?: number;
  distanceKm?: number;
  durationMin?: number;
  caloriesKcal?: number;
  avgHeartRate?: number;
  note?: string;
  startedAt?: number;
}): Promise<HealthActivity> {
  const startedAt = input.startedAt ?? Date.now();
  const entry: HealthActivity = {
    id: createId(),
    dateKey: localDateKey(new Date(startedAt)),
    kind: input.kind,
    startedAt,
    steps: input.steps !== undefined ? Math.round(input.steps) : undefined,
    distanceKm:
      input.distanceKm !== undefined ? Math.round(input.distanceKm * 100) / 100 : undefined,
    durationMin: input.durationMin !== undefined ? Math.round(input.durationMin) : undefined,
    caloriesKcal: input.caloriesKcal !== undefined ? Math.round(input.caloriesKcal) : undefined,
    avgHeartRate: input.avgHeartRate !== undefined ? Math.round(input.avgHeartRate) : undefined,
    note: input.note?.trim() || undefined,
    source: 'manual',
  };
  await db.healthActivities.put(entry);
  return entry;
}

export async function deleteHealthActivity(id: string): Promise<void> {
  await db.healthActivities.delete(id);
}
