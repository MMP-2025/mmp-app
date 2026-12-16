import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useJournalEntries } from './useJournalEntries';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  fetchEq: vi.fn(),
  order: vi.fn(),
  update: vi.fn(),
  single: vi.fn(),
  auth: { user: { id: 'patient-1' }, isGuest: false },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mocks.from } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mocks.auth,
}));

const databaseEntry = {
  id: 'entry-1',
  content: 'A private reflection',
  title: 'A private reflection',
  prompt_id: null,
  created_at: '2026-12-15T15:00:00Z',
  shared_with_provider: true,
  shared_at: '2026-12-16T15:00:00Z',
};

describe('useJournalEntries sharing', () => {
  let firstUpdateEq: ReturnType<typeof vi.fn>;
  let secondUpdateEq: ReturnType<typeof vi.fn>;

  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.order.mockResolvedValue({ data: [databaseEntry], error: null });
    mocks.fetchEq.mockReturnValue({ order: mocks.order });
    mocks.select.mockReturnValue({ eq: mocks.fetchEq });
    secondUpdateEq = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({ single: mocks.single }),
    });
    firstUpdateEq = vi.fn().mockReturnValue({ eq: secondUpdateEq });
    mocks.update.mockReturnValue({ eq: firstUpdateEq });
    mocks.from.mockReturnValue({ select: mocks.select, update: mocks.update });
  });

  it('unshares only the chosen entry owned by the signed-in patient', async () => {
    mocks.single.mockResolvedValue({
      data: { ...databaseEntry, shared_with_provider: false, shared_at: null },
      error: null,
    });
    const { result } = renderHook(() => useJournalEntries());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.unshareJournalEntry('entry-1'));

    expect(mocks.update).toHaveBeenCalledWith({ shared_with_provider: false });
    expect(firstUpdateEq).toHaveBeenCalledWith('id', 'entry-1');
    expect(secondUpdateEq).toHaveBeenCalledWith('user_id', 'patient-1');
    expect(result.current.journalEntries[0].sharedWithProvider).toBe(false);
    expect(result.current.journalEntries[0].sharedAt).toBeUndefined();
  });

  it('keeps the entry shared when Supabase rejects the unshare update', async () => {
    mocks.single.mockResolvedValue({ data: null, error: { message: 'Update rejected' } });
    const { result } = renderHook(() => useJournalEntries());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await expect(result.current.unshareJournalEntry('entry-1')).rejects.toEqual({ message: 'Update rejected' });
    });
    expect(result.current.journalEntries[0].sharedWithProvider).toBe(true);
  });

  it('shares only the chosen entry owned by the signed-in patient', async () => {
    mocks.order.mockResolvedValue({
      data: [{ ...databaseEntry, shared_with_provider: false, shared_at: null }],
      error: null,
    });
    mocks.single.mockResolvedValue({ data: databaseEntry, error: null });
    const { result } = renderHook(() => useJournalEntries());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(() => result.current.shareJournalEntry('entry-1'));

    expect(mocks.update).toHaveBeenCalledWith({ shared_with_provider: true });
    expect(firstUpdateEq).toHaveBeenCalledWith('id', 'entry-1');
    expect(secondUpdateEq).toHaveBeenCalledWith('user_id', 'patient-1');
    expect(result.current.journalEntries[0].sharedWithProvider).toBe(true);
  });
});
