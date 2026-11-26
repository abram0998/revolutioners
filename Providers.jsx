'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { db, q } from '@/lib/supabase';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export default function Providers({ children }) {
  const router = useRouter();
  const [session, setSession] = useState({ ready: false, user: null, profile: null });
  const [cart, setCart] = useState({});
  const [toast, setToast] = useState('');
  const timer = useRef();

  const notify = useCallback((message) => {
    setToast(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 4500);
  }, []);

  const loadUser = useCallback(async (user) => {
    let profile = null;
    try {
      if (user) profile = await q(db.from('profiles').select('*').eq('id', user.id).maybeSingle());
    } catch (e) { notify(e.message); }
    setSession({ ready: true, user, profile });
  }, [notify]);

  useEffect(() => {
    try { setCart(JSON.parse(localStorage.getItem('rr-cart')) || {}); } catch {}
    if (!db) return;
    let current;
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') router.push('/account/reset');
      const id = s?.user?.id ?? null;
      if (id === current) return;
      current = id;
      // Deferred: Supabase calls must not be awaited inside this callback.
      setTimeout(() => loadUser(s?.user ?? null));
    });
    return () => data.subscription.unsubscribe();
  }, [loadUser, router]);

  // The cart stores ids and quantities only; prices always come from the database.
  const saveCart = useCallback((update) => {
    setCart((old) => {
      const next = update(old);
      try { localStorage.setItem('rr-cart', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);
  const setQty = useCallback((id, qty) => saveCart((old) => {
    const next = { ...old };
    if (qty > 0) next[id] = Math.min(100, Math.floor(qty)); else delete next[id];
    return next;
  }), [saveCart]);
  const addToCart = (id, qty) => { setQty(id, (cart[id] || 0) + Math.max(1, qty || 1)); notify('Added to your cart.'); };
  const clearCart = useCallback(() => saveCart(() => ({})), [saveCart]);

  const needLogin = () => {
    if (session.user) return false;
    notify('Please sign in first.'); router.push('/account'); return true;
  };
  // Runs an action and shows any error as a message.
  const attempt = async (fn) => { try { await fn(); return true; } catch (e) { notify(e.message); return false; } };

  return (
    <Ctx.Provider value={{ ...session, cart, setQty, addToCart, clearCart, notify, needLogin, attempt, reloadProfile: () => loadUser(session.user) }}>
      {children}
      <div className={`toast ${toast ? 'show' : ''}`} role="status">{toast}</div>
    </Ctx.Provider>
  );
}
