import React from 'react';

interface ChatBubbleProps {
  message: string;
  sender: 'ai' | 'user';
  timestamp?: Date;
  showAvatar?: boolean;
}

export function ChatBubble({ message, sender, timestamp, showAvatar = true }: ChatBubbleProps) {
  return (
    <div style={{ 
      display: 'flex', 
      gap: '0.75rem', 
      marginBottom: '1rem',
      justifyContent: sender === 'user' ? 'flex-end' : 'flex-start'
    }}>
      {sender === 'ai' && showAvatar && (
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
      )}
      
      <div className={sender === 'ai' ? 'chat-bubble-ai' : 'chat-bubble-user'}>
        <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{message}</p>
        {timestamp && (
          <span style={{ 
            fontSize: '0.75rem', 
            color: 'var(--text-secondary)', 
            marginTop: '0.25rem', 
            display: 'block' 
          }}>
            {timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>
    </div>
  );
}
