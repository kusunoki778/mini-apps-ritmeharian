import { Capacitor } from '@capacitor/core';

export type HealthSourceId = 'local' | 'health-connect';

export interface HealthSyncResult {
  syncedAt: number;
  importedCount: number;
  message: string;
}

export interface HealthSourceStatus {
  id: HealthSourceId;
  label: string;
  connected: boolean;
  available: boolean;
  description: string;
}

// Antarmuka sumber data kesehatan. Tahap 1 memakai penyimpanan lokal (Dexie).
// Tahap 2 akan menyambungkan adaptor Android Health Connect tanpa mengubah lapisan UI.
export function getHealthSourceStatus(): HealthSourceStatus {
  if (Capacitor.isNativePlatform()) {
    return {
      id: 'local',
      label: 'Penyimpanan perangkat',
      connected: true,
      available: true,
      description:
        'Semua catatan tersimpan lokal di perangkat. Integrasi Android Health Connect siap ditambahkan di tahap berikutnya.',
    };
  }

  return {
    id: 'local',
    label: 'Penyimpanan lokal (Web)',
    connected: true,
    available: true,
    description:
      'Data tersimpan offline di browser. Sinkronisasi otomatis smartwatch via Health Connect tersedia di versi APK Android.',
  };
}
