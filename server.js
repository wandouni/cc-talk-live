const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const os = require('os');
const readline = require('readline');

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

const CLAUDE_PROJECTS_DIR = path.join(os.homedir(), '.claude', 'projects');

function decodeProjectName(encoded) {
  // Claude CLI encodes path separators "/" as "-" in directory names.
  // e.g. "/Users/shenni/repository/cc-talk-live" → "-Users-shenni-repository-cc-talk-live"
  // Problem: directory names themselves may contain "-", making naive replacement wrong.
  // Strategy: try to find the longest actual filesystem path that matches by greedily
  // walking the encoded string and testing each candidate split.

  // The encoded string always starts with "-" representing the leading "/"
  if (!encoded.startsWith('-')) return encoded;

  const withoutLeading = encoded.slice(1); // e.g. "Users-shenni-repository-cc-talk-live"

  // Try to resolve it by finding a real path that matches
  const resolved = resolveEncodedPath(withoutLeading, '/');
  if (resolved) return resolved;

  // Fallback: just replace hyphens with slashes (may be wrong for paths with hyphens)
  return '/' + withoutLeading.replace(/-/g, '/');
}

function resolveEncodedPath(remaining, base) {
  // remaining is the undecoded tail like "Users-shenni-repository-cc-talk-live"
  // base is the current resolved path like "/"
  // We find the next component by trying all possible splits from longest to shortest
  if (!remaining) return base;

  // Collect all hyphen positions (potential separators)
  const hyphenPositions = [];
  for (let i = 0; i < remaining.length; i++) {
    if (remaining[i] === '-') hyphenPositions.push(i);
  }

  // Try longest possible component name first (greedy longest match)
  // Also try the whole remaining string as a single component
  const candidates = [...hyphenPositions].reverse(); // longest first

  for (const pos of candidates) {
    const component = remaining.slice(0, pos);
    if (!component) continue;
    const candidatePath = path.join(base, component);
    try {
      const stat = fs.statSync(candidatePath);
      if (stat.isDirectory()) {
        const rest = remaining.slice(pos + 1); // skip the "-" separator
        const sub = resolveEncodedPath(rest, candidatePath);
        if (sub !== null) return sub;
      }
    } catch (e) {
      // not a valid dir, try shorter
    }
  }

  // Try entire remaining string as a single component (leaf node)
  const leafPath = path.join(base, remaining);
  try {
    fs.statSync(leafPath);
    return leafPath;
  } catch (e) {
    return null;
  }
}

function formatTimestamp(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const msgDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (msgDate.getTime() === today.getTime()) {
    return `Today ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  } else if (msgDate.getTime() === yesterday.getTime()) {
    return `Yesterday ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  } else {
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  }
}

async function readJsonlFile(filePath) {
  const lines = [];
  try {
    const fileStream = fs.createReadStream(filePath);
    const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });
    for await (const line of rl) {
      const trimmed = line.trim();
      if (trimmed) {
        try {
          lines.push(JSON.parse(trimmed));
        } catch (e) {
          // skip malformed lines
        }
      }
    }
  } catch (e) {
    // skip unreadable files
  }
  return lines;
}

function extractTextPreview(lines) {
  for (const line of lines) {
    if (line.type === 'user' && line.message?.role === 'user') {
      const content = line.message.content;
      if (typeof content === 'string' && content.trim()) {
        return content.slice(0, 120);
      }
      if (Array.isArray(content)) {
        for (const item of content) {
          if (item.type === 'text' && item.text?.trim()) {
            return item.text.slice(0, 120);
          }
        }
      }
    }
  }
  return 'No preview available';
}

function extractLastTimestamp(lines) {
  let last = null;
  for (const line of lines) {
    if (line.timestamp) {
      last = line.timestamp;
    }
  }
  return last;
}

// GET /api/projects
app.get('/api/projects', (req, res) => {
  try {
    if (!fs.existsSync(CLAUDE_PROJECTS_DIR)) {
      return res.json([]);
    }

    const entries = fs.readdirSync(CLAUDE_PROJECTS_DIR, { withFileTypes: true });
    const projects = [];

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const projectDir = path.join(CLAUDE_PROJECTS_DIR, entry.name);
        const jsonlFiles = fs.readdirSync(projectDir).filter(f => f.endsWith('.jsonl'));
        projects.push({
          name: entry.name,
          displayName: decodeProjectName(entry.name),
          sessionCount: jsonlFiles.length,
        });
      }
    }

    // Sort by name
    projects.sort((a, b) => a.displayName.localeCompare(b.displayName));
    res.json(projects);
  } catch (e) {
    console.error('Error reading projects:', e);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/projects/:name/sessions
app.get('/api/projects/:name/sessions', async (req, res) => {
  try {
    const projectDir = path.join(CLAUDE_PROJECTS_DIR, req.params.name);
    if (!fs.existsSync(projectDir)) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const jsonlFiles = fs.readdirSync(projectDir).filter(f => f.endsWith('.jsonl'));
    const sessions = [];

    for (const file of jsonlFiles) {
      const filePath = path.join(projectDir, file);
      const lines = await readJsonlFile(filePath);
      const sessionId = file.replace('.jsonl', '');
      const timestamp = extractLastTimestamp(lines);
      const preview = extractTextPreview(lines);
      const messageCount = lines.filter(l => l.type === 'user' || l.type === 'assistant').length;

      sessions.push({
        id: sessionId,
        timestamp,
        formattedTimestamp: formatTimestamp(timestamp),
        messageCount,
        preview,
      });
    }

    // Sort by timestamp descending (most recent first)
    sessions.sort((a, b) => {
      if (!a.timestamp) return 1;
      if (!b.timestamp) return -1;
      return new Date(b.timestamp) - new Date(a.timestamp);
    });

    res.json(sessions);
  } catch (e) {
    console.error('Error reading sessions:', e);
    res.status(500).json({ error: e.message });
  }
});

// GET /api/sessions/:projectName/:sessionId
app.get('/api/sessions/:projectName/:sessionId', async (req, res) => {
  try {
    const { projectName, sessionId } = req.params;
    const filePath = path.join(CLAUDE_PROJECTS_DIR, projectName, `${sessionId}.jsonl`);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const lines = await readJsonlFile(filePath);
    const turns = [];

    for (const line of lines) {
      // Skip file-history-snapshot and other non-message types
      if (line.type !== 'user' && line.type !== 'assistant') continue;

      const message = line.message;
      if (!message) continue;

      turns.push({
        type: line.type,
        role: message.role,
        content: message.content,
        timestamp: line.timestamp,
      });
    }

    res.json({ turns });
  } catch (e) {
    console.error('Error reading session:', e);
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`Claude CLI Viewer backend running on http://localhost:${PORT}`);
  console.log(`Reading from: ${CLAUDE_PROJECTS_DIR}`);
});
