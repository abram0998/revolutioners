'use client';
import { db, q } from '@/lib/supabase';
import { formData } from '@/lib/format';
import { useApp } from '../Providers';
import { Field, Form, Loaded, useData } from '../ui';

const fields = [['mtn_number', 'MTN MoMo number or merchant code'], ['mtn_name', 'MTN registered name'], ['airtel_number', 'Airtel Money number or merchant code'], ['airtel_name', 'Airtel registered name'], ['delivery_note', 'Delivery note shown to paid buyers']];

export default function Settings() {
  const { notify } = useApp();
  const state = useData(() => q(db.from('settings').select('*').single()));
  return <Loaded state={state} skeletons={1}>{(s) => <Form submit="Save" onSubmit={async (f) => { await q(db.from('settings').update(formData(f)).eq('id', 1)); notify('Settings saved.'); }}>
    {fields.map(([name, label]) => <Field key={name} label={label} name={name} defaultValue={s[name]} />)}
  </Form>}</Loaded>;
}
