import { Capacitor, registerPlugin } from '@capacitor/core';

import type { ActivityKind, BloodSugarContext } from '@/lib/db/db';

export type HealthConnectAvailabilityStatus =
  | 'available'
  | 'provider_update_required'
  | 'unavailable'
  | 'web';

export interface HealthConnectAvailability {
  status: HealthConnectAvailabilityStatus;
  granted: boolean;
  grantedCount: number;
  totalPermissions: number;
}

export interface HealthConnectPermissionResult {
  granted: boolean;
  grantedCount: number;
  totalPermissions: number;
}

export interface HealthConnectSyncPayload {
  syncedAt: number;
  stepsByDay: { dateKey: string; steps: number }[];
  exercises: {
    id: string;
    kind: Extract<ActivityKind, 'walk' | 'run' | 'workout'>;
    startedAt: number;
    dateKey: string;
    durationMin: number;
    note?: string;
  }[];
  heartRates: { id: string; bpm: number; measuredAt: number }[];
  bloodPressures: { id: string; systolic: number; diastolic: number; measuredAt: number }[];
  bloodGlucoses: {
    id: string;
    glucoseMgDl: number;
    glucoseContext: BloodSugarContext;
    measuredAt: number;
  }[];
  weights: { id: string; weightKg: number; measuredAt: number }[];
  latestHeightCm?: number;
  waterLogs: { id: string; amountMl: number; dateKey: string; createdAt: number }[];
}

interface HealthConnectPluginInterface {
  checkAvailability(): Promise<HealthConnectAvailability>;
  requestPermissions(): Promise<HealthConnectPermissionResult>;
  openSettings(): Promise<void>;
  syncRecent(options?: { days?: number }): Promise<HealthConnectSyncPayload>;
}

const HealthConnect = registerPlugin<HealthConnectPluginInterface>('HealthConnect');

export function nativeHealthConnectSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('HealthConnect');
}

export async function checkHealthConnectAvailability(): Promise<HealthConnectAvailability> {
  if (!nativeHealthConnectSupported()) {
    return { status: 'web', granted: false, grantedCount: 0, totalPermissions: 10 };
  }
  return HealthConnect.checkAvailability();
}

export async function requestHealthConnectPermissions(): Promise<HealthConnectPermissionResult> {
  if (!nativeHealthConnectSupported()) {
    return { granted: false, grantedCount: 0, totalPermissions: 10 };
  }
  return HealthConnect.requestPermissions();
}

export async function openHealthConnectSettings(): Promise<void> {
  if (!nativeHealthConnectSupported()) return;
  await HealthConnect.openSettings();
}

export async function fetchHealthConnectRecent(days = 7): Promise<HealthConnectSyncPayload> {
  if (!nativeHealthConnectSupported()) {
    throw new Error('Health Connect hanya tersedia di aplikasi Android.');
  }
  return HealthConnect.syncRecent({ days });
}
