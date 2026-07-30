import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { submitKycApplication, getMyKyc } from "@/lib/seller-kyc.functions";
import { CheckCircle2, Clock, XCircle, ShieldOff, Upload } from "lucide-react";

export const Route = createFileRoute("/_authenticated/studio/verify")({
  component: VerifyStudio,
  head: () => ({ meta: [{ title: "Verify your atelier — Loome" }, { name: "robots", content: "noindex, follow" }] }),
});

function VerifyStudio() {
  const { user } = Route.useRouteContext();
  const nav = useNavigate();
  const getKyc = useServerFn(getMyKyc);
  const submit = useServerFn(submitKycApplication);
  const [existing, setExisting] = useState<any>(null);
  const [f, setF] = useState({
    full_name: "", store_name: "", email: user.email ?? "", phone: "", address: "",
    bio: "", location: "",
    gov_id_url: "", business_reg_url: "", profile_photo_url: "", logo_url: "",
    account_name: "", bank_name: "", account_number: "", iban: "", routing: "",
    instagram: "", website: "", tiktok: "",
    portfolio: "",
  });
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);

  useEffect(() => {
    getKyc().then((s: any) => {
      if (s) {
        setExisting(s);
        setF((cur) => ({
          ...cur,
          full_name: s.full_name ?? "", store_name: s.store_name ?? "", email: s.email ?? cur.email,
          phone: s.phone ?? "", address: s.address ?? "", bio: s.bio ?? "", location: s.location ?? "",
          gov_id_url: s.gov_id_url ?? "", business_reg_url: s.business_reg_url ?? "",
          profile_photo_url: s.profile_photo_url ?? "", logo_url: s.logo_url ?? "",
          account_name: s.bank_details?.account_name ?? "", bank_name: s.bank_details?.bank_name ?? "",
          account_number: s.bank_details?.account_number ?? "", iban: s.bank_details?.iban ?? "",
          routing: s.bank_details?.routing ?? "",
          instagram: s.social_links?.instagram ?? "", website: s.social_links?.website ?? "", tiktok: s.social_links?.tiktok ?? "",
          portfolio: (s.portfolio_urls ?? []).join("\n"),
        }));
      }
    });
  }, [getKyc]);

  async function uploadDoc(field: string, file: File) {
    setUploading(field);
    try {
      const path = `${user.id}/${field}-${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from("seller-documents").upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = await supabase.storage.from("seller-documents").createSignedUrl(path, 60 * 60 * 24 * 365);
      setF((cur) => ({ ...cur, [field]: data?.signedUrl ?? "" }));
      toast.success("Uploaded");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed"); }
    finally { setUploading(null); }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await submit({ data: {
        full_name: f.full_name, store_name: f.store_name, email: f.email, phone: f.phone, address: f.address,
        gov_id_url: f.gov_id_url || undefined, business_reg_url: f.business_reg_url || undefined,
        profile_photo_url: f.profile_photo_url || undefined, logo_url: f.logo_url || undefined,
        bio: f.bio || undefined, location: f.location || undefined,
        bank_details: { account_name: f.account_name, bank_name: f.bank_name, account_number: f.account_number, iban: f.iban, routing: f.routing },
        social_links: { instagram: f.instagram, website: f.website, tiktok: f.tiktok },
        portfolio_urls: f.portfolio.split("\n").map((s) => s.trim()).filter((s) => /^https?:\/\//.test(s)),
      }});
      toast.success("Application submitted — we'll review shortly.");
      nav({ to: "/studio" });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setLoading(false); }
  }

  const status = existing?.status ?? "pending";
  const statusMeta: Record<string, { icon: any; label: string; tone: string; msg: string }> = {
    pending:      { icon: Clock,        label: "Not yet submitted", tone: "bg-slate-100 text-slate-700",     msg: "Complete the form below to submit your atelier for review." },
    under_review: { icon: Clock,        label: "Under review",       tone: "bg-amber-100 text-amber-800",     msg: "Our team is reviewing your documents. You'll be notified shortly." },
    approved:     { icon: CheckCircle2, label: "Approved",           tone: "bg-emerald-100 text-emerald-700", msg: "You're verified. You can publish products from your studio." },
    rejected:     { icon: XCircle,      label: "Rejected",           tone: "bg-red-100 text-red-700",         msg: existing?.rejection_reason ? `Reason: ${existing.rejection_reason}` : "Please update your details and resubmit." },
    suspended:    { icon: ShieldOff,    label: "Suspended",          tone: "bg-neutral-800 text-white",       msg: "Your account is suspended. Contact support." },
  };
  const S = statusMeta[status];
  const Icon = S.icon;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="eyebrow text-accent">Atelier verification</p>
        <h1 className="mt-2 font-serif text-4xl">Get your studio verified</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">Loome verifies every maker before their pieces reach customers. It takes minutes and unlocks publishing, badges, and priority discovery.</p>

        <div className={`mt-8 flex items-start gap-3 rounded-2xl border border-border/60 p-4 ${S.tone}`}>
          <Icon className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <div className="text-xs uppercase tracking-widest">Status</div>
            <div className="font-medium">{S.label}</div>
            <p className="mt-1 text-sm opacity-80">{S.msg}</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="mt-10 space-y-8">
          <Section title="Identity">
            <TwoCol>
              <Field label="Full name *"><Input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} required /></Field>
              <Field label="Store name *"><Input value={f.store_name} onChange={(e) => setF({ ...f, store_name: e.target.value })} required /></Field>
              <Field label="Email *"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></Field>
              <Field label="Phone *"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} required /></Field>
              <Field label="Address *" full><Textarea value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} rows={2} required /></Field>
              <Field label="Location (city, country)"><Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></Field>
              <Field label="Short bio"><Textarea value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} rows={2} /></Field>
            </TwoCol>
          </Section>

          <Section title="Documents">
            <TwoCol>
              <FileField label="Government ID *" value={f.gov_id_url} loading={uploading === "gov_id_url"} onFile={(file) => uploadDoc("gov_id_url", file)} />
              <FileField label="Business registration (optional)" value={f.business_reg_url} loading={uploading === "business_reg_url"} onFile={(file) => uploadDoc("business_reg_url", file)} />
              <FileField label="Profile photo" value={f.profile_photo_url} loading={uploading === "profile_photo_url"} onFile={(file) => uploadDoc("profile_photo_url", file)} accept="image/*" />
              <FileField label="Store logo" value={f.logo_url} loading={uploading === "logo_url"} onFile={(file) => uploadDoc("logo_url", file)} accept="image/*" />
            </TwoCol>
          </Section>

          <Section title="Bank details (for payouts)">
            <TwoCol>
              <Field label="Account holder"><Input value={f.account_name} onChange={(e) => setF({ ...f, account_name: e.target.value })} /></Field>
              <Field label="Bank name"><Input value={f.bank_name} onChange={(e) => setF({ ...f, bank_name: e.target.value })} /></Field>
              <Field label="Account number"><Input value={f.account_number} onChange={(e) => setF({ ...f, account_number: e.target.value })} /></Field>
              <Field label="Routing / SWIFT"><Input value={f.routing} onChange={(e) => setF({ ...f, routing: e.target.value })} /></Field>
              <Field label="IBAN" full><Input value={f.iban} onChange={(e) => setF({ ...f, iban: e.target.value })} /></Field>
            </TwoCol>
          </Section>

          <Section title="Presence (optional)">
            <TwoCol>
              <Field label="Instagram"><Input value={f.instagram} onChange={(e) => setF({ ...f, instagram: e.target.value })} placeholder="@handle" /></Field>
              <Field label="Website"><Input value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} placeholder="https://" /></Field>
              <Field label="TikTok"><Input value={f.tiktok} onChange={(e) => setF({ ...f, tiktok: e.target.value })} placeholder="@handle" /></Field>
              <Field label="Portfolio URLs (one per line)" full><Textarea value={f.portfolio} onChange={(e) => setF({ ...f, portfolio: e.target.value })} rows={3} placeholder={"https://…\nhttps://…"} /></Field>
            </TwoCol>
          </Section>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={loading} className="rounded-full">{loading ? "Submitting…" : existing ? "Update & resubmit" : "Submit for review"}</Button>
            <Link to="/studio" className="inline-flex items-center rounded-full border border-border px-5 py-2 text-sm hover:bg-secondary">Back to studio</Link>
          </div>
        </form>
      </div>
      <SiteFooter />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-6">
      <h2 className="font-serif text-2xl">{title}</h2>
      <div className="mt-5">{children}</div>
    </div>
  );
}
function TwoCol({ children }: { children: React.ReactNode }) { return <div className="grid gap-4 sm:grid-cols-2">{children}</div>; }
function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return <div className={full ? "sm:col-span-2" : ""}><Label className="mb-1.5 block">{label}</Label>{children}</div>;
}
function FileField({ label, value, loading, onFile, accept }: { label: string; value: string; loading?: boolean; onFile: (f: File) => void; accept?: string }) {
  return (
    <div>
      <Label className="mb-1.5 block">{label}</Label>
      <label className="flex cursor-pointer items-center justify-between rounded-md border border-dashed border-border bg-background px-3 py-2 text-sm hover:bg-secondary">
        <span className="truncate text-muted-foreground">{loading ? "Uploading…" : value ? "✓ Uploaded (click to replace)" : "Choose file"}</span>
        <Upload className="h-3.5 w-3.5" />
        <input type="file" accept={accept} className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      </label>
    </div>
  );
}
