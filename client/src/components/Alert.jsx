import { AlertCircle } from 'lucide-react';

export default function Alert({ children }) {
  if (!children) return null;

  return (
    <div className="alert" role="alert">
      <AlertCircle size={16} />
      <span>{children}</span>
    </div>
  );
}
