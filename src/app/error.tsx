'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      minHeight: '60vh', flexDirection: 'column', gap: 20, padding: 40,
    }}>
      <div style={{
        width: 80, height: 80, borderRadius: '50%',
        background: 'rgba(239,68,68,0.1)', display: 'flex',
        alignItems: 'center', justifyContent: 'center', fontSize: 36,
      }}>
        ⚠️
      </div>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', margin: 0 }}>
        Something went wrong
      </h2>
      <p style={{ fontSize: 14, color: '#64748B', margin: 0, textAlign: 'center', maxWidth: 400 }}>
        An unexpected error occurred. Please try again or contact support if the issue persists.
      </p>
      <button
        onClick={reset}
        style={{
          padding: '12px 28px', borderRadius: 12,
          background: 'linear-gradient(135deg, #000AC3, #4F46E5)',
          color: 'white', fontSize: 14, fontWeight: 700,
          border: 'none', cursor: 'pointer',
        }}
      >
        Try Again
      </button>
    </div>
  );
}
