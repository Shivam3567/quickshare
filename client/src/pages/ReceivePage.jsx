import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

import { ErrorState } from '../components/PageStates';
import { createReceiveSession } from '../lib/api';

export default function ReceivePage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    setError('');

    createReceiveSession()
      .then((session) => {
        if (!cancelled) navigate(`/r/${session.id}`, { replace: true });
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      });

    return () => {
      cancelled = true;
    };
  }, [navigate, attempt]);

  if (error) {
    return (
      <div className="narrow">
        <ErrorState
          title="Could not start a receiving session"
          message={error}
          action={
            <>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setAttempt((value) => value + 1)}
              >
                Try again
              </button>
              <Link className="btn btn-secondary" to="/">
                Back home
              </Link>
            </>
          }
        />
      </div>
    );
  }

  return (
    <div className="narrow">
      <div className="state-card card" role="status">
        <span className="state-icon soft">
          <Loader2 size={24} className="spin" />
        </span>
        <h1 className="state-title">Setting up your session</h1>
        <p className="state-copy">Creating a unique link and QR code…</p>
      </div>
    </div>
  );
}
