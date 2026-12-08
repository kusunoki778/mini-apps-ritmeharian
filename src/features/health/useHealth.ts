import { useLiveQuery } from 'dexie-react-hooks';

import { db, type HealthActivity, type HealthVital, type VitalKind, type WaterLog } from '@/lib/db/db';
import {
  DEFAULT_HEALTH_PROFILE,
  DEFAULT_WATER_REMINDER,
  localDateKey,
  recentDateKeys,
  type HealthProfile,
  type WaterReminderConfig,
} from './health-calc';
import { readLastHealthSyncAt } from './health-connect-sync';
import { readHealthProfile, readWaterReminder } from './health-repo';

export function useLastHealthSyncAt(): number | null {
  return useLiveQuery(() => readLastHealthSyncAt(), [], null);
}

export function useHealthProfile(): HealthProfile {
  return useLiveQuery(() => readHealthProfile(), [], DEFAULT_HEALTH_PROFILE);
}

export function useWaterReminder(): WaterReminderConfig {
  return useLiveQuery(() => readWaterReminder(), [], DEFAULT_WATER_REMINDER);
}

export function useTodayWaterLogs(dateKey: string = localDateKey()): WaterLog[] {
  return useLiveQuery(
    async () => {
      const items = await db.waterLogs.where('dateKey').equals(dateKey).toArray();
      return items.sort((a, b) => b.createdAt - a.createdAt);
    },
    [dateKey],
    [],
  );
}

export function useRecentWaterTotals(days = 7): { dateKey: string; totalMl: number }[] {
  return useLiveQuery(
    async () => {
      const keys = recentDateKeys(days);
      const firstKey = keys[0] ?? localDateKey();
      const rows = await db.waterLogs.where('dateKey').aboveOrEqual(firstKey).toArray();
      const totals = new Map<string, number>();
      for (const row of rows) {
        totals.set(row.dateKey, (totals.get(row.dateKey) ?? 0) + row.amountMl);
      }
      return keys.map((key) => ({ dateKey: key, totalMl: totals.get(key) ?? 0 }));
    },
    [days],
    [],
  );
}

export function useHealthVitals(kind?: VitalKind, limit = 30): HealthVital[] {
  return useLiveQuery(
    async () => {
      const rows = kind
        ? await db.healthVitals.where('kind').equals(kind).toArray()
        : await db.healthVitals.toArray();
      return rows.sort((a, b) => b.measuredAt - a.measuredAt).slice(0, limit);
    },
    [kind, limit],
    [],
  );
}

export function useRecentActivities(days = 7): HealthActivity[] {
  return useLiveQuery(
    async () => {
      const keys = recentDateKeys(days);
      const firstKey = keys[0] ?? localDateKey();
      const rows = await db.healthActivities.where('dateKey').aboveOrEqual(firstKey).toArray();
      return rows.sort((a, b) => b.startedAt - a.startedAt);
    },
    [days],
    [],
  );
}
