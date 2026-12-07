import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';

import Layout from './components/Layout';
import Home from './pages/Home';
import SendPage from './pages/SendPage';
import DownloadPage from './pages/DownloadPage';
import ReceivePage from './pages/ReceivePage';
import ReceiveOwnerPage from './pages/ReceiveOwnerPage';
import UploadPage from './pages/UploadPage';
import NotFound from './pages/NotFound';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="send" element={<SendPage />} />
          <Route path="receive" element={<ReceivePage />} />
          <Route path="s/:id" element={<DownloadPage />} />
          <Route path="r/:id" element={<ReceiveOwnerPage />} />
          <Route path="u/:id" element={<UploadPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
