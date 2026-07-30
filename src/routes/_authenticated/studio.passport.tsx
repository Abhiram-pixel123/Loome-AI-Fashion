import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getProductPassport, upsertProductPassport, addRepairEntry, type Passport } from "@/lib/passport.functions";
import { ArrowLeft, Shield } from "lucide-react";

export const Route = createFileRoute("/_authenticated/studio/passport")({
  component: StudioPassport,
  head: () => ({ meta: [{ title: "Fashion Passports — Studio · Loome" }, { name: "robots", content: "noindex" }] }),
});

type Product = { id: string; title: string };

const EMPTY = {
  fabric_origin: "",
  fabric_composition: "",
  mill: "",
  made_in: "",
  technique: "",
  production_days: "",
  care_instructions: "",
  sustainability_notes: "",
  eco_score: "",
};

function StudioPassport() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState("");
  const [form, setForm] = useState({ ...EMPTY });
  const [code, setCode] = useState<string | null>(null);
  const [repairType, setRepairType] = useState("");
  const [repairNote, setRepairNote] = useState("");

  const loadPassport = useServerFn(getProductPassport);
  const savePassport = useServerFn(upsertProductPassport);
  const logRepair = useServerFn(addRepairEntry);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: rows } = await supabase
        .from("products")
        .select("id,title")
        .eq("seller_id", data.user.id)
        .order("created_at", { ascending: false });
      setProducts((rows ?? []) as Product[]);
      if (rows?.length) setSelected(rows[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selected) return;
    loadPassport({ data: { product_id: selected } }).then((p: Passport | null) => {
      setCode(p?.authenticity_code ?? null);
      setForm(
        p
          ? {
              fabric_origin: p.fabric_origin ?? "",
              fabric_composition: p.fabric_composition ?? "",
              mill: p.mill ?? "",
              made_in: p.made_in ?? "",
              technique: p.technique ?? "",
              production_days: p.production_days?.toString() ?? "",
              care_instructions: p.care_instructions ?? "",
              sustainability_notes: p.sustainability_notes ?? "",
              eco_score: p.eco_score?.toString() ?? "",
            }
          : { ...EMPTY },
      );
    });
  }, [selected, loadPassport]);

  const save = useMutation({
    mutationFn: () =>
      savePassport({
        data: {
          product_id: selected,
          fabric_origin: form.fabric_origin || null,
          fabric_composition: form.fabric_composition || null,
          mill: form.mill || null,
          made_in: form.made_in || null,
          technique: form.technique || null,
          production_days: form.production_days ? Number(form.production_days) : null,
          care_instructions: form.care_instructions || null,
          sustainability_notes: form.sustainability_notes || null,
          eco_score: form.eco_score ? Number(form.eco_score) : null,
        },
      }),
    onSuccess: async () => {
      toast.success("Passport saved.");
      const p = (await loadPassport({ data: { product_id: selected } })) as Passport | null;
      setCode(p?.authenticity_code ?? null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const repair = useMutation({
    mutationFn: () => logRepair({ data: { product_id: selected, type: repairType, note: repairNote } }),
    onSuccess: () => {
      toast.success("Repair logged to the passport.");
      setRepairType("");
      setRepairNote("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/studio" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3 w-3" /> Back to studio
      </Link>
      <p className="eyebrow text-accent mt-6 inline-flex items-center gap-2">
        <Shield className="h-3 w-3" /> Digital Fashion Passport
      </p>
      <h1 className="mt-3 font-serif text-3xl sm:text-4xl">Document the making.</h1>
      <p className="mt-2 max-w-prose text-sm text-muted-foreground">
        Passports appear on the public product page: fabric origin, manufacturing, authenticity, sustainability, care and
        repair history.
      </p>

      {products.length === 0 ? (
        <p className="mt-8 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Add a listing in the studio first, then come back to write its passport.
        </p>
      ) : (
        <>
          <section className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <Field label="Piece">
              <select
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </Field>

            {code && (
              <p className="mt-3 text-xs text-muted-foreground">
                Authenticity code: <span className="font-mono tracking-wider text-foreground">{code}</span>
              </p>
            )}

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Field label="Fabric origin">
                <Input value={form.fabric_origin} onChange={(v) => setForm({ ...form, fabric_origin: v })} placeholder="Kutch, Gujarat" />
              </Field>
              <Field label="Composition">
                <Input value={form.fabric_composition} onChange={(v) => setForm({ ...form, fabric_composition: v })} placeholder="100% handloom cotton" />
              </Field>
              <Field label="Mill / weaver">
                <Input value={form.mill} onChange={(v) => setForm({ ...form, mill: v })} />
              </Field>
              <Field label="Made in">
                <Input value={form.made_in} onChange={(v) => setForm({ ...form, made_in: v })} />
              </Field>
              <Field label="Technique">
                <Input value={form.technique} onChange={(v) => setForm({ ...form, technique: v })} placeholder="Hand-stitched, French seams" />
              </Field>
              <Field label="Production time (days)">
                <Input value={form.production_days} onChange={(v) => setForm({ ...form, production_days: v })} type="number" />
              </Field>
              <Field label="Sustainability score (0–100)">
                <Input value={form.eco_score} onChange={(v) => setForm({ ...form, eco_score: v })} type="number" />
              </Field>
            </div>

            <div className="mt-3 grid gap-3">
              <Field label="Care instructions">
                <textarea
                  value={form.care_instructions}
                  onChange={(e) => setForm({ ...form, care_instructions: e.target.value })}
                  rows={3}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Sustainability notes">
                <textarea
                  value={form.sustainability_notes}
                  onChange={(e) => setForm({ ...form, sustainability_notes: e.target.value })}
                  rows={3}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                />
              </Field>
            </div>

            <button
              onClick={() => save.mutate()}
              disabled={!selected || save.isPending}
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm text-primary-foreground disabled:opacity-60"
            >
              {save.isPending ? "Saving…" : "Save passport"}
            </button>
          </section>

          <section className="mt-8 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="font-serif text-2xl">Log a repair</h2>
            <p className="mt-1 text-sm text-muted-foreground">Repairs stay with the garment for its whole life.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Field label="Repair type">
                <Input value={repairType} onChange={setRepairType} placeholder="Hem shortened, lining replaced…" />
              </Field>
              <Field label="Note">
                <Input value={repairNote} onChange={setRepairNote} />
              </Field>
            </div>
            <button
              onClick={() => repair.mutate()}
              disabled={!selected || !repairType.trim() || repair.isPending}
              className="mt-5 inline-flex w-fit items-center gap-2 rounded-full border border-border px-5 py-2 text-sm hover:bg-secondary disabled:opacity-60"
            >
              {repair.isPending ? "Logging…" : "Add to passport"}
            </button>
          </section>
        </>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="eyebrow text-muted-foreground">{label}</div>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function Input({
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
    />
  );
}
