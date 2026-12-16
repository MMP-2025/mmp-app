import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import NotificationResponseViewer from './NotificationResponseViewer';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'provider-1' } }),
}));
vi.mock('@/hooks/useProviderPatients', () => ({
  useProviderPatients: () => ({ patients: [{ id: 'patient-1', name: 'Test Patient' }] }),
}));
vi.mock('@/lib/patient-display', () => ({
  computePatientLabels: () => ({ 'patient-1': '1' }),
}));

const savedResponse = {
  id: 'response-1',
  notification_id: 'notification-1',
  patient_id: 'patient-1',
  response: 'Much calmer today',
  responded_at: '2026-12-16T15:00:00Z',
};

function renderViewer() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <NotificationResponseViewer />
    </QueryClientProvider>
  );
}

describe('NotificationResponseViewer', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('retrieves replies through the audited function and displays the actual response', async () => {
    mocks.rpc.mockResolvedValue({ data: [savedResponse], error: null });
    renderViewer();

    expect(await screen.findByText('Much calmer today')).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith('get_my_notification_responses', { p_limit: 50 });
  });

  it('shows retrieval failures and refreshes the audited response list', async () => {
    mocks.rpc
      .mockResolvedValueOnce({ data: null, error: { message: 'Load failed' } })
      .mockResolvedValueOnce({ data: [savedResponse], error: null });
    renderViewer();

    expect(await screen.findByText('Could not load patient responses. Please refresh to try again.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh responses' }));

    expect(await screen.findByText('Much calmer today')).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
  });
});
