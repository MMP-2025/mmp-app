import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface SharedJournalEntry {
  id: string;
  content: string;
  title: string | null;
  createdAt: Date;
  sharedAt: Date | null;
  prompted: boolean;
}

export function useSharedPatientJournal(patientId: string | undefined) {
  const [entries, setEntries] = useState<SharedJournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!patientId) {
      setEntries([]);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      const { data, error } = await (supabase.rpc as any)(
        'get_shared_patient_journal',
        { p_patient_id: patientId }
      );

      if (cancelled) return;
      if (error) {
        setError(error.message);
        setEntries([]);
      } else {
        setEntries(
          (data || []).map((e: any) => ({
            id: e.id,
            content: e.content,
            title: e.title,
            createdAt: new Date(e.created_at),
            sharedAt: e.shared_at ? new Date(e.shared_at) : null,
            prompted: !!e.prompt_id,
          }))
        );
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [patientId, retryCount]);

  return { entries, loading, error, retry: () => setRetryCount(count => count + 1) };
}