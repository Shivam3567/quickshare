import { useCallback, useState } from 'react';
import { downloadWithProgress } from '../lib/download';

/** Tracks which file is downloading and its real progress (0..1, or null if unknown). */
export function useDownloader() {
  const [activeKey, setActiveKey] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const download = useCallback(async ({ key, url, filename }) => {
    setActiveKey(key);
    setProgress(0);
    setError('');

    try {
      await downloadWithProgress(url, filename, setProgress);
    } catch (downloadError) {
      setError(downloadError.message);
    } finally {
      setActiveKey(null);
      setProgress(0);
    }
  }, []);

  return { activeKey, progress, error, download, clearError: () => setError('') };
}
