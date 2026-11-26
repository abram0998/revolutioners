'use client';
import { db, q } from '@/lib/supabase';
import { day, ugx } from '@/lib/format';
import { ActionButton, Badge, Empty, Loaded, useData } from '../ui';

const actions = { payment_submitted: [['paid', 'Confirm payment'], ['awaiting_payment', 'Payment not found'], ['cancelled', 'Cancel']], awaiting_payment: [['cancelled', 'Cancel']], paid: [['fulfilled', 'Mark delivered'], ['cancelled', 'Cancel (refund buyer)']] };
const rank = { payment_submitted: 0, paid: 1, awaiting_payment: 2, fulfilled: 3, cancelled: 4 };

export default function Orders() {
  const state = useData(async () => {
    const orders = await q(db.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(200));
    const ids = [...new Set(orders.flatMap((o) => o.order_items.map((i) => i.seller_id)).filter(Boolean))];
    const sellers = ids.length ? await q(db.from('profiles').select('id,full_name,payout_phone').in('id', ids)) : [];
    return { orders: orders.sort((a, b) => rank[a.status] - rank[b.status]), sellers: Object.fromEntries(sellers.map((s) => [s.id, s])) };
  });
  return <Loaded state={state}>{({ orders, sellers }) => <>
    <div className="stats">{[['To confirm', orders.filter((o) => o.status === 'payment_submitted').length], ['To deliver', orders.filter((o) => o.status === 'paid').length], ['Confirmed sales', ugx(orders.filter((o) => ['paid', 'fulfilled'].includes(o.status)).reduce((s, o) => s + Number(o.total), 0))]].map(([l, v]) => <div key={l}><small>{l}</small><b>{v}</b></div>)}</div>
    <p className="note">Before confirming, check the transaction ID <b>and amount</b> in your Mobile Money statement.{orders.length === 200 && ' Showing the latest 200 orders, including in the totals.'}</p>
    {orders.length ? orders.map((o) => <div key={o.id} className="panel"><div className="total"><b>{o.ref} · {ugx(o.total)}</b><Badge status={o.status} /></div><p>{o.buyer_name} · {o.phone} · {o.address}<br /><small>{day(o.created_at)}</small></p>
      {o.txn_id && <p><b>{o.method?.toUpperCase()} transaction {o.txn_id}</b></p>}
      <ul>{o.order_items.map((i) => { const s = sellers[i.seller_id]; return <li key={i.id}>{i.qty} × {i.title}{s && ` (seller: ${s.full_name}, ${s.payout_phone || 'no payout number'})`}</li>; })}</ul>
      <div className="row-actions">{(actions[o.status] || []).map(([to, label]) => <ActionButton key={to} className={`btn small ${to === 'cancelled' ? 'warn' : 'primary'}`} confirmText={`${label}: ${o.ref}?`} onAction={async () => { await q(db.rpc('admin_set_order', { p_order: o.id, p_status: to })); state.reload(); }}>{label}</ActionButton>)}</div></div>)
      : <Empty title="No orders yet">New orders appear here.</Empty>}
  </>}</Loaded>;
}
