'use client';
import { db, q } from '@/lib/supabase';
import { src, ugx } from '@/lib/format';
import { ActionButton, Empty, Loaded, useData } from '../ui';

const tables = ['products', 'posts', 'tracks'];

export default function Review() {
  const state = useData(async () => (await Promise.all(tables.map(async (table) => (await q(db.from(table).select('*').eq('status', 'pending').order('created_at'))).map((r) => ({ ...r, table }))))).flat());
  return <Loaded state={state}>{(rows) => rows.length ? rows.map((r) => <div key={r.id} className="panel"><h3>{r.title}</h3>
    <p className="by">{r.table} · by {r.owner_name}{(r.author || r.artist) && ` · credit: ${r.author || r.artist}`}{r.price != null && ` · ${ugx(r.price)}`}{r.stock != null && ` · stock ${r.stock}`}</p>
    <div className="prose">{r.body || r.description}</div>
    {r.image_url && <img src={src(r.image_url)} alt="" className="preview" />}{r.audio_url && <audio controls preload="none" src={r.audio_url} />}{r.file_url && <p><a className="link" href={r.file_url} target="_blank" rel="noopener noreferrer">Open PDF</a></p>}
    <div className="row-actions">{[['approved', 'Approve', 'primary'], ['rejected', 'Reject', 'warn']].map(([status, label, style]) => <ActionButton key={status} className={`btn small ${style}`} onAction={async () => { await q(db.from(r.table).update({ status }).eq('id', r.id)); state.reload(); }}>{label}</ActionButton>)}</div></div>)
    : <Empty title="The review queue is empty">New submissions appear here.</Empty>}</Loaded>;
}
