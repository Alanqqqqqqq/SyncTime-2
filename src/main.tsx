// --- 全域攔截 fetch，自動把本機 API 導向 ngrok 並加上略過警告標頭 ---
const originalFetch = window.fetch;
(window.fetch as any) = async (input: RequestInfo | URL, init?: RequestInit) => {
  let url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  
  if (url.includes('/api/')) {
    const apiPath = url.includes('api/') ? url.substring(url.indexOf('/api/')) : '/api/trips';
    url = `https://mobility-outtakes-tainted.ngrok-free.dev${apiPath}`;
  }

  // 自動幫所有請求加上 ngrok 略過警告與跨域標頭
  const newInit: RequestInit = {
    ...init,
    headers: {
      ...(init?.headers || {}),
      'ngrok-skip-browser-warning': 'true',
    },
  };
  
  return originalFetch(url, newInit);
};
// ------------------------------------------------

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Handle unhandled rejections and errors caused by browser extensions (e.g. MetaMask, Wallet extensions)
if (typeof window !== 'undefined') {
  const isExtensionError = (err: any) => {
    const str = (err?.message || err?.stack || String(err || '')).toLowerCase();
    return (
      str.includes('metamask') ||
      str.includes('ethereum') ||
      str.includes('web3') ||
      str.includes('wallet') ||
      str.includes('failed to connect') ||
      str.includes('user rejected')
    );
  };

  window.addEventListener(
    'unhandledrejection',
    (event) => {
      if (isExtensionError(event.reason)) {
        event.preventDefault();
        event.stopImmediatePropagation?.();
        console.warn('Suppressed browser extension rejection:', event.reason);
      }
    },
    true
  );

  window.addEventListener(
    'error',
    (event) => {
      if (isExtensionError(event.error) || isExtensionError(event.message)) {
        event.preventDefault();
        event.stopImmediatePropagation?.();
        console.warn('Suppressed browser extension error:', event.message);
      }
    },
    true
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);