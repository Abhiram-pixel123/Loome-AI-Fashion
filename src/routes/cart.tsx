import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader, SiteFooter } from "@/components/site-header";
import { ShoppingBag } from "lucide-react";

export const Route = createFileRoute("/cart")({
  component: Cart,
  head: () => ({
    meta: [
      { title: "Your Bag — Loome" },
      { name: "description", content: "Review the pieces in your Loome bag." },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
});

function Cart() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-24 text-center sm:px-6 lg:px-8">
        <ShoppingBag className="mx-auto h-8 w-8 text-accent" />
        <h1 className="mt-6 font-serif text-4xl">Your bag is empty</h1>
        <p className="mt-3 text-muted-foreground">
          Start with something small-batch from an independent atelier.
        </p>
        <Link to="/collections" className="mt-8 inline-flex rounded-full bg-primary px-6 py-3 text-sm text-primary-foreground hover:bg-primary/90">
          Explore collections
        </Link>
      </main>
      <SiteFooter />
    </div>
  );
}
