import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import ConversationView from './components/ConversationView';

interface ActiveSession {
  projectName: string;
  sessionId: string;
  preview: string;
  timestamp: string;
}

function ClaudeLogoIcon() {
  return (
    <svg className="empty-state-icon" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="48" stroke="currentColor" strokeWidth="3" opacity="0.4" />
      <path
        d="M30 65 Q50 20 70 65"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
      <circle cx="50" cy="50" r="6" fill="currentColor" opacity="0.5" />
    </svg>
  );
}

export default function App() {
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);

  function handleSelectSession(
    projectName: string,
    sessionId: string,
    preview: string,
    timestamp: string
  ) {
    setActiveSession({ projectName, sessionId, preview, timestamp });
  }

  return (
    <div className="app">
      <Sidebar
        onSelectSession={handleSelectSession}
        activeSession={activeSession ? { projectName: activeSession.projectName, sessionId: activeSession.sessionId } : null}
      />
      <div className="main-area">
        {activeSession ? (
          <ConversationView
            projectName={activeSession.projectName}
            sessionId={activeSession.sessionId}
            sessionPreview={activeSession.preview}
            sessionTimestamp={activeSession.timestamp}
          />
        ) : (
          <div className="empty-state">
            <ClaudeLogoIcon />
            <h2>Claude CLI Viewer</h2>
            <p>Select a project and session from the sidebar</p>
          </div>
        )}
      </div>
    </div>
  );
}
