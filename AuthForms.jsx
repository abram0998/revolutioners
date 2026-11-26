'use client';
import { useState } from 'react';
import { db, q } from '@/lib/supabase';
import { formData } from '@/lib/format';
import { useApp } from '../Providers';
import { Field, Form } from '../ui';

export default function AuthForms() {
  const { notify, attempt } = useApp();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const emailField = <Field label="Email" name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />;
  return <div className="auth panel">
    <div className="chips">{[['signin', 'Sign in'], ['signup', 'Create account']].map(([k, l]) => <button key={k} className={mode === k ? 'on' : ''} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}</div>
    {mode === 'signin' ? <>
      <Form key="in" className="form bare" submit="Sign in" onSubmit={async (f) => { await q(db.auth.signInWithPassword(formData(f))); notify('Welcome back.'); }}>
        {emailField}<Field label="Password" name="password" type="password" required autoComplete="current-password" />
      </Form>
      <button className="link" onClick={() => attempt(async () => {
        if (!email.trim()) return notify('Type your email above first.');
        await q(db.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${location.origin}/account/reset` })); notify('Check your email for the reset link.');
      })}>Forgot password?</button>
    </> : <Form key="up" className="form bare" submit="Create account" onSubmit={async (f) => {
      const d = formData(f);
      const r = await q(db.auth.signUp({ email: d.email, password: d.password, options: { data: { full_name: d.full_name }, emailRedirectTo: `${location.origin}/account` } }));
      notify(r.session ? 'Account created.' : 'Check your email to confirm your account.'); f.reset(); setEmail('');
    }}>
      <Field label="Name (shown publicly on your work)" name="full_name" required maxLength={80} autoComplete="name" />
      {emailField}<Field label="Password (8 characters or more)" name="password" type="password" required minLength={8} autoComplete="new-password" />
    </Form>}
  </div>;
}
