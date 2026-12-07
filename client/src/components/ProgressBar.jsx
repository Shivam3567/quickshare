export default function ProgressBar({ value, label }) {
  const indeterminate = value === null;
  const percent = indeterminate ? 0 : Math.round(Math.max(0, Math.min(1, value || 0)) * 100);

  return (
    <div
      className="progress-wrap"
      role="progressbar"
      aria-label={label || 'Transfer progress'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : percent}
    >
      {label && (
        <div className="progress-label">
          <span>{label}</span>
          {!indeterminate && <span className="progress-percent">{percent}%</span>}
        </div>
      )}
      <div className={`progress-track${indeterminate ? ' is-indeterminate' : ''}`}>
        <div
          className="progress-fill"
          style={indeterminate ? undefined : { width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
