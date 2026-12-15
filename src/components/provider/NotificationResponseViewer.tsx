import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MessageSquareReply, Loader2, User } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useProviderPatients } from '@/hooks/useProviderPatients';
import { computePatientLabels } from '@/lib/patient-display';
import { format } from 'date-fns';

interface NotificationResponse {
  id: string;
  notification_id: string;
  patient_id: string;
  response: string;
  responded_at: string;
}

const NotificationResponseViewer: React.FC = () => {
  const { user } = useAuth();
  const { patients } = useProviderPatients();
  const labels = useMemo(() => computePatientLabels(patients), [patients]);
  const { data: responses = [], isPending: loading, isError, isFetching, refetch } = useQuery({
    queryKey: ['provider-check-in-responses', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)(
        'get_my_notification_responses', { p_limit: 50 }
      );
      if (error) throw error;
      return (data || []) as NotificationResponse[];
    },
    retry: false,
  });

  const getPatientLabel = (patientId: string) =>
    `Patient ${labels[patientId] || '—'}`;

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquareReply className="h-5 w-5" />
          Patient Responses
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Button variant="outline" size="sm" className="mb-3" disabled={isFetching} onClick={() => refetch()}>
          Refresh responses
        </Button>
        {isError ? (
          <p className="text-sm text-destructive">Could not load patient responses. Please refresh to try again.</p>
        ) : responses.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground">
            <MessageSquareReply className="h-10 w-10 mx-auto mb-2 opacity-20" />
            <p className="text-sm">No responses yet.</p>
            <p className="text-xs">Patient responses to interactive notifications will appear here.</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-72 overflow-y-auto">
            {responses.map(response => (
              <div key={response.id} className="p-3 rounded-lg border">
                <div className="flex items-center justify-between mb-1">
                  <span className="flex items-center gap-1 text-sm font-medium">
                    <User className="h-3 w-3" />
                    {getPatientLabel(response.patient_id)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(response.responded_at), 'MMM d, h:mm a')}
                  </span>
                </div>
                <Badge variant="secondary">{response.response}</Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default NotificationResponseViewer;
