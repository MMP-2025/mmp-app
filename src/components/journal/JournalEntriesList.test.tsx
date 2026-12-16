import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import JournalEntriesList from './JournalEntriesList';

const mocks = vi.hoisted(() => ({ showSuccess: vi.fn(), showWarning: vi.fn() }));

vi.mock('@/hooks/useToastService', () => ({
  useToastService: () => ({ showSuccess: mocks.showSuccess, showWarning: mocks.showWarning }),
}));

const entry = {
  id: 'entry-1',
  content: 'A reflection',
  date: new Date('2026-12-15T15:00:00Z'),
  hasPrompt: false,
  wordCount: 2,
  sharedWithProvider: false,
};

describe('JournalEntriesList sharing controls', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('requires explicit confirmation before sharing an individual entry', async () => {
    const onShareEntry = vi.fn().mockResolvedValue(undefined);
    render(<JournalEntriesList journalEntries={[entry]} onShareEntry={onShareEntry} />);

    fireEvent.click(screen.getByRole('button', { name: 'Share with Therapist' }));
    const dialog = screen.getByRole('alertdialog');
    expect(onShareEntry).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Share', exact: true }));

    await waitFor(() => expect(onShareEntry).toHaveBeenCalledWith('entry-1'));
    expect(mocks.showSuccess).toHaveBeenCalledWith('Journal entry shared with your therapist');
  });

  it('requires explicit confirmation before unsharing an individual entry', async () => {
    const onUnshareEntry = vi.fn().mockResolvedValue(undefined);
    render(
      <JournalEntriesList
        journalEntries={[{ ...entry, sharedWithProvider: true }]}
        onUnshareEntry={onUnshareEntry}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Unshare' }));
    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText('Unshare this journal entry?')).toBeInTheDocument();
    expect(onUnshareEntry).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Unshare', exact: true }));

    await waitFor(() => expect(onUnshareEntry).toHaveBeenCalledWith('entry-1'));
    expect(mocks.showSuccess).toHaveBeenCalledWith('Journal entry is private again');
  });

  it('shows a failed unshare without reporting success', async () => {
    const onUnshareEntry = vi.fn().mockRejectedValue(new Error('Could not unshare entry. Please try again.'));
    render(
      <JournalEntriesList
        journalEntries={[{ ...entry, sharedWithProvider: true }]}
        onUnshareEntry={onUnshareEntry}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Unshare' }));
    const dialog = screen.getByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Unshare', exact: true }));

    await waitFor(() => expect(mocks.showWarning).toHaveBeenCalledWith('Could not unshare entry. Please try again.'));
    expect(mocks.showSuccess).not.toHaveBeenCalled();
  });
});
