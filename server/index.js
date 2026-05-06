import express from 'express';
import cors from 'cors';
import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';
import { structureIdea, brainstormIdea, findLinks, scoreIdea, semanticSearch, chat } from './gemini.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const VAULT_PATH = process.env.VAULT_PATH;

app.use(cors());
app.use(express.json());

// ─── Helpers ────────────────────────────────────────────────

/** Parse a markdown file: extract [[links]], content, and infer category */
function parseMarkdown(filename, content) {
  const name = filename.replace('.md', '');
  const links = [...content.matchAll(/\[\[([^\]]+)\]\]/g)].map(m => m[1]);
  
  // Infer category from known ideas
  const categories = {
    'Ideas': '📋 Hub',
    'Wayward': '🏢 Company',
    'Taxman': '🎵 Personal Goal',
    "Kh'air": '📖 Story',
  };
  const category = categories[name] || '💭 Idea';
  
  return { name, filename, content: content.trim(), links, category };
}

/** Read all markdown files from the vault */
async function readVault() {
  const files = await fs.readdir(VAULT_PATH);
  const mdFiles = files.filter(f => f.endsWith('.md'));
  
  const ideas = await Promise.all(mdFiles.map(async (f) => {
    const content = await fs.readFile(path.join(VAULT_PATH, f), 'utf-8');
    return parseMarkdown(f, content);
  }));
  
  return ideas;
}

// ─── Vault API ──────────────────────────────────────────────

/** GET /api/ideas — List all ideas */
app.get('/api/ideas', async (req, res) => {
  try {
    const ideas = await readVault();
    res.json(ideas);
  } catch (err) {
    console.error('Failed to read vault:', err);
    res.status(500).json({ error: 'Failed to read vault' });
  }
});

/** GET /api/ideas/:name — Get single idea */
app.get('/api/ideas/:name', async (req, res) => {
  try {
    const ideas = await readVault();
    const idea = ideas.find(i => i.name.toLowerCase() === req.params.name.toLowerCase());
    if (!idea) return res.status(404).json({ error: 'Idea not found' });
    res.json(idea);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read idea' });
  }
});

/** POST /api/ideas/:name — Write/update an idea */
app.post('/api/ideas/:name', async (req, res) => {
  try {
    const { content } = req.body;
    const filePath = path.join(VAULT_PATH, `${req.params.name}.md`);
    
    // Backup existing file
    try {
      const existing = await fs.readFile(filePath, 'utf-8');
      const backupDir = path.join(VAULT_PATH, '.backups');
      await fs.mkdir(backupDir, { recursive: true });
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      await fs.writeFile(path.join(backupDir, `${req.params.name}_${timestamp}.md`), existing);
    } catch (e) {
      // File doesn't exist yet, no backup needed
    }
    
    await fs.writeFile(filePath, content, 'utf-8');
    res.json({ success: true, message: `Saved ${req.params.name}.md` });
  } catch (err) {
    console.error('Failed to write:', err);
    res.status(500).json({ error: 'Failed to write to vault' });
  }
});

// ─── AI API ─────────────────────────────────────────────────

/** POST /api/ai/structure — Structure & expand an idea */
app.post('/api/ai/structure', async (req, res) => {
  try {
    const { name, content, category } = req.body;
    const result = await structureIdea(name, content, category);
    res.json({ result });
  } catch (err) {
    console.error('AI Structure error:', err);
    res.status(500).json({ error: 'AI processing failed' });
  }
});

/** POST /api/ai/brainstorm — Brainstorm around an idea */
app.post('/api/ai/brainstorm', async (req, res) => {
  try {
    const { name, content, category } = req.body;
    const result = await brainstormIdea(name, content, category);
    res.json({ result });
  } catch (err) {
    console.error('AI Brainstorm error:', err);
    res.status(500).json({ error: 'AI processing failed' });
  }
});

/** POST /api/ai/link — Find connections between ideas */
app.post('/api/ai/link', async (req, res) => {
  try {
    const ideas = await readVault();
    const result = await findLinks(ideas.filter(i => i.name !== 'Ideas'));
    res.json({ result });
  } catch (err) {
    console.error('AI Link error:', err);
    res.status(500).json({ error: 'AI processing failed' });
  }
});

/** POST /api/ai/score — Feasibility score for an idea */
app.post('/api/ai/score', async (req, res) => {
  try {
    const { name, content, category } = req.body;
    const result = await scoreIdea(name, content, category);
    res.json({ result });
  } catch (err) {
    console.error('AI Score error:', err);
    res.status(500).json({ error: 'AI processing failed' });
  }
});

/** POST /api/ai/search — Semantic search across ideas */
app.post('/api/ai/search', async (req, res) => {
  try {
    const { query } = req.body;
    const ideas = await readVault();
    const result = await semanticSearch(query, ideas);
    res.json({ result });
  } catch (err) {
    console.error('AI Search error:', err);
    res.status(500).json({ error: 'AI processing failed' });
  }
});

/** POST /api/ai/chat — Free-form chat */
app.post('/api/ai/chat', async (req, res) => {
  try {
    const { message, history } = req.body;
    const ideas = await readVault();
    const result = await chat(message, ideas, history);
    res.json({ result });
  } catch (err) {
    console.error('AI Chat error:', err);
    res.status(500).json({ error: 'AI processing failed' });
  }
});

// ─── Start ──────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n  🧠 Second Brain API running at http://localhost:${PORT}`);
  console.log(`  📁 Vault path: ${VAULT_PATH}\n`);
});
