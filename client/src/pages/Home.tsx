import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BadgeCheck, Gauge, Lock, Ruler, ShieldCheck, Sparkles, Star, Store, Wand2 } from 'lucide-react';
import { api } from '../lib/api';
import type { Designer, ProductCard } from '../types';
import { useSeo } from '../hooks/useSeo';
import { ButtonLink } from '../components/ui/Button';
import { SectionHeader } from '../components/ui/Misc';
import { Skeleton, ErrorState } from '../components/ui/States';
import { ProductGrid } from '../components/ProductCard';
import { DesignerCard } from '../components/DesignerCard';
import { GarmentArt, type GarmentSpec } from '../features/studio/GarmentArt';
import { JOURNEY } from '../components/Journey';
import { AssistantPanel } from '../components/AssistantWidget';

const COLLECTIONS = [
  { slug: 'wedding-wear', name: 'Wedding Wear', art: { garment: 'lehenga', color: '#6E1F2E', pattern: 'embroidered' } },
  { slug: 'sarees', name: 'Sarees', art: { garment: 'saree', color: '#1F5E4A', pattern: 'border' } },
  { slug: 'kurtis', name: 'Kurtis', art: { garment: 'kurti', color: '#2C3E73', pattern: 'floral' } },
  { slug: 'party-wear', name: 'Party Wear', art: { garment: 'dress', color: '#1C1B1A', pattern: 'solid', fabric: 'silk' } },
  { slug: 'custom-designs', name: 'Custom Designs', art: { garment: 'jacket', color: '#B8913A', pattern: 'brocade', fabric: 'brocade' } },
  { slug: 'western-wear', name: 'Western Wear', art: { garment: 'shirt', color: '#9CAE93', pattern: 'stripes' } },
] as const;

export default function Home() {
  useSeo('LOOME — Where Local Craft Meets Intelligent Fashion', 'Discover independent tailors and designers, customize your style in Loome Studio and track your piece from cutting table to doorstep.');
  const trending = useQuery({ queryKey: ['products', 'featured'], queryFn: () => api.get<{ items: ProductCard[] }>('/products?featured=true&sort=rating&pageSize=8') });
  const designers = useQuery({ queryKey: ['designers', 'home'], queryFn: () => api.get<{ items: Designer[] }>('/designers?verified=true&pageSize=3') });
  const tailors = useQuery({ queryKey: ['designers', 'tailors'], queryFn: () => api.get<{ items: Designer[] }>('/designers?type=TAILOR&pageSize=3') });

  return (
    <div>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_60%_at_80%_20%,#EFE2C8_0%,transparent_60%),radial-gradient(40%_50%_at_10%_90%,#EADBD5_0%,transparent_60%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 md:grid-cols-[1.05fr_1fr] md:pb-24 md:pt-20">
          <div className="animate-fade-up">
            <p className="eyebrow mb-5">Independent tailors · designers · boutiques</p>
            <h1 className="font-display text-[64px] font-light leading-[0.9] tracking-[0.12em] sm:text-[96px] lg:text-[120px]">LOOME</h1>
            <p className="mt-6 max-w-md font-display text-2xl leading-snug text-ink sm:text-3xl">Where Local Craft Meets Intelligent Fashion.</p>
            <p className="mt-4 max-w-md text-[15px] text-ink-2">Discover creators. Customize your style. Visualize it. Wear it.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/marketplace" size="lg">Explore Fashion <ArrowRight className="h-4 w-4" /></ButtonLink>
              <ButtonLink to="/designers" size="lg" variant="secondary">Find a Designer</ButtonLink>
              <ButtonLink to="/studio" size="lg" variant="ghost"><Wand2 className="h-4 w-4" /> Create Your Style</ButtonLink>
            </div>
          </div>
          <div className="relative mx-auto h-[420px] w-full max-w-[520px] sm:h-[520px]" aria-hidden>
            <div className="absolute left-0 top-10 w-[46%] rotate-[-6deg] overflow-hidden rounded-[28px] shadow-lift transition duration-700 hover:rotate-[-3deg]">
              <GarmentArt garment="saree" color="#1F5E4A" pattern="border" fabric="silk" />
            </div>
            <div className="absolute left-[27%] top-0 z-10 w-[50%] overflow-hidden rounded-[28px] shadow-lift">
              <GarmentArt garment="lehenga" color="#6E1F2E" pattern="embroidered" fabric="velvet" />
            </div>
            <div className="absolute right-0 top-24 w-[42%] rotate-[7deg] overflow-hidden rounded-[28px] shadow-lift transition duration-700 hover:rotate-[4deg]">
              <GarmentArt garment="kurti" color="#C9962B" pattern="chikankari" />
            </div>
            <div className="absolute bottom-4 left-[18%] z-20 rounded-2xl border border-white/60 bg-white/70 px-4 py-3 shadow-soft backdrop-blur-md">
              <p className="text-[11px] text-muted">Loome Studio</p>
              <p className="text-sm font-medium">Velvet · Sweetheart · Zardozi</p>
            </div>
          </div>
        </div>
      </section>

      {/* COLLECTIONS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeader eyebrow="Featured collections" title="Shop by occasion and craft" action={<Link to="/marketplace" className="link text-sm">View all</Link>} />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {COLLECTIONS.map((c) => (
            <Link key={c.slug} to={`/marketplace?category=${c.slug}`} className="group">
              <div className="aspect-[3/4] overflow-hidden rounded-2xl"><GarmentArt {...c.art} className="h-full w-full transition duration-700 group-hover:scale-105" /></div>
              <p className="mt-2.5 text-sm font-medium">{c.name}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* TRENDING */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeader eyebrow="Trending designs" title="Loved this season" action={<Link to="/marketplace?sort=rating" className="link text-sm">See more</Link>} />
        {trending.isLoading ? <div className="grid grid-cols-2 gap-6 md:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="aspect-[3/4]" />)}</div>
          : trending.error ? <ErrorState error={trending.error} retry={trending.refetch} />
          : <ProductGrid items={trending.data!.items.slice(0, 8)} />}
      </section>

      {/* DESIGNERS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeader eyebrow="Verified designers" title="Creators reviewed by LOOME" sub="Every verified badge follows KYC and a portfolio review by our team." action={<Link to="/designers?verified=true" className="link text-sm">All designers</Link>} />
        <div className="grid gap-6 md:grid-cols-3">{designers.data?.items.map((d) => <DesignerCard key={d.id} d={d} />) ?? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-80" />)}</div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeader eyebrow="Popular tailors" title="Made to measure, near you" action={<Link to="/designers?type=TAILOR" className="link text-sm">All tailors</Link>} />
        <div className="grid gap-6 md:grid-cols-3">{tailors.data?.items.map((d) => <DesignerCard key={d.id} d={d} />) ?? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-80" />)}</div>
      </section>

      {/* CUSTOM + STUDIO */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid overflow-hidden rounded-[32px] bg-ink text-paper md:grid-cols-2">
          <div className="p-8 sm:p-12">
            <p className="eyebrow mb-4 text-gold-soft/80">Custom fashion · Loome Studio</p>
            <h2 className="text-4xl leading-tight sm:text-5xl">Design it with the person who'll make it.</h2>
            <p className="mt-4 max-w-md text-paper/70">Pick fabric, colour, neckline, sleeves, length, fit and embroidery. See a live preview, add your measurements, and order or request a quote from the designer.</p>
            <ul className="mt-6 space-y-2 text-sm text-paper/80">
              <li className="flex items-center gap-2"><Ruler className="h-4 w-4 text-gold-soft" /> Saved, private measurement profiles</li>
              <li className="flex items-center gap-2"><Wand2 className="h-4 w-4 text-gold-soft" /> Prices update as you customize</li>
              <li className="flex items-center gap-2"><Gauge className="h-4 w-4 text-gold-soft" /> Delivery estimates that account for each maker's workload</li>
            </ul>
            <ButtonLink to="/studio" variant="secondary" size="lg" className="mt-8">Open Loome Studio</ButtonLink>
            <p className="mt-4 text-xs text-paper/50">Today the Studio shows a 2D preview. A 3D, 360° preview is on the roadmap.</p>
          </div>
          <div className="grid grid-cols-3 gap-3 bg-[#25211d] p-6 sm:p-10">
            {[{ garment: 'kurti', color: '#1F5E4A', neckline: 'v', sleeve: 'full' }, { garment: 'kurti', color: '#1F5E4A', neckline: 'mandarin', sleeve: 'short', pattern: 'ikat' }, { garment: 'kurti', color: '#A3245E', neckline: 'boat', sleeve: 'none', embroidery: 'neck', length: 'calf' }].map((s, i) => (
              <div key={i} className={`overflow-hidden rounded-2xl ${i === 1 ? 'translate-y-6' : ''}`}><GarmentArt {...(s as unknown as GarmentSpec)} /></div>
            ))}
          </div>
        </div>
      </section>

      {/* AI */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 md:grid-cols-2">
        <div>
          <p className="eyebrow mb-3">AI fashion assistant</p>
          <h2 className="text-4xl">Ask what to wear. Get makers who can make it.</h2>
          <p className="mt-4 max-w-md text-ink-2">The assistant reads your question, searches LOOME's real catalogue and designer directory, and answers with pieces you can actually order.</p>
          <p className="mt-3 max-w-md text-sm text-muted">It runs on Gemini when the server has a key configured, and on transparent rule-based matching otherwise. Each answer says which one produced it.</p>
        </div>
        <AssistantPanel inline />
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeader eyebrow="How LOOME works" title="From idea to doorstep, in the open" />
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {JOURNEY.map((s, i) => (
            <li key={s.label} className="card p-4">
              <s.icon className="h-5 w-5 text-oxblood" aria-hidden />
              <p className="mt-3 text-xs text-muted">{String(i + 1).padStart(2, '0')}</p>
              <p className="font-display text-lg">{s.label}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* SELLERS + TRUST */}
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-2">
        <div className="card p-8">
          <Store className="h-6 w-6 text-oxblood" />
          <h3 className="mt-4 text-2xl">Built for small creators</h3>
          <p className="mt-2 text-sm text-ink-2">A dashboard for orders, production stages, inventory, earnings and customer messages, plus capacity controls so a sudden rush never turns into broken promises.</p>
          <ButtonLink to="/register?role=seller" variant="secondary" className="mt-6">Sell on LOOME</ButtonLink>
        </div>
        <div className="card p-8">
          <ShieldCheck className="h-6 w-6 text-sage" />
          <h3 className="mt-4 text-2xl">Trust, by design</h3>
          <ul className="mt-3 space-y-2 text-sm text-ink-2">
            <li className="flex gap-2"><BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" /> Verified badges only after KYC and portfolio review</li>
            <li className="flex gap-2"><Lock className="mt-0.5 h-4 w-4 shrink-0 text-sage" /> Payments verified on our server; card details never touch LOOME</li>
            <li className="flex gap-2"><Ruler className="mt-0.5 h-4 w-4 shrink-0 text-sage" /> Measurements shared only with the maker of your order</li>
            <li className="flex gap-2"><Star className="mt-0.5 h-4 w-4 shrink-0 text-sage" /> Reviews only from completed purchases</li>
          </ul>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="rounded-[32px] border border-line bg-[linear-gradient(120deg,#EFE2C8,#F7F3EC_55%,#EADBD5)] px-8 py-16 text-center">
          <Sparkles className="mx-auto h-6 w-6 text-gold" />
          <h2 className="mx-auto mt-4 max-w-2xl text-4xl sm:text-5xl">Your next favourite outfit is being made by someone nearby.</h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink to="/marketplace" size="lg">Start exploring</ButtonLink>
            <ButtonLink to="/register?role=seller" size="lg" variant="secondary">I'm a designer or tailor</ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
