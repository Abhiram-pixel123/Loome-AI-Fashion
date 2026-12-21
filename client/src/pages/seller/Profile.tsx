import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, Trash2, Upload } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { date, titleCase } from '../../lib/format';
import { useSellerMe } from './shared';
import { Badge } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Field';
import { PageLoader } from '../../components/ui/States';
import { Card } from '../../components/Charts';
import { ProductImage } from '../../components/ProductImage';
import { useToast } from '../../components/ui/Toast';
import { VerificationBanner } from './Overview';

export default function SellerProfile() {
  const me = useSellerMe();
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [kyc, setKyc] = useState({ kycDocType: 'PAN', kycDocNumber: '', kycFileId: '', fileName: '', bankAccountName: '', bankAccountNumber: '', bankIfsc: '' });
  const [kycErrors, setKycErrors] = useState<Record<string, string>>({});
  const [pTitle, setPTitle] = useState('');

  useEffect(() => {
    const s = me.data?.seller;
    if (!s) return;
    setF({ businessName: s.businessName, sellerType: s.sellerType, tagline: s.tagline ?? '', bio: s.bio ?? '', specializations: s.specializations.join(', '), services: s.services.join(', '), city: s.city, state: s.state ?? '', experienceYears: String(s.experienceYears), startingPrice: String(s.startingPrice / 100), pricingInfo: s.pricingInfo ?? '', contactPhone: s.contactPhone ?? '' });
  }, [me.data]);

  if (me.isLoading || !f.businessName) return <PageLoader />;
  const { seller, verification } = me.data!;
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const refresh = () => qc.invalidateQueries({ queryKey: ['seller', 'me'] });

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault(); setErrors({});
    try {
      await api.put('/seller/profile', { ...f, specializations: f.specializations.split(',').map((s) => s.trim()).filter(Boolean), services: f.services.split(',').map((s) => s.trim()).filter(Boolean), experienceYears: Number(f.experienceYears), startingPrice: Number(f.startingPrice), contactPhone: f.contactPhone || undefined, tagline: f.tagline || undefined, pricingInfo: f.pricingInfo || undefined });
      toast.success('Profile saved'); refresh();
    } catch (err) { if (err instanceof ApiError && err.details) setErrors(err.details as Record<string, string>); else toast.error(err); }
  };
  const addPortfolio = async (file?: File) => {
    if (!file) return;
    try { const up = await api.upload('PORTFOLIO', file); await api.post('/seller/portfolio', { title: pTitle || file.name.replace(/\.\w+$/, ''), imageUrl: up.url }); setPTitle(''); toast.success('Added to portfolio'); refresh(); } catch (e) { toast.error(e); }
  };
  const uploadKyc = async (file?: File) => {
    if (!file) return;
    try { const up = await api.upload('KYC', file); setKyc({ ...kyc, kycFileId: up.id, fileName: file.name }); } catch (e) { toast.error(e); }
  };
  const submitKyc = async (e: React.FormEvent) => {
    e.preventDefault(); setKycErrors({});
    try { const { fileName: _f, ...body } = kyc; await api.post('/seller/verification', body); toast.success('Submitted for review'); refresh(); }
    catch (err) { if (err instanceof ApiError && err.details) setKycErrors(err.details as Record<string, string>); else toast.error(err); }
  };
  const canSubmit = ['DRAFT', 'REJECTED'].includes(seller.status);

  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Business profile</h1>
      <VerificationBanner status={seller.status} notes={verification?.reviewNotes} />
      <form onSubmit={saveProfile}>
        <Card title="Public profile" action={<Button size="sm">Save profile</Button>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Business name" value={f.businessName} onChange={set('businessName')} error={errors.businessName} />
            <Select label="Category" value={f.sellerType} onChange={set('sellerType')}>{['DESIGNER', 'TAILOR', 'BOUTIQUE', 'CREATOR'].map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}</Select>
            <Input className="sm:col-span-2" label="Tagline" value={f.tagline} onChange={set('tagline')} />
            <Textarea className="sm:col-span-2" label="About your studio" value={f.bio} onChange={set('bio')} error={errors.bio} rows={4} />
            <Input label="Specializations (comma separated)" value={f.specializations} onChange={set('specializations')} hint="e.g. bridal, chikankari, handloom" />
            <Input label="Services (comma separated)" value={f.services} onChange={set('services')} />
            <Input label="City" value={f.city} onChange={set('city')} error={errors.city} />
            <Input label="State" value={f.state} onChange={set('state')} error={errors.state} />
            <Input label="Years of experience" type="number" value={f.experienceYears} onChange={set('experienceYears')} />
            <Input label="Starting price (₹)" type="number" value={f.startingPrice} onChange={set('startingPrice')} />
            <Input label="Contact phone (private)" value={f.contactPhone} onChange={set('contactPhone')} error={errors.contactPhone} />
            <Input label="Pricing information" value={f.pricingInfo} onChange={set('pricingInfo')} />
          </div>
        </Card>
      </form>

      <Card title="Portfolio">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {seller.portfolio.map((p) => (
            <figure key={p.id} className="relative">
              <div className="aspect-[3/4] overflow-hidden rounded-xl"><ProductImage url={p.imageUrl} alt={p.title} /></div>
              <figcaption className="mt-1 truncate text-xs">{p.title}</figcaption>
              <button onClick={async () => { await api.del(`/seller/portfolio/${p.id}`); refresh(); }} className="absolute right-1 top-1 rounded-full bg-white/90 p-1" aria-label={`Remove ${p.title}`}><Trash2 className="h-3 w-3" /></button>
            </figure>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <Input label="Title for next image" value={pTitle} onChange={(e) => setPTitle(e.target.value)} className="w-60" />
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-ink/15 bg-white px-5 text-sm hover:border-ink/40"><Upload className="h-4 w-4" />Upload image<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => addPortfolio(e.target.files?.[0])} /></label>
        </div>
      </Card>

      <div id="verification">
        <Card title="Verification (KYC)" action={verification && <Badge tone={verification.status === 'APPROVED' ? 'green' : verification.status === 'REJECTED' ? 'red' : 'amber'}>{titleCase(verification.status)}</Badge>}>
          {verification && !canSubmit ? (
            <div className="text-sm">
              <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-sage" />Submitted {date(verification.submittedAt)}{verification.reviewedAt && ` · reviewed ${date(verification.reviewedAt)}`}</p>
              <p className="mt-2 text-muted">{verification.kycDocType} ending {verification.kycDocLast4} · Bank account ending {verification.bankAccountLast4} ({verification.bankIfsc})</p>
              <p className="mt-2 text-xs text-muted">Only the last four characters are stored. Your document file is private and visible only to you and LOOME reviewers; every access is logged.</p>
            </div>
          ) : (
            <form onSubmit={submitKyc} className="grid gap-4 sm:grid-cols-2" noValidate>
              {verification?.status === 'REJECTED' && <p className="rounded-xl bg-danger/5 p-3 text-sm text-danger sm:col-span-2">Reviewer note: {verification.reviewNotes}</p>}
              <Select label="Document type" value={kyc.kycDocType} onChange={(e) => setKyc({ ...kyc, kycDocType: e.target.value })}><option value="PAN">PAN</option><option value="AADHAAR">Aadhaar</option><option value="GSTIN">GSTIN</option><option value="OTHER">Other</option></Select>
              <Input label="Document number" value={kyc.kycDocNumber} onChange={(e) => setKyc({ ...kyc, kycDocNumber: e.target.value })} error={kycErrors.kycDocNumber} hint="Only the last 4 characters are stored." />
              <div className="sm:col-span-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line px-4 py-3 text-sm hover:border-ink/40"><FileText className="h-4 w-4" />{kyc.fileName || 'Upload document (PDF, JPG or PNG)'}<input type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={(e) => uploadKyc(e.target.files?.[0])} /></label>
                {kycErrors.kycFileId && <p className="mt-1 text-xs text-danger">{kycErrors.kycFileId}</p>}
              </div>
              <Input label="Account holder name" value={kyc.bankAccountName} onChange={(e) => setKyc({ ...kyc, bankAccountName: e.target.value })} error={kycErrors.bankAccountName} />
              <Input label="Account number" value={kyc.bankAccountNumber} onChange={(e) => setKyc({ ...kyc, bankAccountNumber: e.target.value })} error={kycErrors.bankAccountNumber} inputMode="numeric" hint="Used to confirm settlement details; only the last 4 digits are stored." />
              <Input label="IFSC" value={kyc.bankIfsc} onChange={(e) => setKyc({ ...kyc, bankIfsc: e.target.value })} error={kycErrors.bankIfsc} />
              <div className="flex items-end"><Button disabled={!kyc.kycFileId}>Submit for review</Button></div>
              <p className="text-xs text-muted sm:col-span-2">Before submitting: complete your bio and specializations above and add at least one portfolio image.</p>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
