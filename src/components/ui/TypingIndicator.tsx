export function TypingIndicator() {
  return (
    <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem' }}>
      <div style={{
        width: '2rem',
        height: '2rem',
        backgroundColor: 'var(--neon-lime)',
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--void-black)',
        fontWeight: 'var(--weight-bold)',
        fontSize: '0.75rem',
        flexShrink: 0
      }}>
        AI
      </div>
      <div style={{
        backgroundColor: 'var(--charcoal-surface)',
        padding: '1rem',
        borderRadius: '1rem'
      }}>
        <div className="typing-indicator">
          <div className="typing-dot"></div>
          <div className="typing-dot"></div>
          <div className="typing-dot"></div>
        </div>
      </div>
    </div>
  );
}
