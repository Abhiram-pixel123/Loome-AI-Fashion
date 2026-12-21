import { useFavorites } from '../hooks/useFavorites';
import { useSeo } from '../hooks/useSeo';
import { ProductGrid } from '../components/ProductCard';
import { EmptyState, PageLoader } from '../components/ui/States';
import { ButtonLink } from '../components/ui/Button';

export default function Favorites() {
  useSeo('Favorites');
  const fav = useFavorites();
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl">Favorites</h1>
      <div className="mt-8">{fav.query.isLoading ? <PageLoader /> : fav.items.length ? <ProductGrid items={fav.items} /> : <EmptyState title="Nothing saved yet" body="Tap the heart on any piece to keep it here." action={<ButtonLink to="/marketplace">Explore</ButtonLink>} />}</div>
    </div>
  );
}
