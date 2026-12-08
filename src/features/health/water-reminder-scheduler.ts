import { Capacitor } from '@capacitor/core';
import type { LocalNotificationSchema } from '@capacitor/local-notifications';

import {
  buildWaterReminderSlots,
  formatInteger,
  type WaterReminderConfig,
} from './health-calc';

export const WATER_CHANNEL_ID = 'nadi-water';
export const WATER_EXTRA_KIND = 'nadi-water';
const WATER_ID_BASE = 41_000;

export function buildWaterNotifications(
  config: WaterReminderConfig,
  targetMl: number,
): LocalNotificationSchema[] {
  const slots = buildWaterReminderSlots(config);
  return slots.map((slot, index) => ({
    id: WATER_ID_BASE + index,
    title: 'Waktunya minum air',
    body: `Minum segelas air untuk menjaga target harian ${formatInteger(targetMl)} ml.`,
    channelId: WATER_CHANNEL_ID,
    extra: { kind: WATER_EXTRA_KIND, slot: slot.label },
    schedule: {
      on: { hour: slot.hour, minute: slot.minute },
      repeats: true,
      allowWhileIdle: true,
    },
  }));
}

export async function syncNativeWaterReminders(
  config: WaterReminderConfig,
  targetMl: number,
): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;

  const { LocalNotifications } = await import('@capacitor/local-notifications');

  await LocalNotifications.createChannel({
    id: WATER_CHANNEL_ID,
    name: 'Pengingat Minum Air',
    description: 'Pengingat berkala untuk mencukupi kebutuhan air minum harian.',
    importance: 3,
    vibration: true,
  });

  const pending = await LocalNotifications.getPending();
  const stale = pending.notifications.filter((item) => item.extra?.kind === WATER_EXTRA_KIND);
  if (stale.length > 0) {
    await LocalNotifications.cancel({
      notifications: stale.map((item) => ({ id: item.id })),
    });
  }

  if (!config.enabled) return 0;

  const permission = await LocalNotifications.checkPermissions();
  if (permission.display !== 'granted') {
    const requested = await LocalNotifications.requestPermissions();
    if (requested.display !== 'granted') return 0;
  }

  const notifications = buildWaterNotifications(config, targetMl);
  if (notifications.length > 0) {
    await LocalNotifications.schedule({ notifications });
  }
  return notifications.length;
}
