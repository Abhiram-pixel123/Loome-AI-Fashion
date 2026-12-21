import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { api, qs } from '../../lib/api';
import { date, dateTime, relative, titleCase } from '../../lib/format';
import { Badge, Modal, Tabs } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Checkbox, Input, Select, Textarea } from '../../components/ui/Field';
import { EmptyState, ErrorState, PageLoader } from '../../components/ui/States';
import { Table, Td } from '../../components/Charts';
import { ProductImage } from '../../components/ProductImage';
import { useToast } from '../../components/ui/Toast';

function useAct() {
  const qc = useQueryClient();
  const toast = useToast();
  return async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); qc.invalidateQueries({ queryKey: ['admin'] }); return true; } catch (e) { toast.error(e); return false; } };
}

function ReasonModal({ title, onSubmit, onClose }: { title: string; onSubmit: (r: string) => void; onClose: () => void }) {
  const [r, setR] = useState('');
  return (
    <Modal open onClose={onClose} title={title}>
      <Textarea label="Reason (recorded in the audit log)" value={r} onChange={(e) => setR(e.target.value)} />
      <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="danger" disabled={r.trim().length < 3} onClick={() => onSubmit(r)}>Confirm</Button></div>
    </Modal>
  );
}

interface U { id: string; name: string; email: string; role: string; status: string; emailVerifiedAt: string | null; lastLoginAt: string | null; createdAt: string }
export function AdminUsers() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const act = useAct();
  const [suspend, setSuspend] = useState<U | null>(null);
  const [activity, setActivity] = useState<U | null>(null);
  const q = useQuery({ queryKey: ['admin', 'users', search, role, page], queryFn: () => api.get<{ items: U[]; total: number; pageSize: number }>(`/admin/users${qs({ q: search, role, page })}`) });
  const act2 = useQuery({ queryKey: ['admin', 'activity', activity?.id], queryFn: () => api.get<{ logins: { id: string; success: boolean; ip: string | null; reason: string | null; createdAt: string }[]; actions: { id: string; action: string; createdAt: string }[]; orders: number }>(`/admin/users/${activity!.id}/activity`), enabled: !!activity });
  return (
    <div>
      <h1 className="mb-6 text-3xl">Users</h1>
      <div className="mb-4 flex flex-wrap gap-3"><Input aria-label="Search users" placeholder="Search name or email" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="w-72" /><Select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className="w-40"><option value="">All roles</option><option value="CUSTOMER">Customers</option><option value="SELLER">Sellers</option><option value="ADMIN">Admins</option></Select></div>
      {q.error ? <ErrorState error={q.error} /> : (
        <Table head={['User', 'Role', 'Status', 'Email', 'Last login', 'Joined', '']} empty={q.data?.items.length === 0}>
          {q.data?.items.map((u) => (
            <tr key={u.id}>
              <Td><p className="font-medium">{u.name}</p><p className="text-xs text-muted">{u.email}</p></Td>
              <Td><Badge>{titleCase(u.role)}</Badge></Td>
              <Td><Badge tone={u.status === 'ACTIVE' ? 'green' : 'red'}>{titleCase(u.status)}</Badge></Td>
              <Td className="text-xs">{u.emailVerifiedAt ? 'Verified' : 'Unverified'}</Td>
              <Td className="text-xs">{u.lastLoginAt ? relative(u.lastLoginAt) : '—'}</Td>
              <Td className="text-xs">{date(u.createdAt)}</Td>
              <Td><div className="flex justify-end gap-3 text-xs"><button className="link" onClick={() => setActivity(u)}>Activity</button>{u.role !== 'ADMIN' && (u.status === 'ACTIVE' ? <button className="text-danger" onClick={() => setSuspend(u)}>Suspend</button> : <button className="link" onClick={() => act(() => api.post(`/admin/users/${u.id}/restore`), 'User restored')}>Restore</button>)}</div></Td>
            </tr>
          ))}
        </Table>
      )}
      {q.data && q.data.total > q.data.pageSize && <div className="mt-4 flex justify-end gap-2"><Button size="sm" variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button><Button size="sm" variant="secondary" disabled={page * q.data.pageSize >= q.data.total} onClick={() => setPage(page + 1)}>Next</Button></div>}
      {suspend && <ReasonModal title={`Suspend ${suspend.name}?`} onClose={() => setSuspend(null)} onSubmit={async (reason) => { if (await act(() => api.post(`/admin/users/${suspend.id}/suspend`, { reason }), 'User suspended and signed out')) setSuspend(null); }} />}
      <Modal open={!!activity} onClose={() => setActivity(null)} title={`Activity · ${activity?.name ?? ''}`} wide>
        {act2.isLoading ? <PageLoader /> : act2.data && (
          <div className="grid gap-6 md:grid-cols-2 text-sm">
            <div><p className="mb-2 font-medium">Recent sign-ins</p><ul className="space-y-1">{act2.data.logins.map((l) => <li key={l.id} className="flex justify-between text-xs"><span className={l.success ? '' : 'text-danger'}>{l.success ? 'Success' : `Failed (${l.reason})`} · {l.ip}</span><span className="text-muted">{dateTime(l.createdAt)}</span></li>)}</ul></div>
            <div><p className="mb-2 font-medium">Actions ({act2.data.orders} orders placed)</p><ul className="space-y-1">{act2.data.actions.map((a) => <li key={a.id} className="flex justify-between text-xs"><span>{titleCase(a.action)}</span><span className="text-muted">{dateTime(a.createdAt)}</span></li>)}</ul></div>
          </div>
        )}
      </Modal>
    </div>
  );
}

interface S { id: string; businessName: string; slug: string; sellerType: string; city: string; status: string; isVerified: boolean; ratingAvg: string; createdAt: string; user: { email: string; name: string }; _count: { products: number; orders: number } }
export function AdminSellers() {
  const [status, setStatus] = useState('');
  const act = useAct();
  const [suspend, setSuspend] = useState<S | null>(null);
  const q = useQuery({ queryKey: ['admin', 'sellers', status], queryFn: () => api.get<{ sellers: S[] }>(`/admin/sellers${qs({ status })}`) });
  return (
    <div>
      <h1 className="mb-4 text-3xl">Sellers</h1>
      <Tabs value={status} onChange={setStatus} tabs={[{ value: '', label: 'All' }, { value: 'APPROVED', label: 'Approved' }, { value: 'PENDING_REVIEW', label: 'Pending' }, { value: 'DRAFT', label: 'Onboarding' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'SUSPENDED', label: 'Suspended' }]} />
      <div className="mt-6">
        {q.isLoading ? <PageLoader /> : (
          <Table head={['Seller', 'Type', 'City', 'Status', 'Products', 'Orders', '']} empty={!q.data?.sellers.length}>
            {q.data?.sellers.map((s) => (
              <tr key={s.id}>
                <Td><p className="font-medium">{s.businessName} {s.isVerified && <Badge tone="green">Verified</Badge>}</p><p className="text-xs text-muted">{s.user.name} · {s.user.email}</p></Td>
                <Td>{titleCase(s.sellerType)}</Td><Td>{s.city}</Td>
                <Td><Badge tone={s.status === 'APPROVED' ? 'green' : s.status === 'PENDING_REVIEW' ? 'amber' : s.status === 'SUSPENDED' || s.status === 'REJECTED' ? 'red' : 'neutral'}>{titleCase(s.status)}</Badge></Td>
                <Td>{s._count.products}</Td><Td>{s._count.orders}</Td>
                <Td><div className="flex justify-end gap-3 text-xs">
                  {s.status === 'APPROVED' && <a href={`/designers/${s.slug}`} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">Profile<ExternalLink className="h-3 w-3" /></a>}
                  {s.status === 'APPROVED' && <button className="link" onClick={() => act(() => api.post(`/admin/sellers/${s.id}/badge`, { verified: !s.isVerified }), s.isVerified ? 'Badge removed' : 'Badge assigned')}>{s.isVerified ? 'Remove badge' : 'Assign badge'}</button>}
                  {s.status === 'SUSPENDED' ? <button className="link" onClick={() => act(() => api.post(`/admin/sellers/${s.id}/restore`), 'Seller restored')}>Restore</button> : <button className="text-danger" onClick={() => setSuspend(s)}>Suspend</button>}
                </div></Td>
              </tr>
            ))}
          </Table>
        )}
      </div>
      {suspend && <ReasonModal title={`Suspend ${suspend.businessName}?`} onClose={() => setSuspend(null)} onSubmit={async (reason) => { if (await act(() => api.post(`/admin/sellers/${suspend.id}/suspend`, { reason }), 'Seller suspended; listings hidden')) setSuspend(null); }} />}
    </div>
  );
}

interface V { id: string; status: string; submittedAt: string; seller: { businessName: string; city: string; state: string; sellerType: string; experienceYears: number } }
interface VD { id: string; status: string; kycDocType: string; kycDocLast4: string; bankAccountName: string; bankAccountLast4: string; bankIfsc: string; submittedAt: string; kycFile: { id: string; mimeType: string; originalName: string } | null; seller: { businessName: string; bio: string | null; specializations: string[]; services: string[]; city: string; state: string; experienceYears: number; sellerType: string; portfolio: { id: string; title: string; imageUrl: string }[]; user: { name: string; email: string; phone: string | null; createdAt: string } } }
export function AdminVerification() {
  const q = useQuery({ queryKey: ['admin', 'verification'], queryFn: () => api.get<{ items: V[] }>('/admin/verification') });
  const [open, setOpen] = useState<string | null>(null);
  const d = useQuery({ queryKey: ['admin', 'verification', open], queryFn: () => api.get<{ verification: VD }>(`/admin/verification/${open}`), enabled: !!open });
  const [checks, setChecks] = useState({ kycOk: false, portfolioOk: false, notes: '' });
  const act = useAct();
  const decide = async (decision: 'APPROVE' | 'REJECT') => { if (await act(() => api.post(`/admin/verification/${open}/decision`, { decision, ...checks, notes: checks.notes || undefined }), decision === 'APPROVE' ? 'Seller approved and badge assigned' : 'Application rejected')) { setOpen(null); setChecks({ kycOk: false, portfolioOk: false, notes: '' }); } };
  return (
    <div>
      <h1 className="text-3xl">Seller verification</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Registration → KYC → portfolio review → admin decision → verified badge.</p>
      {q.isLoading ? <PageLoader /> : !q.data?.items.length ? <EmptyState title="The queue is empty" body="New applications appear here as sellers submit KYC." /> : (
        <Table head={['Business', 'Type', 'Location', 'Experience', 'Submitted', 'Status', '']}>
          {q.data.items.map((v) => <tr key={v.id}><Td className="font-medium">{v.seller.businessName}</Td><Td>{titleCase(v.seller.sellerType)}</Td><Td>{v.seller.city}, {v.seller.state}</Td><Td>{v.seller.experienceYears} yrs</Td><Td>{relative(v.submittedAt)}</Td><Td><Badge tone="amber">{titleCase(v.status)}</Badge></Td><Td><Button size="sm" onClick={() => setOpen(v.id)}>Review</Button></Td></tr>)}
        </Table>
      )}
      <Modal open={!!open} onClose={() => setOpen(null)} title="Review application" wide>
        {d.isLoading || !d.data ? <PageLoader /> : (() => { const v = d.data.verification; return (
          <div className="space-y-5 text-sm">
            <div className="grid gap-4 md:grid-cols-2">
              <div><p className="eyebrow mb-1">Business</p><p className="font-medium">{v.seller.businessName}</p><p className="text-muted">{titleCase(v.seller.sellerType)} · {v.seller.city}, {v.seller.state} · {v.seller.experienceYears} yrs</p><p className="mt-2 text-ink-2">{v.seller.bio}</p><p className="mt-1 text-xs text-muted">{v.seller.specializations.join(', ')}</p></div>
              <div><p className="eyebrow mb-1">Applicant (confidential)</p><p>{v.seller.user.name}</p><p className="text-muted">{v.seller.user.email}{v.seller.user.phone ? ` · ${v.seller.user.phone}` : ''}</p><p className="mt-2">{v.kycDocType} ending <span className="font-mono">{v.kycDocLast4}</span></p><p>Bank: {v.bankAccountName} · ••••{v.bankAccountLast4} · {v.bankIfsc}</p>{v.kycFile && <a href={`/api/uploads/${v.kycFile.id}`} target="_blank" rel="noreferrer" className="link mt-2 inline-flex items-center gap-1">Open KYC document <ExternalLink className="h-3 w-3" /></a>}<p className="mt-1 text-[11px] text-muted">Access to this document is audit-logged.</p></div>
            </div>
            <div><p className="eyebrow mb-2">Portfolio</p><div className="grid grid-cols-4 gap-2">{v.seller.portfolio.map((p) => <div key={p.id}><div className="aspect-[3/4] overflow-hidden rounded-lg"><ProductImage url={p.imageUrl} alt={p.title} /></div><p className="mt-1 truncate text-xs">{p.title}</p></div>)}</div></div>
            <div className="space-y-2 rounded-xl bg-paper-2 p-4">
              <Checkbox label="KYC document is valid and matches the applicant" checked={checks.kycOk} onChange={(e) => setChecks({ ...checks, kycOk: e.target.checked })} />
              <Checkbox label="Portfolio shows genuine, original work" checked={checks.portfolioOk} onChange={(e) => setChecks({ ...checks, portfolioOk: e.target.checked })} />
              <Textarea label="Notes to the seller (required to reject)" value={checks.notes} onChange={(e) => setChecks({ ...checks, notes: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => decide('REJECT')}>Reject</Button><Button onClick={() => decide('APPROVE')} disabled={!checks.kycOk || !checks.portfolioOk}>Approve & assign badge</Button></div>
          </div>
        ); })()}
      </Modal>
    </div>
  );
}
