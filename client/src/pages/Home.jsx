import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Download,
  Send,
  ShieldCheck,
  Sparkles,
  TimerReset,
  Wifi,
} from 'lucide-react';

const features = [
  {
    icon: Wifi,
    title: 'Direct & fast',
    copy: 'Transfers go straight through your local network.',
  },
  {
    icon: ShieldCheck,
    title: 'No account needed',
    copy: 'No sign-up, no installs, no cloud storage.',
  },
  {
    icon: TimerReset,
    title: 'Auto-deletes',
    copy: 'Files and links disappear when the session expires.',
  },
];

export default function Home() {
  return (
    <div className="home">
      <section className="hero">
        <span className="eyebrow">
          <Sparkles size={14} /> No sign-up &middot; No app install
        </span>

        <h1>
          Share Files.
          <br />
          <span className="gradient-text">Anywhere. Easily.</span>
        </h1>

        <p className="hero-sub">
          Move files between phones and computers on your network with a link or QR
          code. Transfers start instantly and files disappear when you&apos;re done.
        </p>
      </section>

      <section className="action-grid" aria-label="Choose a transfer direction">
        <Link to="/send" className="action-card action-send">
          <span className="action-icon">
            <Send size={26} />
          </span>

          <span className="action-body">
            <span className="action-title">Send files</span>
            <span className="action-copy">
              Pick files and share a link or QR code with another device.
            </span>
          </span>

          <span className="action-cta">
            SEND FILES <ArrowUpRight size={17} />
          </span>
        </Link>

        <Link to="/receive" className="action-card action-receive">
          <span className="action-icon">
            <Download size={26} />
          </span>

          <span className="action-body">
            <span className="action-title">Receive files</span>
            <span className="action-copy">
              Create a session and let another device upload files to you.
            </span>
          </span>

          <span className="action-cta">
            RECEIVE FILES <ArrowUpRight size={17} />
          </span>
        </Link>
      </section>

      <section className="feature-row" aria-label="How QuickShare works">
        {features.map(({ icon: Icon, title, copy }) => (
          <div className="feature" key={title}>
            <span className="feature-icon">
              <Icon size={18} />
            </span>
            <span>
              <span className="feature-title">{title}</span>
              <span className="feature-copy">{copy}</span>
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}
