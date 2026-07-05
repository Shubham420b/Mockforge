import { useEffect, useState } from 'react';

type ServerStatus = 'checking' | 'online' | 'offline';

const statusStyles: Record<ServerStatus, string> = {
  checking: 'text-amber-400',
  online: 'text-emerald-400',
  offline: 'text-rose-400',
};

export default function App() {
  const [status, setStatus] = useState<ServerStatus>('checking');

  useEffect(() => {
    let cancelled = false;
    fetch('/health')
      .then((response) => {
        if (!cancelled) setStatus(response.ok ? 'online' : 'offline');
      })
      .catch(() => {
        if (!cancelled) setStatus('offline');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight">MockForge</h1>
        <p className="mt-2 text-slate-400">AI-powered mock APIs — REST, GraphQL, and WebSocket</p>
        <p className="mt-6 text-sm text-slate-300">
          API server: <span className={statusStyles[status]}>{status}</span>
        </p>
      </div>
    </main>
  );
}
