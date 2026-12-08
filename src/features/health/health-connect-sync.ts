import {
  db,
  type HealthActivity,
  type HealthVital,
  type WaterLog,
} from '@/lib/db/db';
import { writeHealthProfile } from './health-repo';
import {
  fetchHealthConnectRecent,
  type HealthConnectSyncPayload,
} from './native-health-connect';

export const HEALTH_LAST_SYNC_KEY = 'health.lastSyncAt';

export interface HealthConnectImportSummary {
  syncedAt: number;
  importedCount: number;
  activitiesCount: number;
  vitalsCount: number;
  waterCount: number;
}

function dayNoonTimestamp(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0).getTime();
}

// Memasukkan data dari Android Health Connect ke Dexie menggunakan ID deterministik
// agar sinkronisasi ulang tidak membuat duplikat dan tidak menimpa catatan manual user.
export async function importHealthConnectPayload(
  payload: HealthConnectSyncPayload,
): Promise<HealthConnectImportSummary> {
  const activities: HealthActivity[] = [];
  const vitals: HealthVital[] = [];
  const waterLogs: WaterLog[] = [];

  for (const row of payload.stepsByDay ?? []) {
    if (!row.dateKey || !Number.isFinite(row.steps) || row.steps <= 0) continue;
    activities.push({
      id: `hc:steps:${row.dateKey}`,
      dateKey: row.dateKey,
      kind: 'steps',
      startedAt: dayNoonTimestamp(row.dateKey),
      steps: Math.round(row.steps),
      note: 'Sinkronisasi Health Connect',
      source: 'health-connect',
    });
  }

  for (const ex of payload.exercises ?? []) {
    if (!ex.id || !ex.dateKey) continue;
    activities.push({
      id: `hc:ex:${ex.id}`,
      dateKey: ex.dateKey,
      kind: ex.kind,
      startedAt: ex.startedAt,
      durationMin: Math.max(1, Math.round(ex.durationMin)),
      note: ex.note || 'Health Connect',
      source: 'health-connect',
    });
  }

  for (const hr of payload.heartRates ?? []) {
    if (!hr.id || !Number.isFinite(hr.bpm) || hr.bpm <= 0) continue;
    vitals.push({
      id: `hc:hr:${hr.id}`,
      kind: 'heart_rate',
      measuredAt: hr.measuredAt,
      bpm: Math.round(hr.bpm),
      source: 'health-connect',
    });
  }

  for (const bp of payload.bloodPressures ?? []) {
    if (!bp.id || !Number.isFinite(bp.systolic) || !Number.isFinite(bp.diastolic)) continue;
    vitals.push({
      id: `hc:bp:${bp.id}`,
      kind: 'blood_pressure',
      measuredAt: bp.measuredAt,
      systolic: Math.round(bp.systolic),
      diastolic: Math.round(bp.diastolic),
      source: 'health-connect',
    });
  }

  for (const bg of payload.bloodGlucoses ?? []) {
    if (!bg.id || !Number.isFinite(bg.glucoseMgDl) || bg.glucoseMgDl <= 0) continue;
    vitals.push({
      id: `hc:bg:${bg.id}`,
      kind: 'blood_sugar',
      measuredAt: bg.measuredAt,
      glucoseMgDl: Math.round(bg.glucoseMgDl),
      glucoseContext: bg.glucoseContext,
      source: 'health-connect',
    });
  }

  let latestWeight: { measuredAt: number; weightKg: number } | null = null;
  for (const wt of payload.weights ?? []) {
    if (!wt.id || !Number.isFinite(wt.weightKg) || wt.weightKg <= 0) continue;
    const rounded = Math.round(wt.weightKg * 10) / 10;
    vitals.push({
      id: `hc:wt:${wt.id}`,
      kind: 'weight',
      measuredAt: wt.measuredAt,
      weightKg: rounded,
      source: 'health-connect',
    });
    if (!latestWeight || wt.measuredAt > latestWeight.measuredAt) {
      latestWeight = { measuredAt: wt.measuredAt, weightKg: rounded };
    }
  }

  for (const water of payload.waterLogs ?? []) {
    if (!water.id || !Number.isFinite(water.amountMl) || water.amountMl <= 0) continue;
    waterLogs.push({
      id: `hc:water:${water.id}`,
      dateKey: water.dateKey,
      amountMl: Math.round(water.amountMl),
      createdAt: water.createdAt,
      source: 'health-connect',
    });
  }

  await db.transaction(
    'rw',
    [db.healthActivities, db.healthVitals, db.waterLogs, db.settings],
    async () => {
      if (activities.length > 0) await db.healthActivities.bulkPut(activities);
      if (vitals.length > 0) await db.healthVitals.bulkPut(vitals);
      if (waterLogs.length > 0) await db.waterLogs.bulkPut(waterLogs);
      await db.settings.put({ key: HEALTH_LAST_SYNC_KEY, value: payload.syncedAt });
    },
  );

  const profilePatch: { weightKg?: number; heightCm?: number } = {};
  if (latestWeight) profilePatch.weightKg = latestWeight.weightKg;
  if (
    typeof payload.latestHeightCm === 'number' &&
    Number.isFinite(payload.latestHeightCm) &&
    payload.latestHeightCm >= 30 &&
    payload.latestHeightCm <= 250
  ) {
    profilePatch.heightCm = Math.round(payload.latestHeightCm * 10) / 10;
  }
  if (Object.keys(profilePatch).length > 0) {
    await writeHealthProfile(profilePatch);
  }

  return {
    syncedAt: payload.syncedAt,
    importedCount: activities.length + vitals.length + waterLogs.length,
    activitiesCount: activities.length,
    vitalsCount: vitals.length,
    waterCount: waterLogs.length,
  };
}

export async function syncHealthConnectNow(days = 7): Promise<HealthConnectImportSummary> {
  const payload = await fetchHealthConnectRecent(days);
  return importHealthConnectPayload(payload);
}

export async function readLastHealthSyncAt(): Promise<number | null> {
  const row = await db.settings.get(HEALTH_LAST_SYNC_KEY);
  return typeof row?.value === 'number' && Number.isFinite(row.value) ? row.value : null;
}
