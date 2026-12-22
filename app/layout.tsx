import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from './parts/pieces.tsx';
import { demo, visitor } from './server.ts';
import { t } from './texts/fr.ts';
import './style.css';

const font = localFont({ src: './fonts/instrument-sans-latin-wght-normal.woff2', weight: '400 700', display: 'swap', variable: '--font' });

export const metadata: Metadata = { title: { default: t.title, template: `%s · ${t.title}` }, description: t.description };
export const viewport: Viewport = { colorScheme: 'light dark' };
// Every page depends on who visits and on what has just been built.
export const dynamic = 'force-dynamic';

export default async function Layout({ children }: { children: ReactNode }) {
  const person = await visitor();
  return (
    <html lang="fr" className={font.variable}>
      <body>
        <a className="skip" href="#contenu">{t.skip}</a>
        <header className="wide top">
          <Link className="logo" href="/"><Logo />{t.title}</Link>
          <nav aria-label="Principal">
            <Link className="roomy" href="/#projets">{t.nav.projects}</Link>
            <Link className="roomy" href="/comment-participer">{t.nav.how}</Link>
            {person
              ? <>{person.role === 'owner' && <Link href="/gestion">{t.nav.manage}</Link>}<Link href="/mes-taches">{t.nav.mine}</Link><Link className="me" href="/compte">{person.displayName}</Link></>
              : demo !== 'public' && <Link className="button" href="/connexion">{t.nav.signIn}</Link>}
          </nav>
        </header>
        <main id="contenu" tabIndex={-1}>{children}</main>
        <footer className="foot">
          <div className="wide">
            <p>{t.footer.licence}{demo && ` ${t.footer.demo}`}</p>
            <a href="https://github.com/Commonyard/platform">{t.footer.source}</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
