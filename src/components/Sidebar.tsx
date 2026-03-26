import React, { useEffect, useState } from 'react';

interface Project {
  name: string;
  displayName: string;
  sessionCount: number;
}

interface Session {
  id: string;
  timestamp: string;
  formattedTimestamp: string;
  messageCount: number;
  preview: string;
}

interface SidebarProps {
  onSelectSession: (projectName: string, sessionId: string, preview: string, timestamp: string) => void;
  activeSession: { projectName: string; sessionId: string } | null;
}

export default function Sidebar({ onSelectSession, activeSession }: SidebarProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingSessions, setLoadingSessions] = useState(false);

  useEffect(() => {
    setLoadingProjects(true);
    fetch('/api/projects')
      .then(r => r.json())
      .then(data => {
        setProjects(data);
        setLoadingProjects(false);
      })
      .catch(() => setLoadingProjects(false));
  }, []);

  function handleSelectProject(project: Project) {
    setSelectedProject(project);
    setLoadingSessions(true);
    setSessions([]);

    fetch(`/api/projects/${encodeURIComponent(project.name)}/sessions`)
      .then(r => r.json())
      .then(data => {
        setSessions(data);
        setLoadingSessions(false);
      })
      .catch(() => setLoadingSessions(false));
  }

  function handleBack() {
    setSelectedProject(null);
    setSessions([]);
  }

  function shortPath(displayName: string) {
    // Show just last 2 segments for brevity
    const parts = displayName.split('/').filter(Boolean);
    if (parts.length <= 2) return displayName;
    return '…/' + parts.slice(-2).join('/');
  }

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h1>Claude CLI Viewer</h1>
        <div className="subtitle">Local conversations</div>
      </div>

      {!selectedProject ? (
        <>
          <div className="sidebar-section-title">Projects</div>
          <div className="sidebar-list">
            {loadingProjects ? (
              <div className="loading-state">
                <div className="spinner" />
                Loading…
              </div>
            ) : projects.length === 0 ? (
              <div className="loading-state">No projects found</div>
            ) : (
              projects.map(project => (
                <div
                  key={project.name}
                  className="sidebar-item"
                  onClick={() => handleSelectProject(project)}
                >
                  <div className="sidebar-item-name" title={project.displayName}>
                    {shortPath(project.displayName)}
                  </div>
                  <div className="sidebar-item-meta">
                    {project.sessionCount} session{project.sessionCount !== 1 ? 's' : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <>
          <div className="sidebar-nav">
            <button className="back-btn" onClick={handleBack}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              Projects
            </button>
          </div>

          <div className="sidebar-section-title" title={selectedProject.displayName}>
            {shortPath(selectedProject.displayName)}
          </div>

          <div className="sidebar-list">
            {loadingSessions ? (
              <div className="loading-state">
                <div className="spinner" />
                Loading…
              </div>
            ) : sessions.length === 0 ? (
              <div className="loading-state">No sessions</div>
            ) : (
              sessions.map(session => {
                const isActive =
                  activeSession?.projectName === selectedProject.name &&
                  activeSession?.sessionId === session.id;
                return (
                  <div
                    key={session.id}
                    className={`sidebar-item ${isActive ? 'active' : ''}`}
                    onClick={() =>
                      onSelectSession(
                        selectedProject.name,
                        session.id,
                        session.preview,
                        session.formattedTimestamp
                      )
                    }
                  >
                    <div className="sidebar-item-preview">{session.preview}</div>
                    <div className="sidebar-item-time">
                      {session.formattedTimestamp} · {session.messageCount} msgs
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
