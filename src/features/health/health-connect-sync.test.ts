import { beforeEach, describe, expect, it } from 'vitest';

import { db } from '@/lib/db/db';
import { importHealthConnectPayload, readLastHealthSyncAt } from './health-connect-sync';
import { addWaterLog, readHealthProfile } from './health-repo';
import type { HealthConnectSyncPayload } from './native-health-connect';

describe('health-connect-sync', () => {
  beforeEach(async () => {
    await Promise.all([
      db.waterLogs.clear(),
      db.healthVitals.clear(),
      db.healthActivities.clear(),
      db.settings.clear(),
    ]);
  });

  it('mengimpor data Health Connect tanpa menduplikasi saat sync ulang dan menjaga data manual', async () => {
    await addWaterLog(250, new Date('2026-12-08T08:00:00'));

    const payload: HealthConnectSyncPayload = {
      syncedAt: 1_765_200_000_000,
      stepsByDay: [{ dateKey: '2026-12-08', steps: 6420 }],
      exercises: [
        {
          id: 'ex-1',
          kind: 'run',
          startedAt: 1_765_180_000_000,
          dateKey: '2026-12-08',
          durationMin: 28,
          note: 'Lari pagi',
        },
      ],
      heartRates: [{ id: 'hr-1', bpm: 71, measuredAt: 1_765_185_000_000 }],
      bloodPressures: [
        { id: 'bp-1', systolic: 118, diastolic: 76, measuredAt: 1_765_186_000_000 },
      ],
      bloodGlucoses: [
        {
          id: 'bg-1',
          glucoseMgDl: 92,
          glucoseContext: 'fasting',
          measuredAt: 1_765_187_000_000,
        },
      ],
      weights: [{ id: 'wt-1', weightKg: 64.3, measuredAt: 1_765_188_000_000 }],
      latestHeightCm: 171.2,
      waterLogs: [
        { id: 'w-1', amountMl: 300, dateKey: '2026-12-08', createdAt: 1_765_189_000_000 },
      ],
    };

    const first = await importHealthConnectPayload(payload);
    expect(first.importedCount).toBe(7);

    // Sinkronisasi ulang dengan data yang sama tidak boleh membuat duplikat.
    await importHealthConnectPayload({
      ...payload,
      stepsByDay: [{ dateKey: '2026-12-08', steps: 7100 }],
    });

    const [activities, vitals, waterLogs, profile, lastSync] = await Promise.all([
      db.healthActivities.toArray(),
      db.healthVitals.toArray(),
      db.waterLogs.toArray(),
      readHealthProfile(),
      readLastHealthSyncAt(),
    ]);

    expect(activities).toHaveLength(2);
    expect(activities.find((a) => a.id === 'hc:steps:2026-12-08')?.steps).toBe(7100);
    expect(vitals).toHaveLength(4);
    expect(waterLogs).toHaveLength(2); // 1 manual + 1 Health Connect
    expect(profile.weightKg).toBe(64.3);
    expect(profile.heightCm).toBe(171.2);
    expect(lastSync).toBe(1_765_200_000_000);
  });
});
