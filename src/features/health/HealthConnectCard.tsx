import { ArrowsClockwise, GearSix, LinkSimple, ShieldCheck } from '@phosphor-icons/react';
import { useCallback, useEffect, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { toast } from '@/components/ui/toast-store';
import { syncHealthConnectNow } from './health-connect-sync';
import {
  checkHealthConnectAvailability,
  nativeHealthConnectSupported,
  openHealthConnectSettings,
  requestHealthConnectPermissions,
  type HealthConnectAvailability,
} from './native-health-connect';
import { useLastHealthSyncAt } from './useHealth';

const LAST_SYNC_FMT = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export function HealthConnectCard() {
  const isNative = nativeHealthConnectSupported();
  const lastSyncAt = useLastHealthSyncAt();
  const [availability, setAvailability] = useState<HealthConnectAvailability | null>(null);
  const [busy, setBusy] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (!isNative) return;
    try {
      const status = await checkHealthConnectAvailability();
      setAvailability(status);
    } catch {
      setAvailability({
        status: 'unavailable',
        granted: false,
        grantedCount: 0,
        totalPermissions: 10,
      });
    }
  }, [isNative]);

  useEffect(() => {
    if (!isNative) return;
    let active = true;
    checkHealthConnectAvailability()
      .then((status) => {
        if (active) setAvailability(status);
      })
      .catch(() => {
        if (active) {
          setAvailability({
            status: 'unavailable',
            granted: false,
            grantedCount: 0,
            totalPermissions: 10,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [isNative]);

  const handleSync = async () => {
    setBusy(true);
    try {
      const summary = await syncHealthConnectNow(7);
      if (summary.importedCount > 0) {
        toast(`Berhasil sinkronisasi ${summary.importedCount} data dari Health Connect.`);
      } else {
        toast('Sinkronisasi selesai. Belum ada data baru dalam 7 hari terakhir.');
      }
      await refreshStatus();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal menyinkronkan Health Connect.');
    } finally {
      setBusy(false);
    }
  };

  const handleConnect = async () => {
    setBusy(true);
    try {
      const result = await requestHealthConnectPermissions();
      await refreshStatus();
      if (result.granted) {
        const summary = await syncHealthConnectNow(7);
        toast(
          summary.importedCount > 0
            ? `Health Connect terhubung · ${summary.importedCount} data disinkronkan.`
            : 'Health Connect terhubung.',
        );
      } else {
        toast('Izin Health Connect belum diberikan.');
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal meminta izin Health Connect.');
    } finally {
      setBusy(false);
    }
  };

  if (!isNative) {
    return (
      <div className="flex items-start gap-3 rounded-card border border-line bg-surface px-4 py-3 text-[13px] text-ink-muted">
        <ShieldCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
        <p>
          <strong className="font-semibold text-ink">Penyimpanan lokal (Web).</strong> Data
          tersimpan offline di browser. Sinkronisasi otomatis smartwatch (Samsung Health, Mi
          Fitness, Wear OS, Google Fit) lewat{' '}
          <strong className="font-semibold text-ink">Android Health Connect</strong> tersedia di
          versi APK Android. Informasi kategori vital &amp; hidrasi bersifat panduan umum, bukan
          nasihat medis.
        </p>
      </div>
    );
  }

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
            <ShieldCheck size={18} weight="duotone" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold">Android Health Connect</h2>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              {availability?.status === 'provider_update_required'
                ? 'Perlu memasang atau memperbarui aplikasi Health Connect di Play Store.'
                : availability?.status === 'unavailable'
                  ? 'Perangkat ini belum mendukung Health Connect. Catatan manual tetap tersimpan lokal.'
                  : availability?.granted
                    ? `Terhubung (${availability.grantedCount}/${availability.totalPermissions} izin aktif). Tarik langkah, olahraga, detak jantung, tensi, gula darah, berat, dan air minum secara lokal.`
                    : 'Hubungkan untuk menarik data otomatis dari Samsung Health, Mi Fitness, Garmin, Wear OS, atau Google Fit.'}
            </p>
            {lastSyncAt ? (
              <p className="mt-1 text-[12px] text-ink-muted">
                Terakhir disinkronkan: {LAST_SYNC_FMT.format(new Date(lastSyncAt))}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availability?.status === 'provider_update_required' ? (
            <Button size="sm" onClick={() => void openHealthConnectSettings()}>
              Pasang Health Connect
            </Button>
          ) : availability?.status === 'available' && availability.granted ? (
            <>
              <Button size="sm" isLoading={busy} onClick={() => void handleSync()}>
                <ArrowsClockwise size={16} aria-hidden="true" />
                Sinkronkan
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void openHealthConnectSettings()}
                aria-label="Pengaturan Health Connect"
              >
                <GearSix size={16} aria-hidden="true" />
                Izin
              </Button>
            </>
          ) : availability?.status === 'available' ? (
            <Button size="sm" isLoading={busy} onClick={() => void handleConnect()}>
              <LinkSimple size={16} aria-hidden="true" />
              Hubungkan
            </Button>
          ) : null}
        </div>
      </div>

      <p className="border-t border-line pt-2.5 text-[12px] text-ink-muted">
        Semua data tetap tersimpan lokal di perangkatmu tanpa server luar. Kategori vital dan
        hidrasi bersifat panduan umum, bukan nasihat medis.
      </p>
    </Card>
  );
}
