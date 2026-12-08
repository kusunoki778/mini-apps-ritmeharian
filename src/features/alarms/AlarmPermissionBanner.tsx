import { useCallback, useEffect, useState } from 'react';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/toast-store';
import {
  alarmPermissionState,
  alarmPermissionsComplete,
  alarmPermissionsSupported,
  ensureAlarmPermissions,
  type AlarmPermissions,
} from './alarm-permissions';

// Ajakan izin yang terlihat. Status dicek ulang saat kembali dari Pengaturan Android
// (visibilitychange & focus) agar banner langsung hilang begitu izin diaktifkan.
export function AlarmPermissionBanner() {
  const supported = alarmPermissionsSupported();
  const [state, setState] = useState<AlarmPermissions | null>(null);
  const [asking, setAsking] = useState(false);

  const refresh = useCallback(() => {
    void alarmPermissionState()
      .then((next) => setState(next))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!supported) return;

    let active = true;
    const check = () => {
      void alarmPermissionState()
        .then((next) => {
          if (active) setState(next);
        })
        .catch(() => undefined);
    };

    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [supported]);

  if (!supported || state === null || alarmPermissionsComplete(state)) return null;

  const missing: string[] = [];
  if (!state.notifications) missing.push('notifikasi');
  if (!state.exactAlarm) missing.push('alarm tepat waktu');
  if (!state.fullScreen) missing.push('layar penuh');

  const ask = async () => {
    setAsking(true);
    try {
      const next = await ensureAlarmPermissions();
      setState(next);
      if (alarmPermissionsComplete(next)) {
        toast('Izin alarm sudah aktif.', 'success');
      } else {
        // Jadwalkan cek ulang singkat untuk dialog izin yang baru tertutup.
        window.setTimeout(refresh, 600);
      }
    } catch {
      toast('Izin alarm gagal diminta.', 'error');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="mb-5">
      <Banner
        variant="warning"
        action={
          <Button size="sm" isLoading={asking} onClick={() => void ask()}>
            Izinkan
          </Button>
        }
      >
        {`Izinkan ${missing.join(', ')} agar alarm berbunyi tepat waktu, bahkan saat Nadi tertutup.`}
      </Banner>
    </div>
  );
}
