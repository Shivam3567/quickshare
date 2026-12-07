import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Inbox, Loader2, Send } from 'lucide-react';

import Alert from '../components/Alert';
import FileList from '../components/FileList';
import ProgressBar from '../components/ProgressBar';
import SharePanel from '../components/SharePanel';
import {
  ErrorState,
  ExpiredState,
  LoadingState,
} from '../components/PageStates';
import { archiveDownloadUrl, fileDownloadUrl, getSession } from '../lib/api';
import { formatBytes, pluralize, totalSize } from '../lib/format';
import { useCountdown } from '../hooks/useCountdown';
import { useDownloader } from '../hooks/useDownloader';
import { useSessionSocket } from '../hooks/useSessionSocket';

function mergeFiles(existing, incoming) {
  const byId = new Map(existing.map((file) => [file.id, file]));
  for (const file of incoming) byId.set(file.id, file);
  return [...byId.values()];
}

export default function ReceiveOwnerPage() {
  const { id } = useParams();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [serverExpired, setServerExpired] = useState(false);

  const { activeKey, progress, error: downloadError, download } = useDownloader();
  const countdown = useCountdown(session?.expiresAt);
  const expired = Boolean(session) && (serverExpired || countdown.expired);

  useSessionSocket(id, {
    onFiles: (payload) => {
      setSession((current) => {
        if (!current) return current;
        const files = mergeFiles(current.files, payload.files || []);
        return {
          ...current,
          files,
          totalSize: totalSize(files),
          expiresAt: payload.expiresAt || current.expiresAt,
        };
      });
    },
    onExpired: () => setServerExpired(true),
  });

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError(null);

    getSession(id)
      .then((data) => {
        if (cancelled) return;

        if (data.type !== 'receive') {
          setError({
            message: 'This link is a download page, not a receiving session.',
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

    const firstFile = session.files[0];

    download({
      key: 'all',
      url:
        session.files.length > 1
          ? archiveDownloadUrl(session.id)
          : fileDownloadUrl(session.id, firstFile.id),
      filename:
        session.files.length > 1
          ? `QuickShare-received-${session.id.slice(0, 6)}.zip`
          : firstFile.name,
    });
  };

  if (loading) {
    return (
      <div className="narrow">
        <LoadingState label="Loading your receiving session…" />
      </div>
    );
  }

  if (error?.status === 404) {
    return (
      <div className="narrow">
        <ExpiredState
          title="Receiving session expired"
          message="This session no longer exists. Any files that were sent have been deleted."
          action={
            <Link className="btn btn-primary" to="/receive">
              <Inbox size={16} /> Start a new session
            </Link>
          }
        />
      </div>
    );
  }

  if (error?.status === 400) {
    return (
      <div className="narrow">
        <ErrorState
          title="Not a receiving link"
          message={error.message}
          action={
            <Link className="btn btn-primary" to={`/s/${id}`}>
              <Download size={16} /> Open download page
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
          title="Could not load the session"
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
        <ExpiredState
          title="Receiving session expired"
          message="The link is no longer active and any received files have been deleted automatically."
          action={
            <Link className="btn btn-primary" to="/receive">
              <Inbox size={16} /> Start a new session
            </Link>
          }
        />
      </div>
    );
  }

  if (!session) return null;

  const busy = activeKey !== null;
  const fileCount = session.files.length;

  return (
    <div className="narrow">
      <Link to="/" className="back-link">
        <ArrowLeft size={15} /> Back home
      </Link>

      <header className="page-head">
        <span className="eyebrow">
          <Inbox size={14} /> Receiving session
        </span>
        <h1 className="page-title">Ready to receive files</h1>
        <p className="page-sub">
          Keep this page open. Files sent through your link will appear below
          instantly.
        </p>
      </header>

      <SharePanel
        session={session}
        title="Scan to send files"
        subtitle="Use the other device to scan this code or open the link, choose files, and send them to you."
        status="Listening for files"
        live
        hint="The other device can send files until this session expires. Files arrive here in real time."
      >
        <div className="share-files">
          <div className="section-label">
            <h3>Received files</h3>
            {fileCount > 0 && (
              <span>
                {pluralize(fileCount, 'file')} &middot;{' '}
                {formatBytes(session.totalSize)}
              </span>
            )}
          </div>

          {fileCount === 0 ? (
            <div className="waiting-card">
              <span className="waiting-icon">
                <Inbox size={26} />
              </span>
              <h3>Waiting for files…</h3>
              <p>
                When someone sends files through your link, they will show up here
                without refreshing.
              </p>
            </div>
          ) : (
            <>
              <div className="download-summary compact">
                <span className="download-summary-icon">
                  <Download size={20} />
                </span>
                <span className="download-summary-text">
                  <span className="download-summary-title">Files arrived</span>
                  <span className="download-summary-meta">
                    {pluralize(fileCount, 'file')} &middot;{' '}
                    {formatBytes(session.totalSize)}
                  </span>
                </span>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={downloadAll}
                  disabled={busy}
                >
                  {busy ? (
                    <Loader2 size={17} className="spin" />
                  ) : (
                    <Download size={17} />
                  )}
                  {busy ? 'DOWNLOADING…' : fileCount > 1 ? 'DOWNLOAD ALL' : 'DOWNLOAD'}
                </button>
              </div>

              {busy && (
                <div className="upload-progress">
                  <ProgressBar
                    value={progress}
                    label={
                      activeKey === 'all'
                        ? 'Preparing your ZIP archive…'
                        : 'Downloading file…'
                    }
                  />
                </div>
              )}

              <Alert>{downloadError}</Alert>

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
            </>
          )}
        </div>

        <div className="share-footer-actions">
          <Link className="btn btn-secondary" to="/receive">
            <Send size={16} /> Start another session
          </Link>
          <Link className="btn btn-ghost" to="/">
            Done
          </Link>
        </div>
      </SharePanel>
    </div>
  );
}
