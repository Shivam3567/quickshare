import { File as FileIcon, X } from 'lucide-react';
import { formatBytes } from '../lib/format';

export default function FileList({ items, onRemove, renderAction, disabled = false }) {
  if (!items.length) return null;

  return (
    <ul className="file-list">
      {items.map((item) => (
        <li className="file-row" key={item.key}>
          <span className="file-icon">
            <FileIcon size={18} />
          </span>

          <span className="file-info">
            <span className="file-name" title={item.name}>
              {item.name}
            </span>
            <span className="file-meta">{formatBytes(item.size)}</span>
          </span>

          {(onRemove || renderAction) && (
            <span className="file-actions">
              {renderAction?.(item)}

              {onRemove && (
                <button
                  type="button"
                  className="icon-button danger"
                  onClick={() => onRemove(item.key)}
                  disabled={disabled}
                  aria-label={`Remove ${item.name}`}
                  title="Remove file"
                >
                  <X size={16} />
                </button>
              )}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
