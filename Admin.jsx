'use client';
import { db } from '@/lib/supabase';
import { useApp } from '../Providers';
import { Empty, Loaded, PageHeader, Tabs } from '../ui';
import Orders from './Orders';
import Review from './Review';
import Listings from './Listings';
import Reports from './Reports';
import Events from './Events';
import Settings from './Settings';

const views = { orders: ['Orders', Orders], review: ['Review queue', Review], listings: ['Listings', Listings], reports: ['Reports', Reports], events: ['Events', Events], settings: ['Payment settings', Settings] };

export default function Admin({ tab }) {
  const { ready, profile } = useApp();
  if (!db || !ready) return <section className="wrap section"><Loaded state={{ loading: true }}>{() => null}</Loaded></section>;
  // This only hides the screens. The database rules are what protect the data.
  if (!profile?.is_admin) return <section className="wrap section"><Empty title="Administrators only">Sign in with an admin account.</Empty></section>;
  const [, View] = views[tab] || views.orders;
  return <>
    <PageHeader eyebrow="Admin" title="Dashboard" />
    <section className="wrap section"><Tabs base="/admin" list={Object.entries(views).map(([k, v]) => [k, v[0]])} active={tab} /><View /></section>
  </>;
}
