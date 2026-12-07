import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Loader2,
  TimerReset,
} from 'lucide-react';

import Alert from '../components/Alert';
import FileList from '../components/FileList';
import ProgressBar from '../components/ProgressBar';
import {
  ErrorState,
  ExpiredState,
  LoadingState,
} from '../components/PageStates';
import { archiveDownloadUrl, fileDownloadUrl, getSession } from '../lib/api';
import { formatBytes, pluralize } from '../lib/format';
import { useCountdown } from '../hooks/useCountdown';
import { useDownloader } from '../hooks/useDownloader';
import { useSessionSocket } from '../hooks/useSessionSocket';

export default function DownloadPage() {
  const { id } = useParams();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [serverExpired, setServerExpired] = useState(false);

  const { activeKey, progress, error: downloadError, download } = useDownloader();
  const countdown = useCountdown(session?.expiresAt);
  const expired = Boolean(session) && (serverExpired || countdown.expired);

  useSessionSocket(id, {
    onExpired: () => setServerExpired(true),
  });

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError(null);

    getSession(id)
      .then((data) => {
        if (cancelled) return;

        if (data.type !== 'send') {
          setError({
            message: 'This link is an upload page, not a download page.',
            status: 400,
          });
          return;
        }

        setSession(data);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError({ message: requestError.message, status: requestError.status });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const downloadFile = (file) => {
    download({
      key: file.id,
      url: fileDownloadUrl(session.id, file.id),
      filename: file.name,
    });
  };

  const downloadAll = () => {
    if (!session?.files.length) return;

    const multiple = session.files.length > 1;
    const firstFile = session.files[0];

    download({
      key: 'all',
      url: multiple
        ? archiveDownloadUrl(session.id)
        : fileDownloadUrl(session.id, firstFile.id),
      filename: multiple ? `QuickShare-${session.id}.zip` : firstFile.name,
    });
  };

  if (loading) {
    return (
      <div className="narrow">
        <LoadingState label="Opening the shared files…" />
      </div>
    );
  }

  if (error?.status === 404) {
    return (
      <div className="narrow">
        <ExpiredState
          title="Link unavailable"
          message="This transfer has expired or the link is incorrect. Ask the sender for a fresh link."
        />
      </div>
    );
  }

  if (error?.status === 400) {
    return (
      <div className="narrow">
        <ErrorState
          title="Not a download link"
          message={error.message}
          action={
            <Link className="btn btn-primary" to={`/u/${id}`}>
              <ArrowLeft size={16} /> Open upload page
            </Link>
          }
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className="narrow">
        <ErrorState
          title="Could not load the transfer"
          message={error.message}
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
          }
        />
      </div>
    );
  }

  if (expired) {
    return (
      <div className="narrow">
        <ExpiredState message="The sender's files have been deleted automatically. Ask them to share them again." />
      </div>
    );
  }

  if (!session) return null;

  const multiple = session.files.length > 1;
  const busy = activeKey !== null;

  return (
    <div className="narrow">
      <Link to="/" className="back-link">
        <ArrowLeft size={15} /> Back home
      </Link>

      <header className="page-head">
        <span className="eyebrow">
          <Download size={14} /> Files shared with you
        </span>
        <h1 className="page-title">
          {pluralize(session.files.length, 'file')} ready to download
        </h1>
        <p className="page-sub">
          {formatBytes(session.totalSize)} total &middot; Link expires in{' '}
          {countdown.label}
        </p>
      </header>

      <section className="card download-card">
        <div className="download-summary">
          <span className="download-summary-icon">
            <Download size={22} />
          </span>

          <span className="download-summary-text">
            <span className="download-summary-title">
              {multiple ? 'Download everything at once' : 'Ready to download'}
            </span>
            <span className="download-summary-meta">
              {multiple
                ? 'All files are packaged into a single ZIP archive.'
                : 'The file is ready whenever you are.'}
            </span>
          </span>

          <button
            type="button"
            className="btn btn-primary"
            onClick={downloadAll}
            disabled={busy || session.files.length === 0}
          >
            {busy ? (
              <Loader2 size={17} className="spin" />
            ) : (
              <Download size={17} />
            )}
            {busy ? 'DOWNLOADING…' : multiple ? 'DOWNLOAD ALL' : 'DOWNLOAD'}
          </button>
        </div>

        {busy && (
          <div className="upload-progress">
            <ProgressBar
              value={progress}
              label={activeKey === 'all' ? 'Preparing your ZIP archive…' : 'Downloading file…'}
            />
          </div>
        )}

        <Alert>{downloadError}</Alert>

        <div className="share-files">
          <div className="section-label">
            <h3>Files</h3>
            <span>{formatBytes(session.totalSize)}</span>
          </div>

          <FileList
            items={session.files.map((file) => ({
              key: file.id,
              name: file.name,
              size: file.size,
            }))}
            renderAction={(item) => {
              const file = session.files.find((entry) => entry.id === item.key);
              return (
                <button
                  type="button"
                  className="icon-button accent"
                  onClick={() => downloadFile(file)}
                  disabled={busy}
                  aria-label={`Download ${file.name}`}
                  title="Download file"
                >
                  {activeKey === item.key ? (
                    <Loader2 size={16} className="spin" />
                  ) : (
                    <Download size={16} />
                  )}
                </button>
              );
            }}
          />
        </div>

        <div className="notice">
          <TimerReset size={14} />
          Files are stored temporarily and deleted automatically after{' '}
          {countdown.label}.
        </div>
      </section>

      <div className="page-footnote">
        <AlertTriangle size={14} />
        Downloads can take a moment on slower networks. Keep this tab open.
      </div>
    </div>
  );
}
