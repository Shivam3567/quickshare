import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, RotateCcw, Send } from 'lucide-react';

import Alert from '../components/Alert';
import FileList from '../components/FileList';
import FilePicker from '../components/FilePicker';
import ProgressBar from '../components/ProgressBar';
import SharePanel from '../components/SharePanel';
import { ExpiredState } from '../components/PageStates';
import { createSendSession, getConfig } from '../lib/api';
import { formatBytes, pluralize, totalSize } from '../lib/format';
import { useCountdown } from '../hooks/useCountdown';
import { useSessionSocket } from '../hooks/useSessionSocket';

const DEFAULT_LIMITS = { maxFiles: 20, maxFileBytes: 200 * 1024 * 1024 };

export default function SendPage() {
  const [files, setFiles] = useState([]);
  const [phase, setPhase] = useState('select');
  const [progress, setProgress] = useState(0);
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');
  const [serverExpired, setServerExpired] = useState(false);
  const [limits, setLimits] = useState(DEFAULT_LIMITS);

  useEffect(() => {
    let cancelled = false;

    getConfig()
      .then((serverLimits) => {
        if (!cancelled) setLimits(serverLimits);
      })
      .catch(() => {
        // The defaults match the server and are good enough if this fails.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const countdown = useCountdown(session?.expiresAt);
  const expired = Boolean(session) && (serverExpired || countdown.expired);

  useSessionSocket(session?.id, {
    onExpired: () => setServerExpired(true),
  });

  const items = files.map(({ key, file }) => ({
    key,
    name: file.name,
    size: file.size,
  }));
  const size = totalSize(items);

  const addFiles = (incoming) => {
    setError('');
    setFiles((current) => [...current, ...incoming]);
  };

  const removeFile = (key) => {
    setFiles((current) => current.filter((item) => item.key !== key));
  };

  const sendFiles = async () => {
    if (files.length === 0 || phase === 'uploading') return;

    const formData = new FormData();
    for (const item of files) formData.append('files', item.file);

    setError('');
    setProgress(0);
    setPhase('uploading');

    try {
      const created = await createSendSession(formData, setProgress);
      setSession(created);
      setPhase('share');
    } catch (uploadError) {
      setError(uploadError.message);
      setPhase('select');
    }
  };

  const startOver = () => {
    setFiles([]);
    setSession(null);
    setPhase('select');
    setProgress(0);
    setError('');
    setServerExpired(false);
  };

  if (phase === 'share' && session && expired) {
    return (
      <div className="narrow">
        <ExpiredState
          title="This transfer link expired"
          message="Temporary files were deleted automatically. Select your files again to create a fresh link."
          action={
            <button type="button" className="btn btn-primary" onClick={startOver}>
              <RotateCcw size={16} /> Start a new transfer
            </button>
          }
        />
      </div>
    );
  }

  if (phase === 'share' && session) {
    return (
      <div className="narrow">
        <Link to="/" className="back-link">
          <ArrowLeft size={15} /> Back home
        </Link>

        <header className="page-head">
          <span className="eyebrow success">
            <CheckCircle2 size={14} /> Files uploaded
          </span>
          <h1 className="page-title">Your transfer is live</h1>
          <p className="page-sub">
            Scan the QR code or open the link on the device that needs the files.
          </p>
        </header>

        <SharePanel
          session={session}
          title="Scan to download"
          subtitle="Anyone with this link can download the files until the session expires."
          status="Link ready"
          live
          hint="Use your phone camera to scan. Both devices should be on the same Wi-Fi network."
        >
          <div className="share-files">
            <div className="section-label">
              <h3>Shared files</h3>
              <span>
                {pluralize(session.files.length, 'file')} &middot;{' '}
                {formatBytes(session.totalSize)}
              </span>
            </div>

            <FileList
              items={session.files.map((file) => ({
                key: file.id,
                name: file.name,
                size: file.size,
              }))}
            />
          </div>

          <div className="share-footer-actions">
            <button type="button" className="btn btn-secondary" onClick={startOver}>
              <RotateCcw size={16} /> New transfer
            </button>
            <Link className="btn btn-ghost" to="/">
              Done
            </Link>
          </div>
        </SharePanel>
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
          <Send size={14} /> Send a transfer
        </span>
        <h1 className="page-title">Share files in seconds</h1>
        <p className="page-sub">
          Choose one or more files, then share the generated link or QR code with the
          other device.
        </p>
      </header>

      <section className="card upload-card">
        <FilePicker
          onAdd={addFiles}
          onError={setError}
          currentCount={files.length}
          limits={limits}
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
              label={progress >= 1 ? 'Creating your link…' : 'Uploading files…'}
            />
            <p className="progress-note">Keep this tab open while your files upload.</p>
          </div>
        ) : (
          <div className="summary-bar">
            <span className="summary-text">
              {items.length > 0 ? (
                <>
                  <strong>{pluralize(items.length, 'file')}</strong> &middot;{' '}
                  {formatBytes(size)}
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
    </div>
  );
}
