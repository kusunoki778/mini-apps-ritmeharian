import { DownloadSimple, X } from '@phosphor-icons/react';
import { useState } from 'react';

import { Banner } from '@/components/ui/Banner';
import { APK_FILE_NAME, isNativeApp } from './apk';
import { readApkBannerDismissed, writeApkBannerDismissed } from './banner-dismissed';
import { useApkAvailability } from './useApkAvailability';

// Tawaran sekali muncul saat membuka web di peramban. Bisa ditolak permanen.
export function ApkInstallBanner() {
  const availability = useApkAvailability();
  const [dismissed, setDismissed] = useState(readApkBannerDismissed);

  if (isNativeApp() || dismissed || availability.status !== 'available') {
    return null;
  }

  return (
    <div>
      <Banner
        action={
          <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
            <a
              href={availability.url}
              download={APK_FILE_NAME}
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-control bg-accent px-4 text-sm font-semibold text-paper shadow-sm transition-colors hover:bg-accent-hover sm:flex-initial"
            >
              <DownloadSimple size={18} aria-hidden="true" />
              Unduh APK
            </a>
            <button
              type="button"
              aria-label="Tutup tawaran unduh"
              onClick={() => {
                writeApkBannerDismissed();
                setDismissed(true);
              }}
              className="flex size-10 shrink-0 items-center justify-center rounded-control text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        }
      >
        Nadi tersedia sebagai aplikasi Android. Pasang APK-nya supaya alarm berbunyi tepat waktu
        saat ponsel tertutup.
      </Banner>
    </div>
  );
}
