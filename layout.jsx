import '@fontsource-variable/fraunces';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/dm-sans';
import './globals.css';
import Link from 'next/link';
import Providers from '@/components/Providers';
import Header from '@/components/Header';

export const metadata = {
  title: { default: 'Revolutionals Resonance | Read. Listen. Discover.', template: '%s | Revolutionals Resonance' },
  description: 'Revolutionals Resonance connects readers, writers, musicians and creative communities.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <Providers>
          <Header />
          <main>{children}</main>
          <footer>
            <div className="wrap foot">
              <div><strong>REVOLUTIONALS RESONANCE</strong><p>Part of Revolutionals Creative Collective.<br />Write. Perform. Transform.</p></div>
              <div><h4>Explore</h4><Link href="/books">Bookshop</Link><Link href="/reads">Reads</Link><Link href="/music">Music</Link><Link href="/events">Events</Link></div>
              <div><h4>Community</h4><Link href="/account">Join</Link><Link href="/terms">Terms &amp; copyright</Link><a href="mailto:Executive@revolutionalscreative.com?subject=Resonance%20Community%20Enquiry">Contact us</a></div>
            </div>
            <p className="wrap copyright">© 2026 Revolutionals Creative Collective</p>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
