import { useCallback, useEffect, useState } from 'react';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { batteryExempt, fullAlarmSupported, requestBatteryExemption } from './native-alarm';

// OEM seperti Infinix, Xiaomi, dan Oppo bisa menghentikan layanan latar belakang.
// Pengecualian optimasi baterai membuat alarm lebih tahan saat aplikasi tertutup.
export function AlarmBatteryBanner() {
  const supported = fullAlarmSupported();
  const [exempt, setExempt] = useState<boolean | null>(null);

  const recheck = useCallback(() => {
    void batteryExempt().then((next) => setExempt(next));
  }, []);

  useEffect(() => {
    if (!supported) return;

    let active = true;
    const check = () => {
      void batteryExempt().then((next) => {
        if (active) setExempt(next);
      });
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

  if (!supported || exempt === null || exempt) return null;

  const handleRequest = async () => {
    await requestBatteryExemption();
    // Dialog sistem bersifat transparan, jadi WebView kadang tidak memicu visibilitychange.
    window.setTimeout(recheck, 800);
    window.setTimeout(recheck, 2000);
  };

  return (
    <div className="mb-5">
      <Banner
        variant="warning"
        action={
          <Button size="sm" onClick={() => void handleRequest()}>
            Izinkan
          </Button>
        }
      >
        Izinkan Nadi dikecualikan dari optimasi baterai agar alarm tidak dimatikan sistem saat
        aplikasi tertutup.
      </Banner>
    </div>
  );
}