'use client';
import { db, q } from '@/lib/supabase';
import { day, formData } from '@/lib/format';
import { ActionButton, Empty, Field, Form, Loaded, useData } from '../ui';

export default function Events() {
  const state = useData(() => q(db.from('events').select('*').order('starts_at', { ascending: false })));
  return <div className="split">
    <Form submit="Add event" onSubmit={async (f) => { const d = formData(f); await q(db.from('events').insert({ ...d, starts_at: new Date(d.starts_at).toISOString() })); f.reset(); state.reload(); }}>
      <Field label="Title" name="title" required minLength={2} maxLength={140} />
      <Field label="Date and time" name="starts_at" type="datetime-local" required />
      <Field label="Location" name="location" required />
      <Field label="Description" as="textarea" name="description" />
    </Form>
    <div><Loaded state={state} skeletons={2}>{(events) => events.length ? events.map((e) => <div key={e.id} className="item"><div className="grow"><b>{e.title}</b><small>{day(e.starts_at)} · {e.location}</small></div><ActionButton className="link danger" confirmText="Delete this event?" onAction={async () => { await q(db.from('events').delete().eq('id', e.id)); state.reload(); }}>Delete</ActionButton></div>) : <Empty title="No events yet">Add your first one.</Empty>}</Loaded></div>
  </div>;
}
