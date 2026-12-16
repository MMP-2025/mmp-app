import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProviderPatientDetailPage from './ProviderPatientDetailPage';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@/hooks/useProviderPatients', () => ({
  useProviderPatients: () => ({
    patients: [{ id: 'patient-1', name: 'Test Patient' }],
    loading: false,
  }),
}));
vi.mock('@/lib/patient-display', () => ({
  computePatientLabels: () => ({ 'patient-1': '1' }),
}));
vi.mock('@/components/provider/patients/EndRelationshipButton', () => ({
  default: () => null,
}));
vi.mock('@/components/ui/animated', () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/provider/patients/patient-1']}>
      <Routes>
        <Route path="/provider/patients/:id" element={<ProviderPatientDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProviderPatientDetailPage shared journal retrieval', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('shows a retrieval error and retries through the existing secure function', async () => {
    mocks.rpc
      .mockResolvedValueOnce({ data: null, error: { message: 'Retrieval failed' } })
      .mockResolvedValueOnce({
        data: [{
          id: 'entry-1',
          content: 'A reflection the patient chose to share',
          title: 'Shared reflection',
          prompt_id: null,
          created_at: '2026-12-15T15:00:00Z',
          shared_at: '2026-12-16T15:00:00Z',
        }],
        error: null,
      });
    renderPage();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load shared reflections. Please try again.');
    expect(screen.queryByText("This patient hasn't shared any journal reflections yet.")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('A reflection the patient chose to share')).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    expect(mocks.rpc).toHaveBeenNthCalledWith(1, 'get_shared_patient_journal', { p_patient_id: 'patient-1' });
    expect(mocks.rpc).toHaveBeenNthCalledWith(2, 'get_shared_patient_journal', { p_patient_id: 'patient-1' });
  });

  it('shows the empty state only after a successful empty retrieval', async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    renderPage();

    expect(await screen.findByText("This patient hasn't shared any journal reflections yet.")).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith('get_shared_patient_journal', { p_patient_id: 'patient-1' });
  });
});
