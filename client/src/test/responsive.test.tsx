import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProductCard } from '../components/ProductCard';
import { AuthProvider } from '../auth/AuthContext';
import { ToastProvider } from '../components/ui/Toast';

const p = {
  id: '1', title: 'Indigo Dabu Kurti', slug: 'indigo', basePrice: 165000, isCustomizable: true, madeToOrder: false, productionDays: 4, ratingAvg: '4.5', ratingCount: 2,
  garmentType: 'kurti', tags: [], images: [{ url: 'art:kurti:#2C3E73:floral', alt: 'Indigo Dabu Kurti' }], category: { name: 'Kurtis', slug: 'kurtis' },
  seller: { id: 's', businessName: 'Neel Block Prints', slug: 'neel', city: 'Jaipur', isVerified: true },
};

describe('ProductCard', () => {
  beforeEach(() => { globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ error: { message: 'x' } }), { status: 401 })) as never; });
  it('shows the required card information and an accessible favorite toggle', () => {
    render(
      <QueryClientProvider client={new QueryClient()}><ToastProvider><AuthProvider><MemoryRouter><ProductCard p={p} /></MemoryRouter></AuthProvider></ToastProvider></QueryClientProvider>,
    );
    expect(screen.getByText('Indigo Dabu Kurti')).toBeInTheDocument();
    expect(screen.getByText('Neel Block Prints')).toBeInTheDocument();
    expect(screen.getByText(/Customizable/)).toBeInTheDocument();
    expect(screen.getByText(/4d to make/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save Indigo Dabu Kurti to favorites/ })).toBeInTheDocument();
    expect(screen.getByLabelText(/Rated 4.5 out of 5/)).toBeInTheDocument();
  });
});
