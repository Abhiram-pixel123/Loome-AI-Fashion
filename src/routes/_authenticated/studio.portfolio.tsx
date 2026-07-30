import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { getMyPortfolio, saveMyPortfolio } from "@/lib/portfolio.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Video } from "lucide-react";

export const Route = createFileRoute("/_authenticated/studio/portfolio")({
  component: PortfolioEditor,
  head: () => ({ meta: [{ title: "Your portfolio — Loome Seller Studio" }] }),
});

function csv(a: string[] | null | undefined) {
  return (a ?? []).join(", ");
}
function parseCsv(s: string) {
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}

function PortfolioEditor() {
  const { user } = Route.useRouteContext();
  const loadFn = useServerFn(getMyPortfolio);
  const saveFn = useServerFn(saveMyPortfolio);

  const [story, setStory] = useState("");
  const [years, setYears] = useState("");
  const [specs, setSpecs] = useState("");
  const [certs, setCerts] = useState("");
  const [gallery, setGallery] = useState("");
  const [video, setVideo] = useState("");
  const [instagram, setInstagram] = useState("");
  const [website, setWebsite] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadFn({}).then((s: any) => {
      if (!s) return;
      setStory(s.story ?? "");
      setYears(s.years_experience ? String(s.years_experience) : "");
      setSpecs(csv(s.specializations));
      setCerts(csv(s.certifications));
      setGallery((s.gallery_urls ?? []).join("\n"));
      setVideo(s.intro_video_url ?? "");
      setInstagram(s.social_links?.instagram ?? "");
      setWebsite(s.social_links?.website ?? "");
    });
  }, [loadFn]);

  async function uploadVideo(file: File) {
    if (file.size > 60 * 1024 * 1024) return toast.error("Keep the intro under 60MB (30–60 seconds).");
    setUploading(true);
    try {
      const path = `${user.id}/intro-${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await supabase.storage.from("seller-media").upload(path, file, { upsert: true });
      if (error) throw error;
      const { data, error: signErr } = await supabase.storage
        .from("seller-media")
        .createSignedUrl(path, 60 * 60 * 24 * 365 * 5);
      if (signErr || !data) throw signErr ?? new Error("Could not create video link");
      setVideo(data.signedUrl);
      toast.success("Intro video uploaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setSaving(true);
    try {
      await saveFn({
        data: {
          story,
          years_experience: years ? Number(years) : undefined,
          specializations: parseCsv(specs),
          certifications: parseCsv(certs),
          gallery_urls: gallery.split("\n").map((s) => s.trim()).filter(Boolean),
          intro_video_url: video,
          social_links: { instagram, website },
        },
      });
      toast.success("Portfolio updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
        <p className="eyebrow text-accent">Seller studio</p>
        <h1 className="mt-2 font-serif text-4xl">Your portfolio</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This is what customers read before they trust you with a commission.
        </p>

        <div className="mt-10 space-y-6 rounded-2xl border border-border bg-card p-6 sm:p-8">
          <div>
            <Label htmlFor="story">Store story</Label>
            <Textarea id="story" rows={5} value={story} onChange={(e) => setStory(e.target.value)} className="mt-1.5" placeholder="How your atelier began, what you believe about clothes…" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="years">Years of experience</Label>
              <Input id="years" type="number" min="0" value={years} onChange={(e) => setYears(e.target.value)} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="specs">Specializations (comma separated)</Label>
              <Input id="specs" value={specs} onChange={(e) => setSpecs(e.target.value)} className="mt-1.5" placeholder="Bridal, Tailoring, Embroidery" />
            </div>
          </div>
          <div>
            <Label htmlFor="certs">Certifications (comma separated)</Label>
            <Input id="certs" value={certs} onChange={(e) => setCerts(e.target.value)} className="mt-1.5" placeholder="NIFT Diploma, GOTS certified" />
          </div>
          <div>
            <Label htmlFor="gallery">Previous work gallery (one image URL per line)</Label>
            <Textarea id="gallery" rows={4} value={gallery} onChange={(e) => setGallery(e.target.value)} className="mt-1.5" />
          </div>
          <div>
            <Label>Introduction video (30–60 seconds)</Label>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:border-accent hover:text-accent">
                <Video className="h-4 w-4" />
                {uploading ? "Uploading…" : "Upload video"}
                <input type="file" accept="video/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadVideo(e.target.files[0])} />
              </label>
              <Input value={video} onChange={(e) => setVideo(e.target.value)} placeholder="or paste a video URL" className="max-w-sm" />
            </div>
            {video && <video src={video} controls className="mt-4 w-full max-w-md rounded-xl border border-border" />}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ig">Instagram</Label>
              <Input id="ig" value={instagram} onChange={(e) => setInstagram(e.target.value)} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="web">Website</Label>
              <Input id="web" value={website} onChange={(e) => setWebsite(e.target.value)} className="mt-1.5" />
            </div>
          </div>
          <Button className="rounded-full" onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save portfolio"}
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
