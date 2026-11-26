'use client';
import { db, q } from '@/lib/supabase';
import { day } from '@/lib/format';
import { ActionButton, Empty, Loaded, useData } from '../ui';

export default function Reports() {
  const state = useData(() => q(db.from('reports').select('*').eq('status', 'open').order('created_at')));
  const close = async (id) => { await q(db.from('reports').update({ status: 'resolved' }).eq('id', id)); state.reload(); };
  return <Loaded state={state}>{(reports) => reports.length ? reports.map((r) => <div key={r.id} className="panel"><h3>{r.item_title}</h3><p className="by">{r.item_type} · {day(r.created_at)}</p><p>{r.reason}</p>
    <div className="row-actions"><ActionButton className="btn small warn" confirmText="Unpublish this item?" onAction={async () => { await q(db.from(r.item_type).update({ status: 'rejected' }).eq('id', r.item_id)); await close(r.id); }}>Unpublish item</ActionButton><ActionButton className="btn small" onAction={() => close(r.id)}>Dismiss</ActionButton></div></div>)
    : <Empty title="No open reports">All clear.</Empty>}</Loaded>;
}
