'use client';
import Link from 'next/link';
import { db, q } from '@/lib/supabase';
import { formData } from '@/lib/format';
import { useApp } from '../Providers';
import { Badge, Field, Form, Loaded, useData } from '../ui';

export default function Listings() {
  const { notify } = useApp();
  const state = useData(() => q(db.from('products').select('*').order('category').order('title')));
  return <>
    <p className="note">Set prices, stock and features here. Edit details of your own and starting items under <Link className="link" href="/account/sell">Sell</Link>.</p>
    <Loaded state={state}>{(items) => items.map((p) => <div key={p.id} className="panel"><div className="total"><b>{p.title}</b><Badge status={p.status} /></div><p className="by">{p.category} · {p.owner_name}</p>
      <Form className="form inline" submit="Save" onSubmit={async (f) => {
        const d = formData(f), price = d.price === '' ? null : Number(d.price);
        await q(db.from('products').update({ price, stock: d.stock === '' ? null : Number(d.stock), featured: !!d.featured, status: d.status, ...(price !== 0 ? { file_url: null } : {}) }).eq('id', p.id));
        notify('Saved.'); state.reload();
      }}>
        <Field label="Price (UGX)" name="price" type="number" min="0" defaultValue={p.price ?? ''} />
        <Field label="Stock" name="stock" type="number" min="0" defaultValue={p.stock ?? ''} />
        <Field label="Status" as="select" name="status" defaultValue={p.status}>{['approved', 'pending', 'rejected'].map((s) => <option key={s}>{s}</option>)}</Field>
        <label className="check"><input type="checkbox" name="featured" defaultChecked={p.featured} /><span>Featured</span></label>
      </Form></div>)}</Loaded>
  </>;
}
