import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveCheckInResponse } from './check-in-response';

const mocks = vi.hoisted(() => ({ insert: vi.fn(), from: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mocks.from },
}));

describe('saveCheckInResponse', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.from.mockReturnValue({ insert: mocks.insert });
  });

  it('saves the explicit patient reply to the intended notification', async () => {
    mocks.insert.mockResolvedValue({ error: null });

    await saveCheckInResponse('patient-1', 'notification-1', 'Feeling calmer');

    expect(mocks.from).toHaveBeenCalledWith('notification_responses');
    expect(mocks.insert).toHaveBeenCalledWith({
      patient_id: 'patient-1',
      notification_id: 'notification-1',
      response: 'Feeling calmer',
    });
  });

  it('rejects when Supabase does not save the reply', async () => {
    const saveError = { message: 'Insert rejected' };
    mocks.insert.mockResolvedValue({ error: saveError });

    await expect(
      saveCheckInResponse('patient-1', 'notification-1', 'Feeling calmer')
    ).rejects.toEqual(saveError);
  });
});
