'use client';
import Link from 'next/link';
import { useState } from 'react';
import { db, q } from '@/lib/supabase';
import { useApp } from './Providers';
import ProductCard from './ProductCard';
import { Empty, Loaded, PageHeader, useData } from './ui';

export function useProducts(category) {
  const { user } = useApp();
  return useData(async () => {
    const [items, ratings, own] = await Promise.all([
      q(db.from('products').select('*').eq('status', 'approved').eq('category', category).order('featured', { ascending: false }).order('created_at', { ascending: false })),
      q(db.from('rating_summary').select('*')),
      user ? q(db.from('ratings').select('product_id,stars').eq('user_id', user.id)) : [],
    ]);
    return { items, ratings: Object.fromEntries(ratings.map((r) => [r.product_id, r])), mine: Object.fromEntries(own.map((r) => [r.product_id, r.stars])) };
  }, [category, user?.id]);
}

export function ProductGrid({ items, data, reload }) {
  return <div className="grid">{items.map((p) => <ProductCard key={p.id} product={p} rating={data.ratings[p.id]} mine={data.mine[p.id]} onRated={reload} />)}</div>;
}

const matches = { all: () => true, featured: (p) => p.featured, free: (p) => p.price === 0, paid: (p) => p.price > 0 };

export default function Shop({ category, eyebrow, title, intro }) {
  const state = useProducts(category);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  return <>
    <PageHeader eyebrow={eyebrow} title={title}>{intro}</PageHeader>
    <section className="wrap section">
      <div className="toolbar">
        <input type="search" placeholder="Search by title, author or seller" aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="chips">{[['all', 'All'], ['featured', 'Featured'], ['free', 'Free'], ['paid', 'For sale']].map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}</div>
        {category !== 'merch' && <Link className="link" href="/account/sell">Sell on Resonance →</Link>}
      </div>
      <Loaded state={state}>{(data) => {
        const term = search.toLowerCase().trim();
        const items = data.items.filter((p) => matches[filter](p) && `${p.title} ${p.author || ''} ${p.owner_name}`.toLowerCase().includes(term));
        return items.length ? <ProductGrid items={items} data={data} reload={state.reload} /> : <Empty title="Nothing here yet">Try another search or filter.</Empty>;
      }}</Loaded>
    </section>
  </>;
}
