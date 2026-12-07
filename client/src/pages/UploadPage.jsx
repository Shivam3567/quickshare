import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Send,
  UploadCloud,
} from 'lucide-react';

import Alert from '../components/Alert';
import FileList from '../components/FileList';
import FilePicker from '../components/FilePicker';
import ProgressBar from '../components/ProgressBar';
import {
  ErrorState,
  ExpiredState,
  LoadingState,
} from '../components/PageStates';
import { getSession, uploadToReceiveSession } from '../lib/api';
import { formatBytes, pluralize, totalSize } from '../lib/format';
import { useCountdown } from '../hooks/useCountdown';
import { useSessionSocket } from '../hooks/useSessionSocket';

export default function UploadPage() {
  const { id } = useParams();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [files, setFiles] = useState([]);
  const [phase, setPhase] = useState('select');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [sentFiles, setSentFiles] = useState([]);
  const [serverExpired, setServerExpired] = useState(false);
  const [uploadExpired, setUploadExpired] = useState(false);

  const countdown = useCountdown(session?.expiresAt);
  const expired =
    Boolean(session) && (serverExpired || uploadExpired || countdown.expired);

  useSessionSocket(id, {
    onExpired: () => setServerExpired(true),
  });

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setLoadError(null);

    getSession(id)
      .then((data) => {
        if (cancelled) return;

        if (data.type !== 'receive') {
          setLoadError({
            message: 'This link opens a file download, not an upload page.',
            status: 400,
          });
          return;
        }

        setSession(data);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setLoadError({ message: requestError.message, status: requestError.status });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const items = files.map(({ key, file }) => ({
    key,
    name: file.name,
    size: file.size,
  }));

  const addFiles = (incoming) => {
    setError('');
    setFiles((current) => [...current, ...incoming]);
  };

  const removeFile = (key) => {
    setFiles((current) => current.filter((item) => item.key !== key));
  };

  const sendFiles = async () => {
    if (!files.length || phase === 'uploading') return;

    const formData = new FormData();
    for (const item of files) formData.append('files', item.file);

    setError('');
    setProgress(0);
    setPhase('uploading');

    try {
      await uploadToReceiveSession(id, formData, setProgress);
      setSentFiles(items);
      setFiles([]);
      setPhase('success');
    } catch (uploadError) {
      if (uploadError.status === 404 || uploadError.status === 410) {
        setUploadExpired(true);
      } else {
        setError(uploadError.message);
      }
      setPhase('select');
    }
  };

  if (loading) {
    return (
      <div className="narrow">
        <LoadingState label="Opening the upload page…" />
      </div>
    );
  }

  if (loadError?.status === 404 || uploadExpired) {
    return (
      <div className="narrow">
        <ExpiredState
          title="Upload link is no longer active"
          message="The receiving device's session has expired. Ask them to create a new one and share a fresh link."
        />
      </div>
    );
  }

  if (loadError?.status === 400) {
    return (
      <div className="narrow">
        <ErrorState
          title="Not an upload link"
          message={loadError.message}
          action={
            <Link className="btn btn-primary" to={`/s/${id}`}>
              <Download size={16} /> Open download page
            </Link>
          }
        />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="narrow">
        <ErrorState
          title="Could not load the upload page"
          message={loadError.message}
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
          title="Upload link is no longer active"
          message="The receiving session expired while you were here. Ask the other device to create a new link."
        />
      </div>
    );
  }

  if (!session) return null;

  if (phase === 'success') {
    return (
      <div className="narrow">
        <header className="page-head success-head">
          <span className="eyebrow success">
            <CheckCircle2 size={14} /> Transfer complete
          </span>
          <h1 className="page-title">Files sent!</h1>
          <p className="page-sub">
            The receiving device has been notified and can download the files now.
            You can close this page.
          </p>
        </header>

        <section className="card success-card">
          <span className="success-badge">
            <CheckCircle2 size={30} />
          </span>

          <div className="share-files success-files">
            <div className="section-label">
              <h3>Sent files</h3>
              <span>
                {pluralize(sentFiles.length, 'file')} &middot;{' '}
                {formatBytes(totalSize(sentFiles))}
              </span>
            </div>
            <FileList items={sentFiles} />
          </div>

          <div className="success-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setPhase('select');
                setSentFiles([]);
                setProgress(0);
              }}
            >
              <Send size={16} /> Send more files
            </button>
            <Link className="btn btn-secondary" to="/">
              Done
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="narrow">
      <Link to="/" className="back-link">
        <ArrowLeft size={15} /> Back home
      </Link>

      <header className="page-head">
        <span className="eyebrow">
          <UploadCloud size={14} /> Upload request
        </span>
        <h1 className="page-title">Send files to this device</h1>
        <p className="page-sub">
          Choose files to send to the device that shared this link. They will appear
          there instantly.
        </p>
      </header>

      <section className="card upload-card">
        <FilePicker
          onAdd={addFiles}
          onError={setError}
          currentCount={files.length}
          limits={session.limits}
          disabled={phase === 'uploading'}
        />

        {items.length > 0 && (
          <div className="selected-files">
            <FileList
              items={items}
              onRemove={removeFile}
              disabled={phase === 'uploading'}
            />
          </div>
        )}

        {phase === 'uploading' ? (
          <div className="upload-progress">
            <ProgressBar
              value={progress}
              label={progress >= 1 ? 'Finishing upload…' : 'Sending files…'}
            />
            <p className="progress-note">
              Keep this tab open until the transfer completes.
            </p>
          </div>
        ) : (
          <div className="summary-bar">
            <span className="summary-text">
              {items.length > 0 ? (
                <>
                  <strong>{pluralize(items.length, 'file')}</strong> &middot;{' '}
                  {formatBytes(totalSize(items))}
                </>
              ) : (
                'No files selected yet'
              )}
            </span>

            <button
              type="button"
              className="btn btn-primary btn-large"
              onClick={sendFiles}
              disabled={items.length === 0}
            >
              <Send size={17} /> SEND FILES
            </button>
          </div>
        )}

        <Alert>{error}</Alert>
      </section>

      <p className="page-footnote">
        Transferring directly over your local network. Files are removed when the
        session expires.
      </p>
    </div>
  );
}
