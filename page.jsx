'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { db, q } from '@/lib/supabase';
import { day, formData, ugx } from '@/lib/format';
import { useApp } from '@/components/Providers';
import { ActionButton, Empty, Field, Form, Loaded, useData } from '@/components/ui';

const steps = [['awaiting_payment', 'Ordered'], ['payment_submitted', 'Payment sent'], ['paid', 'Confirmed'], ['fulfilled', 'Delivered']];

export default function Order() {
  const { id } = useParams();
  const { ready, user, notify } = useApp();
  const state = useData(async () => {
    if (!user) return {};
    const [order, settings] = await Promise.all([q(db.from('orders').select('*, order_items(*)').eq('id', id).maybeSingle()), q(db.from('settings').select('*').single())]);
    return { order, settings };
  }, [id, user?.id]);
  if (db && !ready) return <section className="wrap section"><Loaded state={{ loading: true }}>{() => null}</Loaded></section>;
  if (db && !user) return <section className="wrap section"><Empty title="Sign in to see this order"><Link className="btn primary" href="/account">Sign in</Link></Empty></section>;
  return <section className="wrap section narrow">
    <Link className="link no-print" href="/account/orders">← My orders</Link>
    <Loaded state={state} skeletons={1}>{({ order: o, settings: s }) => {
      if (!o) return <Empty title="Order not found">Check that you are signed in to the right account.</Empty>;
      const paid = ['paid', 'fulfilled'].includes(o.status), payable = ['awaiting_payment', 'payment_submitted'].includes(o.status);
      const at = steps.findIndex((x) => x[0] === o.status);
      const lines = [['mtn', 'MTN Mobile Money', s.mtn_number, s.mtn_name], ['airtel', 'Airtel Money', s.airtel_number, s.airtel_name]].filter((l) => l[2]);
      return <>
        {o.status !== 'cancelled' && <ol className="steps no-print">{steps.map(([k, label], i) => <li key={k} className={i <= at ? 'done' : ''}>{label}</li>)}</ol>}
        <div className="receipt"><h2>{paid ? 'Receipt' : 'Order summary'}</h2><p>Revolutionals Resonance · {o.ref}<br />{day(o.created_at)}</p><p>{o.buyer_name} · {o.phone}<br />{o.address}</p><hr />
          {o.order_items.map((i) => <div key={i.id} className="total small"><span>{i.qty} × {i.title} @ {ugx(i.unit_price)}</span><span>{ugx(i.qty * i.unit_price)}</span></div>)}<hr />
          <div className="total"><span>Total</span><b>{ugx(o.total)}</b></div>
          <p><strong>{paid ? `PAID on ${day(o.paid_at)} via ${o.method === 'mtn' ? 'MTN' : 'Airtel'} (${o.txn_id})` : o.status === 'cancelled' ? 'CANCELLED' : 'NOT PAID. This is not a receipt.'}</strong></p></div>
        {paid && <><p>{s.delivery_note}</p><button className="btn primary no-print" onClick={() => print()}>Print receipt</button></>}
        {payable && (lines.length ? <div className="panel pay no-print">
          {o.status === 'payment_submitted' && <p className="note">Payment <b>{o.txn_id}</b> is waiting for confirmation. If you typed it wrongly, submit it again.</p>}
          <h3>1. Send {ugx(o.total)}</h3><div className="networks">{lines.map((l) => <div key={l[0]} className={l[0]}><small>{l[1]}</small><b>{l[2]}</b><span>{l[3]}</span></div>)}</div>
          <p>Use <b>{o.ref}</b> as the reason. Check that the account name matches before you enter your PIN. Never share your PIN.</p>
          <h3>2. Enter the transaction ID</h3>
          <Form className="form bare" submit="Submit payment" onSubmit={async (f) => { const d = formData(f); await q(db.rpc('submit_payment', { p_order: o.id, p_method: d.method, p_txn: d.txn.trim() })); notify('Payment submitted. We will confirm it shortly.'); state.reload(); }}>
            <Field label="Paid with" as="select" name="method" defaultValue={o.method || lines[0][0]}>{lines.map((l) => <option key={l[0]} value={l[0]}>{l[1]}</option>)}</Field>
            <Field label="Transaction ID from your SMS" name="txn" required pattern="[A-Za-z0-9.]{6,40}" />
          </Form></div> : <p className="note">Payment numbers are not set up yet. Contact Revolutionals before sending money.</p>)}
        {o.status === 'awaiting_payment' && <p className="no-print"><ActionButton className="link danger" confirmText="Cancel this order?" onAction={async () => { await q(db.rpc('cancel_order', { p_order: o.id })); state.reload(); }}>Cancel order</ActionButton></p>}
      </>;
    }}</Loaded>
  </section>;
}
