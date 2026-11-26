'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useApp } from './Providers';

const links = [['/books', 'Books'], ['/reads', 'Reads'], ['/music', 'Music'], ['/instruments', 'Instruments'], ['/merch', 'Merch'], ['/events', 'Events']];

export default function Header() {
  const path = usePathname();
  const { user, profile, cart } = useApp();
  const [open, setOpen] = useState(false);
  const [logo, setLogo] = useState(false);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  useEffect(() => setOpen(false), [path]);
  // Show the logo only if the file exists.
  useEffect(() => { const i = new Image(); i.onload = () => setLogo(true); i.src = '/images/revolutionals-logo.png'; }, []);
  const item = ([href, label]) => <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}>{label}</Link>;
  return (
    <header className="topbar">
      <div className="wrap bar">
        <Link href="/" className="brand">
          {logo ? <img src="/images/revolutionals-logo.png" alt="" /> : <span className="mark">R</span>}
          <span><strong>REVOLUTIONALS</strong><small>RESONANCE</small></span>
        </Link>
        <nav className={open ? 'open' : ''}>
          {links.map(item)}
          {profile?.is_admin && item(['/admin', 'Admin'])}
        </nav>
        <div className="actions">
          <Link href="/cart" className="cart-pill" aria-label={`Cart, ${count} items`}>Cart <b>{count}</b></Link>
          <Link href="/account" className="btn gold small">{user ? 'Account' : 'Sign in'}</Link>
          <button className="menu" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">{open ? '✕' : '☰'}</button>
        </div>
      </div>
    </header>
  );
}
