import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Loader2, TimerOff } from 'lucide-react';

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="state-card card" role="status">
      <span className="state-icon soft">
        <Loader2 size={24} className="spin" />
      </span>
      <p className="state-copy">{label}</p>
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, action }) {
  return (
    <div className="state-card card" role="alert">
      <span className="state-icon danger">
        <AlertTriangle size={24} />
      </span>
      <h1 className="state-title">{title}</h1>
      {message && <p className="state-copy">{message}</p>}
      <div className="state-actions">
        {action || (
          <Link className="btn btn-primary" to="/">
            <ArrowLeft size={16} /> Back home
          </Link>
        )}
      </div>
    </div>
  );
}

export function ExpiredState({
  title = 'This link has expired',
  message = 'For privacy, temporary files are deleted automatically. Start a new transfer to share again.',
  action,
}) {
  return (
    <div className="state-card card">
      <span className="state-icon warning">
        <TimerOff size={24} />
      </span>
      <h1 className="state-title">{title}</h1>
      <p className="state-copy">{message}</p>
      <div className="state-actions">
        {action || (
          <>
            <Link className="btn btn-primary" to="/">
              <ArrowLeft size={16} /> Back home
            </Link>
            <Link className="btn btn-secondary" to="/send">
              Start a new transfer
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
