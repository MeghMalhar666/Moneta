import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

export interface GroqConfig {
  apiKey?: string;
  whisperModel: string;
  chatModel: string;
}

const AskBodySchema = z.object({
  question: z.string().min(1).max(500),
  entries: z
    .array(
      z.object({
        id: z.string(),
        entry_date: z.string(),
        started_at: z.string(),
        text: z.string(),
      })
    )
    .max(40),
});

const AskResponseSchema = z.object({
  answer: z.string(),
  citedEntryIds: z.array(z.string()).default([]),
});

const SuggestBodySchema = z.object({
  prompt: z.string().min(2).max(400),
});

const SuggestResponseSchema = z.object({
  name: z.string().min(1).max(60),
  nodes: z
    .array(
      z.object({
        label: z.string().min(1).max(40),
        note: z.string().max(240).optional(),
      })
    )
    .min(1)
    .max(8),
});

async function readBodyBuffer(req: IncomingMessage, maxBytes = 24 * 1024 * 1024): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('Audio recording is too large (max 24 MB).');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

function extForMime(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('mpeg') || lower.includes('mp3')) return 'mp3';
  return 'webm';
}

export function createGroqMiddleware(getConfig: () => GroqConfig) {
  return async (
    req: IncomingMessage,
    res: ServerResponse,
    next: (err?: unknown) => void
  ): Promise<void> => {
    const url = req.url?.split('?')[0] ?? '';
    if (!url.startsWith('/api/ai/')) {
      next();
      return;
    }

    const cfg = getConfig();

    if (url === '/api/ai/status' && req.method === 'GET') {
      sendJson(res, 200, {
        configured: Boolean(cfg.apiKey),
        whisperModel: cfg.whisperModel,
        chatModel: cfg.chatModel,
      });
      return;
    }

    if (!cfg.apiKey) {
      sendJson(res, 503, { error: 'GROQ_API_KEY is not configured on the server.' });
      return;
    }

    try {
      if (url === '/api/ai/transcribe' && req.method === 'POST') {
        const audioBuf = await readBodyBuffer(req);
        if (audioBuf.length === 0) {
          sendJson(res, 400, { error: 'No audio received.' });
          return;
        }
        const contentType = String(req.headers['content-type'] || 'audio/webm').split(';')[0].trim();
        const ext = extForMime(contentType);
        const form = new FormData();
        form.append('file', new Blob([audioBuf], { type: contentType }), `recording.${ext}`);
        form.append('model', cfg.whisperModel);
        form.append('response_format', 'json');

        const groqRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${cfg.apiKey}` },
          body: form,
        });

        const data = (await groqRes.json()) as { text?: string; error?: { message?: string } };
        if (!groqRes.ok) {
          sendJson(res, groqRes.status, {
            error: data.error?.message || 'Groq transcription failed.',
          });
          return;
        }
        sendJson(res, 200, { text: (data.text ?? '').trim() });
        return;
      }

      if (url === '/api/ai/ask' && req.method === 'POST') {
        const raw = await readBodyBuffer(req, 1024 * 1024);
        const parsedBody = AskBodySchema.safeParse(JSON.parse(raw.toString('utf8')));
        if (!parsedBody.success) {
          sendJson(res, 400, { error: 'Invalid question payload.' });
          return;
        }
        const { question, entries } = parsedBody.data;
        if (entries.length === 0) {
          sendJson(res, 200, {
            answer: "I couldn't find that in your recordings.",
            citedEntryIds: [],
          });
          return;
        }

        const contextText = entries
          .map((e) => `[id=${e.id} | ${e.entry_date} ${e.started_at}] ${e.text}`)
          .join('\n');

        const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: cfg.chatModel,
            temperature: 0.1,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'You answer questions strictly from the user recorded notes provided below. Never invent facts, never extrapolate, and never give medical advice. If the answer is not explicitly in the notes, reply with exact JSON {"answer":"I couldn\'t find that in your recordings.","citedEntryIds":[]}. Otherwise return {"answer":"<concise plain-language answer>","citedEntryIds":["<id>",...]}.',
              },
              {
                role: 'user',
                content: `Notes:\n${contextText}\n\nQuestion: ${question}`,
              },
            ],
          }),
        });

        const data = (await groqRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          error?: { message?: string };
        };
        if (!groqRes.ok) {
          sendJson(res, groqRes.status, { error: data.error?.message || 'Groq ask failed.' });
          return;
        }
        const content = data.choices?.[0]?.message?.content ?? '{}';
        const validated = AskResponseSchema.parse(JSON.parse(content));
        const validIds = new Set(entries.map((e) => e.id));
        sendJson(res, 200, {
          answer: validated.answer,
          citedEntryIds: validated.citedEntryIds.filter((id) => validIds.has(id)),
        });
        return;
      }

      if (url === '/api/ai/suggest-palace' && req.method === 'POST') {
        const raw = await readBodyBuffer(req, 256 * 1024);
        const parsedBody = SuggestBodySchema.safeParse(JSON.parse(raw.toString('utf8')));
        if (!parsedBody.success) {
          sendJson(res, 400, { error: 'Please describe the place in a few words.' });
          return;
        }

        const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: cfg.chatModel,
            temperature: 0.3,
            response_format: { type: 'json_object' },
            messages: [
              {
                role: 'system',
                content:
                  'Create a simple, familiar memory palace with 4 to 6 places in walking order based on the user description. Return strictly JSON matching {"name":"<short palace name>","nodes":[{"label":"<short place name>","note":"<optional short cue>"}]}. Keep labels plain and concise.',
              },
              {
                role: 'user',
                content: parsedBody.data.prompt,
              },
            ],
          }),
        });

        const data = (await groqRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          error?: { message?: string };
        };
        if (!groqRes.ok) {
          sendJson(res, groqRes.status, {
            error: data.error?.message || 'Groq palace suggestion failed.',
          });
          return;
        }
        const content = data.choices?.[0]?.message?.content ?? '{}';
        const validated = SuggestResponseSchema.parse(JSON.parse(content));
        sendJson(res, 200, validated);
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Unexpected server error',
      });
    }
  };
}
