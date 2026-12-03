import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ShieldCheck } from 'lucide-react';

// Admin RPCs enforce admin role + AAL2 server-side and are audited. None of
// them return clinical records (journals, moods, activities).
const rpc = (name: string, args?: Record<string, unknown>) =>
  (supabase.rpc as any)(name, args) as Promise<{ data: any; error: any }>;

interface AdminUser { id: string; name: string; email: string; roles: string[]; created_at: string; has_verified_mfa: boolean }
interface Invitation { id: string; provider_name: string | null; patient_name: string; patient_email: string; status: string; expires_at: string; used_at: string | null; created_at: string }
interface Relationship { id: string; patient_name: string | null; provider_name: string | null; status: string; created_at: string }
interface AuditRow { id: string; actor_name: string | null; action: string; target_name: string | null; metadata: Record<string, unknown>; created_at: string }

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString() : '—');

const AdminDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<Record<string, number> | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [rels, setRels] = useState<Relationship[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [filter, setFilter] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, u, i, r, a] = await Promise.all([
      rpc('admin_security_status'),
      rpc('admin_list_users'),
      rpc('admin_list_invitations'),
      rpc('admin_list_relationships'),
      rpc('admin_list_security_audit', { p_limit: 200 }),
    ]);
    const err = s.error || u.error || i.error || r.error || a.error;
    if (err) toast({ title: 'Could not load admin data', description: err.message, variant: 'destructive' });
    setStatus(s.data ?? null);
    setUsers(u.data ?? []);
    setInvites(i.data ?? []);
    setRels(r.data ?? []);
    setAudit(a.data ?? []);
    setLoading(false);
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const setRole = async (target: AdminUser, role: 'provider' | 'admin', grant: boolean) => {
    const verb = grant ? 'Grant' : 'Revoke';
    if (!window.confirm(`${verb} ${role} access for ${target.name} (${target.email})?`)) return;
    setBusyId(target.id + role);
    const { error } = await rpc('admin_set_role', { p_user_id: target.id, p_role: role, p_grant: grant });
    setBusyId(null);
    if (error) {
      toast({ title: `${verb} failed`, description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: `${role} access ${grant ? 'granted' : 'revoked'}` });
    load();
  };

  const visibleUsers = users.filter((u) =>
    `${u.name} ${u.email}`.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-merriweather flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-primary" /> Administration
            </h1>
            <p className="text-sm text-muted-foreground">
              Signed in as {user?.email}. Clinical records are not available here.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={load} disabled={loading}>Refresh</Button>
            <Button variant="ghost" onClick={logout}>Sign out</Button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : (
          <Tabs defaultValue="security">
            <TabsList className="bg-mental-peach/50 flex-wrap h-auto">
              <TabsTrigger value="security">Security</TabsTrigger>
              <TabsTrigger value="accounts">Accounts</TabsTrigger>
              <TabsTrigger value="invitations">Invitations</TabsTrigger>
              <TabsTrigger value="relationships">Relationships</TabsTrigger>
              <TabsTrigger value="audit">Audit history</TabsTrigger>
            </TabsList>

            <TabsContent value="security">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {status && Object.entries({
                  Admins: status.admins,
                  'Admins without 2-step': status.admins_without_mfa,
                  Providers: status.providers,
                  'Providers without 2-step': status.providers_without_mfa,
                  Patients: status.patients,
                  'Pending invitations': status.pending_invitations,
                  'Active relationships': status.active_relationships,
                }).map(([label, n]) => (
                  <Card key={label}>
                    <CardHeader className="pb-1"><CardTitle className="text-sm font-normal text-muted-foreground">{label}</CardTitle></CardHeader>
                    <CardContent className="text-2xl font-semibold">{n ?? 0}</CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="accounts" className="space-y-3">
              <Input placeholder="Search by name or email" value={filter} onChange={(e) => setFilter(e.target.value)} className="max-w-sm" />
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left">
                    <tr><th className="p-2">Name</th><th className="p-2">Email</th><th className="p-2">Roles</th><th className="p-2">2-step</th><th className="p-2">Actions</th></tr>
                  </thead>
                  <tbody>
                    {visibleUsers.map((u) => {
                      const isProv = u.roles.includes('provider');
                      const isAdm = u.roles.includes('admin');
                      return (
                        <tr key={u.id} className="border-t">
                          <td className="p-2">{u.name}</td>
                          <td className="p-2">{u.email}</td>
                          <td className="p-2 space-x-1">{u.roles.map((r) => <Badge key={r} variant="outline">{r}</Badge>)}</td>
                          <td className="p-2">{u.has_verified_mfa ? 'Yes' : 'No'}</td>
                          <td className="p-2 space-x-2 whitespace-nowrap">
                            <Button size="sm" variant={isProv ? 'outline' : 'default'} disabled={busyId === u.id + 'provider'} onClick={() => setRole(u, 'provider', !isProv)}>
                              {isProv ? 'Revoke provider' : 'Authorize provider'}
                            </Button>
                            <Button size="sm" variant="outline" disabled={busyId === u.id + 'admin' || (isAdm && u.id === user?.id)} onClick={() => setRole(u, 'admin', !isAdm)}>
                              {isAdm ? 'Revoke admin' : 'Make admin'}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            <TabsContent value="invitations">
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left"><tr><th className="p-2">Patient</th><th className="p-2">Email</th><th className="p-2">Provider</th><th className="p-2">Status</th><th className="p-2">Expires</th><th className="p-2">Used</th></tr></thead>
                  <tbody>
                    {invites.map((i) => (
                      <tr key={i.id} className="border-t">
                        <td className="p-2">{i.patient_name}</td><td className="p-2">{i.patient_email}</td><td className="p-2">{i.provider_name ?? '—'}</td>
                        <td className="p-2"><Badge variant="outline">{i.status}</Badge></td><td className="p-2">{fmt(i.expires_at)}</td><td className="p-2">{fmt(i.used_at)}</td>
                      </tr>
                    ))}
                    {invites.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={6}>No invitations.</td></tr>}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            <TabsContent value="relationships">
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left"><tr><th className="p-2">Patient</th><th className="p-2">Provider</th><th className="p-2">Status</th><th className="p-2">Since</th></tr></thead>
                  <tbody>
                    {rels.map((r) => (
                      <tr key={r.id} className="border-t">
                        <td className="p-2">{r.patient_name ?? '—'}</td><td className="p-2">{r.provider_name ?? '—'}</td>
                        <td className="p-2"><Badge variant="outline">{r.status}</Badge></td><td className="p-2">{fmt(r.created_at)}</td>
                      </tr>
                    ))}
                    {rels.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={4}>No relationships.</td></tr>}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            <TabsContent value="audit">
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50 text-left"><tr><th className="p-2">When</th><th className="p-2">Who</th><th className="p-2">Action</th><th className="p-2">Account</th><th className="p-2">Details</th></tr></thead>
                  <tbody>
                    {audit.map((a) => (
                      <tr key={a.id} className="border-t">
                        <td className="p-2 whitespace-nowrap">{fmt(a.created_at)}</td><td className="p-2">{a.actor_name ?? '—'}</td><td className="p-2">{a.action}</td>
                        <td className="p-2">{a.target_name ?? '—'}</td><td className="p-2 font-mono text-xs">{Object.keys(a.metadata ?? {}).length ? JSON.stringify(a.metadata) : ''}</td>
                      </tr>
                    ))}
                    {audit.length === 0 && <tr><td className="p-4 text-muted-foreground" colSpan={5}>No entries yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
