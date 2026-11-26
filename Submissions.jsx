'use client';
import Link from 'next/link';
import { useState } from 'react';
import { db, q, upload } from '@/lib/supabase';
import { formData } from '@/lib/format';
import { useApp } from '../Providers';
import { ActionButton, Badge, Empty, Field, Form, Loaded, useData } from '../ui';

const IMAGES = ['image/jpeg', 'image/png', 'image/webp'];
const AUDIO = ['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg'];

// One entry per submission type: its table, its fields and how a form becomes a row.
const kinds = {
  sell: {
    table: 'products',
    Fields: ({ item, isAdmin }) => <>
      <Field label="Category" as="select" name="category" defaultValue={item?.category || 'book'}><option value="book">Book</option><option value="instrument">Instrument / equipment</option>{isAdmin && <option value="merch">Official merch</option>}</Field>
      <Field label="Title" name="title" required minLength={2} maxLength={140} defaultValue={item?.title} />
      <Field label="Author (books)" name="author" maxLength={100} defaultValue={item?.author || ''} />
      <Field label="Description, including condition" as="textarea" name="description" rows={4} maxLength={3000} required={!isAdmin} defaultValue={item?.description} />
      <Field label="Price in UGX (0 = free)" name="price" type="number" min="0" step="1" required={!isAdmin} defaultValue={item?.price ?? ''} />
      <Field label="Number available (empty = unlimited)" name="stock" type="number" min="0" step="1" defaultValue={item?.stock ?? ''} />
      <Field label="Photo (JPG, PNG, WebP)" name="image" type="file" accept={IMAGES.join()} />
      <Field label="Free book PDF (only when price is 0)" name="pdf" type="file" accept="application/pdf" />
    </>,
    async row(d, userId) {
      const price = d.price === '' ? null : Number(d.price);
      if (d.pdf?.size > 0 && price !== 0) throw new Error('A PDF can only be attached to a free book.');
      const row = { category: d.category, title: d.title.trim(), author: d.author.trim() || null, description: d.description.trim(), price, stock: d.stock === '' ? null : Number(d.stock) };
      const image = await upload(userId, d.image, IMAGES); if (image) row.image_url = image;
      const pdf = await upload(userId, d.pdf, ['application/pdf']);
      if (pdf) row.file_url = pdf; else if (price !== 0) row.file_url = null;
      return row;
    },
  },
  write: {
    table: 'posts',
    Fields: ({ item }) => <>
      <Field label="Type" as="select" name="kind" defaultValue={item?.kind || 'essay'}><option value="essay">Essay</option><option value="poetry">Poetry</option><option value="article">Article</option></Field>
      <Field label="Title" name="title" required minLength={2} maxLength={140} defaultValue={item?.title} />
      <Field label="Your writing" as="textarea" name="body" rows={14} required minLength={20} maxLength={40000} defaultValue={item?.body} />
    </>,
    async row(d) { return { kind: d.kind, title: d.title.trim(), body: d.body.trim() }; },
  },
  music: {
    table: 'tracks',
    Fields: ({ item }) => <>
      <Field label="Track title" name="title" required minLength={2} maxLength={140} defaultValue={item?.title} />
      <Field label="Artist" name="artist" required maxLength={100} defaultValue={item?.artist} />
      <Field label="Description" as="textarea" name="description" maxLength={1000} defaultValue={item?.description} />
      <Field label={`Audio file, up to 20 MB${item ? ' (empty keeps the current one)' : ''}`} name="audio" type="file" accept={AUDIO.join()} required={!item} />
    </>,
    async row(d, userId) {
      const row = { title: d.title.trim(), artist: d.artist.trim(), description: d.description.trim() };
      const audio = await upload(userId, d.audio, AUDIO); if (audio) row.audio_url = audio;
      return row;
    },
  },
};

export default function Submissions({ type }) {
  const kind = kinds[type];
  const { user, profile, notify } = useApp();
  const [editing, setEditing] = useState(null);
  const [version, setVersion] = useState(0);
  const isAdmin = profile.is_admin;
  const state = useData(async () => {
    const rows = await q(db.from(kind.table).select('*').eq('owner_id', user.id).order('created_at', { ascending: false }));
    // Administrators also manage the starting catalogue, which has no owner.
    if (isAdmin && type === 'sell') rows.push(...await q(db.from('products').select('*').is('owner_id', null).order('title')));
    return rows;
  }, [type, user.id]);
  const done = () => { setEditing(null); setVersion((v) => v + 1); };
  return <div className="split">
    <div className="panel">
      <h3>{editing ? `Editing: ${editing.title}` : 'Add new'}</h3>
      {!isAdmin && <p className="note">New and edited items appear publicly after an administrator approves them.</p>}
      <Form key={`${editing?.id}-${version}`} className="form bare" submit="Submit" onSubmit={async (f) => {
        const row = { ...await kind.row(formData(f), user.id), declared: true };
        await q(editing ? db.from(kind.table).update(row).eq('id', editing.id) : db.from(kind.table).insert({ ...row, ...(isAdmin ? { status: 'approved' } : {}) }));
        notify(isAdmin ? 'Saved.' : 'Sent for review.'); done(); state.reload();
      }}>
        <kind.Fields item={editing} isAdmin={isAdmin} />
        <label className="check"><input type="checkbox" name="declared" required /><span>I own this work or have permission to publish it, and I accept the <Link className="link" href="/terms">terms</Link>.</span></label>
      </Form>
      {editing && <button className="link" onClick={done}>Cancel editing</button>}
    </div>
    <div>
      <h3>Submitted</h3>
      <Loaded state={state} skeletons={1}>{(rows) => rows.length ? rows.map((r) => <div key={r.id} className="item"><div className="grow"><b>{r.title}</b><Badge status={r.status} /></div>
        <button className="btn small" onClick={() => { setEditing(r); scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
        <ActionButton className="link danger" confirmText="Delete permanently?" onAction={async () => { await q(db.from(kind.table).delete().eq('id', r.id)); if (editing?.id === r.id) done(); state.reload(); }}>Delete</ActionButton></div>)
        : <Empty title="Nothing yet">Your submissions will appear here.</Empty>}</Loaded>
    </div>
  </div>;
}
