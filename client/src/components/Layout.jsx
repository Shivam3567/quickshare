import { Link, Outlet } from 'react-router-dom';
import { ShieldCheck, Zap } from 'lucide-react';

export default function Layout() {
  return (
    <div className="app-shell">
      <header className="site-header">
        <Link to="/" className="brand" aria-label="QuickShare home">
          <span className="brand-mark">
            <Zap size={18} strokeWidth={2.6} />
          </span>
          <span className="brand-name">
            Quick<span>Share</span>
          </span>
        </Link>

        <span className="header-note">
          <ShieldCheck size={15} /> Temporary &amp; private
        </span>
      </header>

      <main className="page">
        <Outlet />
      </main>

      <footer className="site-footer">
        <span>QuickShare</span>
        <span className="footer-dot" />
        <span>Local network transfer</span>
        <span className="footer-dot" />
        <span>Files auto-delete</span>
      </footer>
    </div>
  );
}
