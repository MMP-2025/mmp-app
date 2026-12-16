import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProviderQuestionCard from './ProviderQuestionCard';

const mocks = vi.hoisted(() => ({
  notifications: [] as any[],
  rows: [] as any[],
  responseError: null as any,
  from: vi.fn(),
  save: vi.fn(),
  markAsRead: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/hooks/usePatientNotifications', () => ({
  usePatientNotifications: () => ({
    notifications: mocks.notifications,
    loading: false,
    unreadCount: 0,
    markAsRead: mocks.markAsRead,
  }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'patient-1' }, isGuest: false }),
}));
vi.mock('@/lib/check-in-response', () => ({ saveCheckInResponse: mocks.save }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));

function renderCard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ProviderQuestionCard />
    </QueryClientProvider>
  );
}

describe('ProviderQuestionCard check-in responses', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.rows = [];
    mocks.responseError = null;
    mocks.notifications = [{
      id: 'notification-1',
      status: 'read',
      message: 'How are you feeling today?',
      action_option_1: 'Better',
      action_option_2: 'Same',
    }];
    mocks.markAsRead.mockResolvedValue(undefined);
    mocks.from.mockImplementation(() => {
      const query: any = {
        select: vi.fn(),
        eq: vi.fn(),
        in: vi.fn(),
      };
      query.select.mockReturnValue(query);
      query.eq.mockReturnValue(query);
      query.in.mockImplementation(async () => ({ data: mocks.rows, error: mocks.responseError }));
      return query;
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('keeps a read notification unanswered when no patient reply exists', async () => {
    renderCard();

    expect(await screen.findByText('Your Provider Asks')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Better' })).toBeEnabled();
    expect(screen.queryByText('You responded to this')).not.toBeInTheDocument();
    expect(mocks.markAsRead).not.toHaveBeenCalled();
    expect(mocks.save).not.toHaveBeenCalled();
  });

  it('marks the check-in answered only after the reply save succeeds', async () => {
    let finishSave!: () => void;
    mocks.save.mockImplementation(() => new Promise<void>(resolve => { finishSave = resolve; }));
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: 'Better' }));
    expect(screen.queryByText('You responded to this')).not.toBeInTheDocument();
    expect(mocks.save).toHaveBeenCalledWith('patient-1', 'notification-1', 'Better');

    mocks.rows = [{ notification_id: 'notification-1', response: 'Better' }];
    finishSave();

    expect(await screen.findByText('You responded to this')).toBeInTheDocument();
    expect(mocks.markAsRead).toHaveBeenCalledWith('notification-1');
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Response sent' }));
  });

  it('shows a save failure without success, read, or answered state', async () => {
    mocks.save.mockRejectedValue(new Error('Save failed'));
    renderCard();

    fireEvent.click(await screen.findByRole('button', { name: 'Better' }));

    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Error',
      variant: 'destructive',
    })));
    expect(mocks.toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: 'Response sent' }));
    expect(mocks.markAsRead).not.toHaveBeenCalled();
    expect(screen.queryByText('You responded to this')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Better' })).toBeEnabled();
  });
});
