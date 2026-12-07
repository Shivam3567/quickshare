import { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { formatBytes } from '../lib/format';

export default function FilePicker({
  onAdd,
  onError,
  currentCount = 0,
  limits,
  disabled = false,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const maxFiles = limits?.maxFiles ?? 20;
  const maxFileBytes = limits?.maxFileBytes ?? 200 * 1024 * 1024;

  const acceptFiles = (fileList) => {
    if (disabled) return;

    const incoming = Array.from(fileList || []);
    if (incoming.length === 0) return;

    const remaining = maxFiles - currentCount;
    if (remaining <= 0) {
      onError?.(`You can add up to ${maxFiles} files per transfer.`);
      return;
    }

    const oversized = incoming.find((file) => file.size > maxFileBytes);
    if (oversized) {
      onError?.(`"${oversized.name}" is larger than ${formatBytes(maxFileBytes)}.`);
      return;
    }

    const accepted = incoming.slice(0, remaining);
    if (incoming.length > remaining) {
      onError?.(`Only ${remaining} more file${remaining === 1 ? '' : 's'} can be added.`);
    }

    onAdd(
      accepted.map((file) => ({
        key:
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
      })),
    );
  };

  return (
    <>
      <button
        type="button"
        className={`dropzone${dragging ? ' is-dragging' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragEnter={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          acceptFiles(event.dataTransfer.files);
        }}
        disabled={disabled}
      >
        <span className="dropzone-icon">
          <UploadCloud size={24} />
        </span>
        <span className="dropzone-title">
          {currentCount > 0 ? 'Add more files' : 'Click to browse or drop files here'}
        </span>
        <span className="dropzone-hint">
          Up to {maxFiles} files &middot; {formatBytes(maxFileBytes)} each
        </span>
      </button>

      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          acceptFiles(event.target.files);
          event.target.value = '';
        }}
      />
    </>
  );
}
