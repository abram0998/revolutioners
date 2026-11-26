'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { db, q } from '@/lib/supabase';
import { day, formData, ugx } from '@/lib/format';
import { useApp } from '../Providers';
import { ActionButton, Badge, Empty, Field, Form, Loaded, PageHeader, Tabs, useData } from '../ui';
import AuthForms from './AuthForms';
import Submissions from './Submissions';

function Orders() {
  const { user } = useApp();
  const state = useData(() => q(db.from('orders').select('*').eq('buyer_id', user.id).order('created_at', { ascending: false })), [user.id]);
  return <Loaded state={state} skeletons={2}>{(orders) => orders.length ? orders.map((o) => <Link key={o.id} href={`/order/${o.id}`} className="item"><div className="grow"><b>{o.ref}</b><small>{day(o.created_at)}</small></div><b>{ugx(o.total)}</b><Badge status={o.status} /></Link>)
    : <Empty title="No orders yet"><Link className="btn primary" href="/books">Start browsing</Link></Empty>}</Loaded>;
}

function Sales() {
  const state = useData(() => q(db.rpc('my_sales')));
  return <Loaded state={state} skeletons={2}>{(sales) => sales.length ? <><p className="note">Revolutionals handles payment and will contact you about delivery and payout.</p>
    <div className="table-wrap"><table><thead><tr><th>Order</th><th>Item</th><th>Qty</th><th>Amount</th><th>Status</th></tr></thead><tbody>{sales.map((s, i) => <tr key={i}><td>{s.ref}</td><td>{s.title}</td><td>{s.qty}</td><td>{ugx(s.amount)}</td><td><Badge status={s.status} /></td></tr>)}</tbody></table></div></>
    : <Empty title="No paid sales yet">Sales appear after payment is confirmed.</Empty>}</Loaded>;
}

function Profile() {
  const { user, profile, notify, reloadProfile } = useApp();
  return <Form submit="Save" onSubmit={async (f) => { await q(db.from('profiles').update(formData(f)).eq('id', user.id)); await reloadProfile(); notify('Profile saved.'); }}>
    <Field label="Public name" name="full_name" required maxLength={80} defaultValue={profile.full_name} />
    <Field label="Phone (private)" name="phone" defaultValue={profile.phone || ''} />
    <Field label="Seller payout Mobile Money number (private)" name="payout_phone" defaultValue={profile.payout_phone || ''} />
  </Form>;
}

function NewPassword() {
  const { notify } = useApp();
  const router = useRouter();
  return <Form submit="Save password" onSubmit={async (f) => { await q(db.auth.updateUser(formData(f))); notify('Password updated.'); router.push('/account'); }}>
    <Field label="New password" name="password" type="password" minLength={8} required autoComplete="new-password" />
  </Form>;
}

const tabs = [['orders', 'My orders'], ['sell', 'Sell'], ['write', 'My writing'], ['music', 'My music'], ['sales', 'My sales'], ['profile', 'Profile']];

export default function Account({ tab }) {
  const { ready, user, profile, clearCart } = useApp();
  const router = useRouter();
  if (!db || !ready) return <section className="wrap section"><Loaded state={{ loading: true }}>{() => null}</Loaded></section>;
  if (!user) return <><PageHeader eyebrow="Join the resonance" title="Your creative home.">Sign in to buy, publish and sell.</PageHeader><section className="wrap section"><AuthForms /></section></>;
  if (!profile) return <section className="wrap section"><Empty title="Profile unavailable">Reload the page, or sign out and in again.<br /><button className="btn" onClick={() => db.auth.signOut()}>Sign out</button></Empty></section>;
  const View = { orders: <Orders />, sell: <Submissions key="sell" type="sell" />, write: <Submissions key="write" type="write" />, music: <Submissions key="music" type="music" />, sales: <Sales />, profile: <Profile />, reset: <NewPassword /> }[tab] || <Orders />;
  return <>
    <PageHeader eyebrow="My account" title={`Hello, ${profile.full_name}`} />
    <section className="wrap section"><Tabs base="/account" list={tabs} active={tab} />{View}
      <p><ActionButton className="link" onAction={async () => { await q(db.auth.signOut()); clearCart(); router.push('/'); }}>Sign out</ActionButton></p></section>
  </>;
}
