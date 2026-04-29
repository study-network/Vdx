export default function NotFound() {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      minHeight: '60vh', flexDirection: 'column', gap: 16,
    }}>
      <div style={{ fontSize: 72, fontWeight: 900, color: '#E2E8F0' }}>404</div>
      <h2 style={{ fontSize: 20, fontWeight: 800, color: '#0F172A', margin: 0 }}>
        Page Not Found
      </h2>
      <p style={{ fontSize: 14, color: '#64748B', margin: 0 }}>
        The page you&apos;re looking for doesn&apos;t exist.
      </p>
      <a
        href="/"
        style={{
          marginTop: 8, padding: '10px 24px', borderRadius: 10,
          background: '#000AC3', color: 'white', fontSize: 14,
          fontWeight: 700, textDecoration: 'none',
        }}
      >
        Go to Dashboard
      </a>
    </div>
  );
}
