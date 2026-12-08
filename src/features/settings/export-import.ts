import { z } from 'zod';

import { db } from '@/lib/db/db';
import {
  LOCATION_STORAGE_KEY,
  readLocation,
  writeLocation,
} from '@/features/location/location-storage';
import { THEME_STORAGE_KEY } from './theme';
import { DEFAULT_SETTINGS } from './settings';
import { readSettings, writeSettings } from './settings-repo';
import { WEEK_START_STORAGE_KEY } from './week-start';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

const noteSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  body: z.string(),
  pinned: z.union([z.literal(0), z.literal(1)]),
  createdAt: z.number(),
  updatedAt: z.number(),
});

const eventSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().max(500),
  start: z.number().finite(),
  end: z.number().finite().nullable(),
  allDay: z.boolean(),
  note: z.string().max(5000).optional(),
  repeat: z.enum(['none', 'daily', 'weekly', 'monthly']).optional(),
  reminderMinutes: z.number().int().min(0).max(10080).nullable().optional(),
  reminderSoundId: z.string().max(40).optional(),
  reminderFiredAt: z.number().finite().optional(),
  createdAt: z.number().finite(),
  updatedAt: z.number().finite(),
});

const alarmSchema = z.object({
  id: z.string().min(1).max(128),
  label: z.string().max(200),
  hour: z.number().int().min(0).max(23),
  minute: z.number().int().min(0).max(59),
  days: z.array(z.number().int().min(0).max(6)).max(7),
  enabled: z.boolean(),
  snoozeMinutes: z.number().int().min(0).max(120),
  vibrate: z.boolean().optional(),
  snoozeLimit: z.number().int().min(0).max(20).optional(),
  soundId: z.string().max(40).optional(),
  lastTriggeredAt: z.number().finite().optional(),
  createdAt: z.number().finite().optional(),
});

const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']),
  temperatureUnit: z.enum(['celsius', 'fahrenheit']),
  clockFormat: z.enum(['24h', '12h']),
  weekStart: z.union([z.literal(0), z.literal(1)]),
  idealWeightFormula: z.enum(['devine', 'robinson', 'miller', 'hamwi']).default('devine'),
  alarmSoundId: z.enum(['nadi', 'lembut', 'tegas', 'lonceng', 'denyut', 'fajar']).default('nadi'),
});

const locationSchema = z.object({
  name: z.string().max(200),
  lat: z.number().finite().min(-90).max(90),
  lon: z.number().finite().min(-180).max(180),
  admin1: z.string().max(200).optional(),
  country: z.string().max(200).optional(),
  source: z.enum(['geolocation', 'search', 'default']),
});

const waterLogSchema = z.object({
  id: z.string().min(1).max(128),
  dateKey: z.string().min(8).max(16),
  amountMl: z.number().int().min(1).max(5000),
  createdAt: z.number().finite(),
  source: z.enum(['manual', 'health-connect']).optional(),
});

const healthVitalSchema = z.object({
  id: z.string().min(1).max(128),
  kind: z.enum(['blood_pressure', 'blood_sugar', 'heart_rate', 'weight']),
  measuredAt: z.number().finite(),
  systolic: z.number().finite().optional(),
  diastolic: z.number().finite().optional(),
  pulse: z.number().finite().optional(),
  glucoseMgDl: z.number().finite().optional(),
  glucoseContext: z.enum(['fasting', 'post_meal', 'random']).optional(),
  bpm: z.number().finite().optional(),
  weightKg: z.number().finite().optional(),
  note: z.string().max(500).optional(),
  source: z.enum(['manual', 'health-connect']).optional(),
});

const healthActivitySchema = z.object({
  id: z.string().min(1).max(128),
  dateKey: z.string().min(8).max(16),
  kind: z.enum(['steps', 'walk', 'run', 'workout']),
  startedAt: z.number().finite(),
  steps: z.number().finite().optional(),
  distanceKm: z.number().finite().optional(),
  durationMin: z.number().finite().optional(),
  caloriesKcal: z.number().finite().optional(),
  avgHeartRate: z.number().finite().optional(),
  note: z.string().max(500).optional(),
  source: z.enum(['manual', 'health-connect']).optional(),
});

const exportSchema = z.object({
  app: z.literal('nadi'),
  version: z.literal(1),
  exportedAt: z.string(),
  settings: settingsSchema,
  location: locationSchema,
  notes: z.array(noteSchema).max(5000),
  events: z.array(eventSchema).max(5000),
  alarms: z.array(alarmSchema).max(500),
  waterLogs: z.array(waterLogSchema).max(10000).optional(),
  healthVitals: z.array(healthVitalSchema).max(10000).optional(),
  healthActivities: z.array(healthActivitySchema).max(10000).optional(),
});

export type NadiExport = z.infer<typeof exportSchema>;

export interface ImportSummary {
  notes: number;
  events: number;
  alarms: number;
}

export async function buildExport(): Promise<NadiExport> {
  const [notes, events, alarms, waterLogs, healthVitals, healthActivities, stored] =
    await Promise.all([
      db.notes.toArray(),
      db.events.toArray(),
      db.alarms.toArray(),
      db.waterLogs.toArray(),
      db.healthVitals.toArray(),
      db.healthActivities.toArray(),
      readSettings(),
    ]);

  return {
    app: 'nadi',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: { ...DEFAULT_SETTINGS, ...stored },
    location: readLocation(),
    notes,
    events,
    alarms,
    waterLogs,
    healthVitals,
    healthActivities,
  };
}

export function exportFilename(now: Date = new Date()): string {
  return `nadi-${now.toISOString().slice(0, 10)}.json`;
}

export function downloadExport(data: NadiExport, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function importFromText(text: string): Promise<ImportSummary> {
  if (new Blob([text]).size > MAX_IMPORT_BYTES) {
    throw new Error('Berkas terlalu besar. Batas 5 MB.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Berkas bukan JSON yang valid.');
  }

  const result = exportSchema.safeParse(parsed);
  if (!result.success) {
    throw new Error('Struktur data tidak dikenali atau versinya tidak didukung.');
  }

  const data = result.data;

  await db.transaction(
    'rw',
    [db.notes, db.events, db.alarms, db.waterLogs, db.healthVitals, db.healthActivities, db.settings],
    async () => {
      await Promise.all([
        db.notes.clear(),
        db.events.clear(),
        db.alarms.clear(),
        db.waterLogs.clear(),
        db.healthVitals.clear(),
        db.healthActivities.clear(),
      ]);
      await db.notes.bulkPut(data.notes);
      await db.events.bulkPut(data.events);
      await db.alarms.bulkPut(data.alarms);
      if (data.waterLogs?.length) await db.waterLogs.bulkPut(data.waterLogs);
      if (data.healthVitals?.length) await db.healthVitals.bulkPut(data.healthVitals);
      if (data.healthActivities?.length) await db.healthActivities.bulkPut(data.healthActivities);
      await writeSettings(data.settings);
    },
  );

  writeLocation(data.location);

  return { notes: data.notes.length, events: data.events.length, alarms: data.alarms.length };
}

export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.notes,
      db.events,
      db.alarms,
      db.waterLogs,
      db.healthVitals,
      db.healthActivities,
      db.settings,
      db.cache,
    ],
    async () => {
      await Promise.all([
        db.notes.clear(),
        db.events.clear(),
        db.alarms.clear(),
        db.waterLogs.clear(),
        db.healthVitals.clear(),
        db.healthActivities.clear(),
        db.settings.clear(),
        db.cache.clear(),
      ]);
    },
  );
}

export function clearLocalPreferences(): void {
  try {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    window.localStorage.removeItem(WEEK_START_STORAGE_KEY);
    window.localStorage.removeItem(LOCATION_STORAGE_KEY);
  } catch {
    // Penyimpanan bisa diblokir. Tidak ada yang perlu dibersihkan.
  }
}
