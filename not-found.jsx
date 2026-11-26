import Link from 'next/link';

export default function NotFound() {
  return <section className="wrap section"><div className="empty"><h3>Page not found</h3><Link className="btn primary" href="/">Go home</Link></div></section>;
}
