'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '@/lib/supabase';
import { useApp } from './Providers';

// Loads data and tracks loading, error and reload.
export function useData(load, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    if (!db) return;
    const run = ++latest.current;
    try { const data = await load(); if (run === latest.current) setState({ loading: false, data, error: null }); }
    catch (e) { if (run === latest.current) setState({ loading: false, data: null, error: e.message }); }
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setState({ loading: true, data: null, error: null }); reload(); }, [reload]);
  return { ...state, reload };
}

export function Loaded({ state, children, skeletons = 4 }) {
  if (!db) return <Empty title="Connect your database">Add your Supabase URL and key to <code>.env.local</code>, then restart the server. See README.md.</Empty>;
  if (state.loading) return <div className="grid" aria-label="Loading">{Array.from({ length: skeletons }, (_, i) => <div key={i} className="skeleton" />)}</div>;
  if (state.error) return <Empty title="Something went wrong">{state.error}<br /><button className="btn" onClick={state.reload}>Try again</button></Empty>;
  return children(state.data);
}

export const Empty = ({ title, children }) => <div className="empty"><h3>{title}</h3><div>{children}</div></div>;

export function PageHeader({ eyebrow, title, children }) {
  return <header className="page-header"><div className="wrap"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{children && <p>{children}</p>}</div></header>;
}

export const Badge = ({ status }) => <span className={`badge ${status}`}>{status.replace('_', ' ')}</span>;

export function ActionButton({ onAction, className = 'btn', confirmText, children }) {
  const { attempt } = useApp();
  const [busy, setBusy] = useState(false);
  return <button type="button" className={className} disabled={busy} onClick={async () => {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true); await attempt(onAction); setBusy(false);
  }}>{children}</button>;
}

export function Form({ onSubmit, children, submit, className = 'form' }) {
  const { attempt } = useApp();
  const [busy, setBusy] = useState(false);
  return <form className={className} onSubmit={async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true); await attempt(() => onSubmit(form)); setBusy(false);
  }}>{children}<button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : submit}</button></form>;
}

export function Field({ label, as: Tag = 'input', children, ...props }) {
  return <label className="field"><span>{label}</span><Tag {...props}>{children}</Tag></label>;
}

export function ReportButton({ type, item }) {
  const { needLogin, attempt, notify } = useApp();
  return <button type="button" className="link danger" onClick={() => attempt(async () => {
    if (needLogin()) return;
    const reason = prompt(`Why are you reporting “${item.title}”? (at least 5 characters)`)?.trim();
    if (!reason) return;
    if (reason.length < 5) return notify('Please give a little more detail.');
    const { error } = await db.from('reports').insert({ item_type: type, item_id: item.id, item_title: item.title, reason: reason.slice(0, 1000) });
    if (error) throw new Error(error.message);
    notify('Report sent to the administrators.');
  })}>⚑ Report</button>;
}

export const Tabs = ({ base, list, active }) => (
  <nav className="tabs">{list.map(([key, label]) => <Link key={key} href={`${base}/${key}`} className={key === active ? 'on' : ''}>{label}</Link>)}</nav>
);
