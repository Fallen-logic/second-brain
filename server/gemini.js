import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';
dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

/**
 * STRUCTURE & EXPAND — Takes a rough idea and produces a structured breakdown
 */
export async function structureIdea(name, content, category) {
  const prompt = `You are a brilliant creative strategist and second-brain assistant. 
The user has an idea called "${name}" (Category: ${category}).

Here is what they have so far:
---
${content || '(The note is currently empty — the user just has the title.)'}
---

Based on the title and any existing content, generate a comprehensive, well-structured breakdown. 
Adapt your structure to the category:

If it's a COMPANY idea, include:
- 🎯 Vision & Problem Statement
- 💡 Proposed Solution
- 👥 Target Audience
- 🏗️ Tech Stack / Implementation
- 🏆 Competitive Landscape
- 📈 Growth Strategy
- ⚠️ Risks & Challenges

If it's a STORY idea, include:
- 📖 Synopsis / Logline
- 🧑 Character Profile (if MC is mentioned)
- 🌍 World-Building Notes
- 📐 Story Structure (3-act or hero's journey)
- 🎭 Themes & Motifs
- ✍️ Writing Style Notes

If it's a PERSONAL GOAL, include:
- 🎯 The Goal
- 💪 Why It Matters
- 🗺️ Roadmap / Milestones
- 📚 Resources Needed
- ⏰ Timeline
- 🏆 Success Criteria

Format the output as clean Markdown with headers and bullet points. Be creative, insightful, and add value beyond what the user already wrote. Use emojis sparingly for visual clarity.`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}

/**
 * BRAINSTORM — Generate sub-ideas, pivots, and "what-if" scenarios
 */
export async function brainstormIdea(name, content, category) {
  const prompt = `You are a wildly creative brainstorming partner. The user has an idea:

**"${name}"** (Category: ${category})
${content ? `\nExisting notes:\n${content}` : '\n(No notes yet — just the title.)'}

Generate 5-7 creative brainstorming directions. For each one, provide:
1. A catchy sub-idea title
2. A 2-3 sentence description
3. A "What if..." provocation

End with 3 unexpected connections or pivots that could take this idea in a completely new direction.

Format as clean Markdown. Be bold, unconventional, and genuinely helpful.`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}

/**
 * AUTO-LINK — Find connections between all ideas
 */
export async function findLinks(ideas) {
  const ideaSummaries = ideas.map(i => `- **${i.name}** (${i.category}): ${i.content || '(empty)'}`).join('\n');
  
  const prompt = `You are a knowledge-graph architect. Here are all the user's ideas:

${ideaSummaries}

Analyze these ideas and find:
1. **Direct Connections**: Obvious thematic or practical links between ideas
2. **Hidden Connections**: Surprising, non-obvious links that could spark new thinking
3. **Synthesis Opportunities**: How 2+ ideas could be combined into something new

For each connection, explain:
- Which ideas connect
- The nature of the connection
- A suggested action or exploration

Format as clean Markdown. Output a list of connections with clear headers.`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}

/**
 * FEASIBILITY SCORE — Rate an idea across multiple dimensions
 */
export async function scoreIdea(name, content, category) {
  const prompt = `You are a pragmatic evaluator. Rate this idea:

**"${name}"** (Category: ${category})
${content ? `\nNotes:\n${content}` : '\n(No notes yet.)'}

Score from 1-10 on each dimension (be honest, not flattering):

1. **Novelty** — How original/unique is this?
2. **Feasibility** — How realistic is execution?
3. **Impact** — How meaningful would success be?
4. **Personal Fit** — How well does this match the creator's apparent skills/interests?
5. **Clarity** — How well-defined is the idea currently?

For each score, provide a 1-sentence justification.

End with:
- **Overall Score**: X/10
- **Verdict**: One-line summary
- **Top Priority**: The single most important next step

IMPORTANT: Return the scores in this exact JSON format at the END of your response, after the markdown analysis:
\`\`\`json
{"novelty": X, "feasibility": X, "impact": X, "personalFit": X, "clarity": X, "overall": X}
\`\`\``;

  const result = await model.generateContent(prompt);
  return result.response.text();
}

/**
 * SEMANTIC SEARCH — Natural language search across all ideas
 */
export async function semanticSearch(query, ideas) {
  const ideaSummaries = ideas.map(i => `### ${i.name} (${i.category})\n${i.content || '(empty)'}`).join('\n\n');
  
  const prompt = `You are a search engine for a personal knowledge base. 

The user's query: "${query}"

Here are all their ideas:

${ideaSummaries}

Search through all ideas and return:
1. **Most Relevant Results** — Which ideas match the query, ranked by relevance
2. **Key Excerpts** — Relevant passages from the matching ideas
3. **Suggested Explorations** — Related questions the user might want to ask next

If no ideas match well, say so honestly and suggest what kind of note would address the query.

Format as clean Markdown.`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}

/**
 * FREE-FORM CHAT — Open-ended conversation about ideas
 */
export async function chat(message, ideas, history = []) {
  const ideaSummaries = ideas.map(i => `- **${i.name}** (${i.category}): ${i.content ? i.content.substring(0, 200) + '...' : '(empty)'}`).join('\n');
  
  const historyText = history.map(h => `${h.role}: ${h.text}`).join('\n');

  const prompt = `You are an AI second-brain assistant. You have access to the user's entire idea vault:

${ideaSummaries}

${historyText ? `Conversation so far:\n${historyText}\n` : ''}

User says: "${message}"

Respond helpfully. You can reference their ideas, suggest connections, help them think through problems, or just be a sounding board. Be conversational but substantive. Format with Markdown when helpful.`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}
