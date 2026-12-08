import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import { db } from '@/lib/db/db';
import { renderWithProviders } from '@/test/render';
import HealthPage from './HealthPage';

function renderPage(initialEntry = '/kesehatan') {
  return renderWithProviders(
    <MemoryRouter initialEntries={[initialEntry]}>
      <HealthPage />
    </MemoryRouter>,
  );
}

describe('HealthPage', () => {
  beforeEach(async () => {
    await Promise.all([
      db.waterLogs.clear(),
      db.healthVitals.clear(),
      db.healthActivities.clear(),
      db.settings.clear(),
    ]);
  });

  it('menampilkan ringkasan kesehatan dan mencatat air minum cepat', async () => {
    const user = userEvent.setup();
    renderPage('/kesehatan?tab=air');

    expect(screen.getByText('Berapa air minum yang bagus?')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '+250 ml' }));
    const matches = await screen.findAllByText('250 ml');
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it('mencatat tekanan darah dan menampilkan status klasifikasi', async () => {
    const user = userEvent.setup();
    renderPage('/kesehatan?tab=vital');

    await user.type(screen.getByLabelText('Sistolik'), '118');
    await user.type(screen.getByLabelText('Diastolik'), '76');
    await user.click(screen.getByRole('button', { name: 'Catat tekanan darah' }));

    expect(await screen.findByText('Normal')).toBeInTheDocument();
  });

  it('menampilkan kalkulator BMI & tumbuh kembang di tab Tubuh & BMI', async () => {
    renderPage('/kesehatan?tab=tubuh');

    expect(screen.getByText('Kalkulator BMI & Tumbuh Kembang')).toBeInTheDocument();
    expect(screen.getByLabelText('Umur (tahun)')).toBeInTheDocument();
  });
});
