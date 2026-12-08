import Dexie, { type Table } from 'dexie';

export interface Note {
  id: string;
  title: string;
  body: string;
  pinned: 0 | 1;
  createdAt: number;
  updatedAt: number;
}

export type EventRepeat = 'none' | 'daily' | 'weekly' | 'monthly';

export interface CalendarEvent {
  id: string;
  title: string;
  start: number;
  end: number | null;
  allDay: boolean;
  // Pengulangan agenda. Tidak ada nilai berarti sekali jalan.
  repeat?: EventRepeat;
  note?: string;
  // Pengingat agenda. reminderMinutes = menit sebelum mulai (0 = tepat saat mulai).
  // Tidak ada nilai berarti agenda tidak berbunyi.
  reminderMinutes?: number | null;
  reminderSoundId?: string;
  reminderFiredAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Alarm {
  id: string;
  label: string;
  hour: number;
  minute: number;
  days: number[];
  enabled: boolean;
  snoozeMinutes: number;
  // Bergetar saat berbunyi. Tidak ada nilai berarti bergetar.
  vibrate?: boolean;
  // Batas berapa kali boleh ditunda. 0 berarti tanpa batas.
  snoozeLimit?: number;
  // Nada alarm khusus alarm ini. Tidak ada nilai berarti memakai nada dari pengaturan.
  soundId?: string;
  lastTriggeredAt?: number;
  createdAt?: number;
}

export interface SettingRow {
  key: string;
  value: unknown;
}

export interface CacheEntry<T> {
  key: string;
  fetchedAt: number;
  payload: T;
}

export type HealthDataSource = 'manual' | 'health-connect';

export interface WaterLog {
  id: string;
  dateKey: string;
  amountMl: number;
  createdAt: number;
  source?: HealthDataSource;
}

export type VitalKind = 'blood_pressure' | 'blood_sugar' | 'heart_rate' | 'weight';
export type BloodSugarContext = 'fasting' | 'post_meal' | 'random';

export interface HealthVital {
  id: string;
  kind: VitalKind;
  measuredAt: number;
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  glucoseMgDl?: number;
  glucoseContext?: BloodSugarContext;
  bpm?: number;
  weightKg?: number;
  note?: string;
  source?: HealthDataSource;
}

export type ActivityKind = 'steps' | 'walk' | 'run' | 'workout';

export interface HealthActivity {
  id: string;
  dateKey: string;
  kind: ActivityKind;
  startedAt: number;
  steps?: number;
  distanceKm?: number;
  durationMin?: number;
  caloriesKcal?: number;
  avgHeartRate?: number;
  note?: string;
  source?: HealthDataSource;
}

class NadiDatabase extends Dexie {
  notes!: Table<Note, string>;
  events!: Table<CalendarEvent, string>;
  alarms!: Table<Alarm, string>;
  settings!: Table<SettingRow, string>;
  cache!: Table<CacheEntry<unknown>, string>;
  waterLogs!: Table<WaterLog, string>;
  healthVitals!: Table<HealthVital, string>;
  healthActivities!: Table<HealthActivity, string>;

  constructor() {
    super('nadi');
    this.version(1).stores({
      notes: 'id, pinned, updatedAt',
      events: 'id, start',
      alarms: 'id, enabled',
      settings: 'key',
      cache: 'key',
    });
    this.version(2).stores({
      notes: 'id, pinned, updatedAt',
      events: 'id, start',
      alarms: 'id, enabled',
      settings: 'key',
      cache: 'key',
      waterLogs: 'id, dateKey, createdAt',
      healthVitals: 'id, kind, measuredAt',
      healthActivities: 'id, dateKey, kind, startedAt',
    });
  }
}

export const db = new NadiDatabase();
