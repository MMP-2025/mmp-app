import { supabase } from '@/integrations/supabase/client';

export async function saveCheckInResponse(patientId: string, notificationId: string, response: string) {
  const { error } = await supabase.from('notification_responses').insert({
    notification_id: notificationId,
    patient_id: patientId,
    response,
  });
  if (error) throw error;
}
