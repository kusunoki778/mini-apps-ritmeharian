import { Capacitor } from '@capacitor/core';
import { useEffect, useRef } from 'react';

import { toast } from '@/components/ui/toast-store';
import {
  buildWaterReminderSlots,
  effectiveWaterTargetMl,
  formatInteger,
  localDateKey,
} from './health-calc';
import { useHealthProfile, useTodayWaterLogs, useWaterReminder } from './useHealth';
import { syncNativeWaterReminders } from './water-reminder-scheduler';

const CHECK_INTERVAL_MS = 30_000;

// Mesin pengingat minum air: di Android menjadwalkan notifikasi lokal berulang,
// di web menampilkan notifikasi ringan dan toast saat slot pengingat tiba.
export function WaterReminderEngine() {
  const reminder = useWaterReminder();
  const profile = useHealthProfile();
  const todayLogs = useTodayWaterLogs();
  const firedRef = useRef<Set<string>>(new Set());

  const target = effectiveWaterTargetMl(profile);
  const totalTodayMl = todayLogs.reduce((sum, item) => sum + item.amountMl, 0);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void syncNativeWaterReminders(reminder, target.targetMl).catch(() => {
      // Abaikan bila izin notifikasi ditolak atau runtime tidak tersedia.
    });
  }, [reminder, target.targetMl]);

  useEffect(() => {
    if (Capacitor.isNativePlatform() || !reminder.enabled) return;

    const check = () => {
      if (totalTodayMl >= target.targetMl) return;
      const now = new Date();
      const dateKey = localDateKey(now);
      const nowMin = now.getHours() * 60 + now.getMinutes();

      for (const slot of buildWaterReminderSlots(reminder)) {
        const slotMin = slot.hour * 60 + slot.minute;
        const slotKey = `${dateKey}:${slot.label}`;
        if (nowMin >= slotMin && nowMin - slotMin <= 1 && !firedRef.current.has(slotKey)) {
          firedRef.current.add(slotKey);
          const remaining = Math.max(0, target.targetMl - totalTodayMl);
          const body = `Sisa target hari ini ${formatInteger(remaining)} ml lagi.`;
          toast(`Waktunya minum air · ${body}`);
          if (
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification('Waktunya minum air', { body, tag: 'nadi-water' });
            } catch {
              // Abaikan bila browser memblokir konstruktor Notification.
            }
          }
        }
      }
    };

    const timer = window.setInterval(check, CHECK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [reminder, target.targetMl, totalTodayMl]);

  return null;
}
