'use client';
import { useState } from 'react';
import { db, q } from '@/lib/supabase';
import { src, ugx } from '@/lib/format';
import { useApp } from './Providers';
import { ReportButton } from './ui';

export function Cover({ item }) {
  const [broken, setBroken] = useState(false);
  if (item.image_url && !broken) return <img src={src(item.image_url)} alt={item.title} loading="lazy" ref={(el) => { if (el?.complete && !el.naturalWidth) setBroken(true); }} onError={() => setBroken(true)} />;
  const tone = [...item.title].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;
  return <div className={`art tone${tone}`}><small>RESONANCE</small><strong>{item.title}</strong><i /></div>;
}

export default function ProductCard({ product: p, rating, mine, onRated }) {
  const { addToCart, needLogin, attempt, notify, user } = useApp();
  const [qty, setQty] = useState(1);
  const sold = p.stock === 0;
  const price = p.price === null ? 'Price coming soon' : p.price === 0 ? 'Free' : ugx(p.price);
  const rate = (stars) => attempt(async () => {
    if (needLogin()) return;
    try { await q(db.from('ratings').upsert({ product_id: p.id, user_id: user.id, stars })); }
    catch (e) { throw e.code === '42501' ? new Error('You cannot rate your own listing.') : e; }
    notify('Rating saved.'); onRated();
  });
  return (
    <article className="card">
      <div className={`cover ${p.category}`}>
        <Cover item={p} />
        {p.featured && <span className="flag">Featured</span>}
        {sold && <span className="flag sold">Sold out</span>}
      </div>
      <div className="card-body">
        <h3>{p.title}</h3>
        <p className="by">{p.author || (p.category === 'merch' ? 'Official merchandise' : `Sold by ${p.owner_name}`)}</p>
        {p.description && <p className="desc">{p.description}</p>}
        <div className="stars">
          {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`Rate ${n} stars`} className={n <= (mine || 0) ? 'on' : ''} onClick={() => rate(n)}>★</button>)}
          <span>{rating ? `${rating.average} (${rating.votes})` : 'Not rated'}</span>
        </div>
        <div className="buy">
          <div><b>{price}</b>{p.stock > 0 && <small>{p.stock} left</small>}</div>
          {p.price > 0 && !sold && <div className="add">
            <input type="number" min="1" max={Math.min(100, p.stock ?? 100)} value={qty} onChange={(e) => setQty(e.target.value)} aria-label="Quantity" />
            <button className="btn primary small" onClick={() => addToCart(p.id, Math.floor(Number(qty)) || 1)}>Add</button>
          </div>}
          {p.price === 0 && p.file_url && <a className="btn primary small" href={p.file_url} target="_blank" rel="noopener noreferrer">Read free</a>}
        </div>
        <ReportButton type="products" item={p} />
      </div>
    </article>
  );
}
