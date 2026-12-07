import { Fragment, useState } from 'react';
import { Check, Clock, Copy, Link2, QrCode, Smartphone } from 'lucide-react';
import { useCopy } from '../hooks/useCopy';
import { useCountdown } from '../hooks/useCountdown';

export default function SharePanel({
  session,
  title,
  subtitle,
  status,
  live = false,
  hint,
  children,
}) {
  const { copied, copy } = useCopy();
  const [copyFailed, setCopyFailed] = useState(false);
  const countdown = useCountdown(session.expiresAt);

  const handleCopy = async () => {
    const succeeded = await copy(session.shareUrl);
    setCopyFailed(!succeeded);
  };

  // Allow long links to wrap at "/" on narrow screens without adding
  // characters to the text that the user copies.
  const urlParts = session.shareUrl.split(/(?<=\/)/);

  return (
    <section className="card share-card">
      <header className="share-head">
        <span className="eyebrow">
          <QrCode size={14} /> Scan or share link
        </span>
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </header>

      <div className="share-grid">
        <div className="qr-frame">
          <img
            src={session.qr}
            alt="QR code that opens this transfer"
            width="440"
            height="440"
          />
        </div>

        <div className="share-details">
          <div className="link-box">
            <Link2 size={16} className="link-icon" />
            <span className="link-text" title={session.shareUrl}>
              {urlParts.map((part, index) => (
                <Fragment key={`${part}-${index}`}>
                  {part}
                  {index < urlParts.length - 1 && <wbr />}
                </Fragment>
              ))}
            </span>
            <button type="button" className="copy-btn" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>

          {copyFailed && (
            <p className="copy-failed">Could not copy automatically — select the link above.</p>
          )}

          <div className="share-meta-row">
            <span className="expiry-pill">
              <Clock size={13} /> Expires in {countdown.label}
            </span>

            {status && (
              <span className={`live-status${live ? ' is-live' : ''}`}>
                {live && <span className="pulse-dot" />}
                {status}
              </span>
            )}
          </div>

          <p className="hint">
            <Smartphone size={14} />
            {hint ||
              'Open this link or scan the QR code on another device connected to the same network.'}
          </p>
        </div>
      </div>

      {children}
    </section>
  );
}
