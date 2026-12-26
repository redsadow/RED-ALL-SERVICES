import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

interface AdminCredentialEntry {
  username: string;
  salt: string;
  hash: string;
}

// Salted scrypt hashes for the 7 authorized admin accounts (no plaintext passwords stored)
const AUTHORIZED_ADMIN_HASHES: AdminCredentialEntry[] = [
  {
    username: 'RED07',
    salt: '1aa0edd4e186f7b4e2cc604dd7428512',
    hash: '4d3ebceb0a70935461364cd2d7c011049218c2bcb4bab74636daf85e21966e33f9e81db31fd56d71d402e8d9ec0946c8f409831afcc59dbbcc9cd029a0e4cd9d',
  },
  {
    username: 'SADOW99',
    salt: '2e25e970887b3c5698263e2aa3c8e284',
    hash: '8c91e3a39d0efce7e3002ddaad89efb6c237f4beb09fc9c451edfd72908d84b3ecd794d35aeb5e392f5a71691decd78cf640bff947bb7824aca0f82059ac1ecd',
  },
  {
    username: 'REDSADOW01',
    salt: 'a98df3d1d606637ea5904d6d0bf5fa82',
    hash: '453c06631e521334eae9547db252394f4395ac64aa315636532410fd9d195dc9b959ba331a4ebfa921ca2f53a4831e5a2afd5f596507d9191878d6a8812a7d11',
  },
  {
    username: 'RED143',
    salt: '4123e258297169f5ec58fbebc0a79e26',
    hash: 'a99c982f5e50411b05bb71b166e2802e0f1dbfb61b9a24b035fca3bda8ff34dc877d0f0cefd0a08b689e49218c572e6f62bd199f7573f95fc92f42b847807c5c',
  },
  {
    username: 'SADOW07',
    salt: 'dcc5385934eef3a3bd7278df3f3eb7ea',
    hash: '816a5d49b6dc6eb3c459ed5b91163f9dd2ba9b1cd2c70a237cc706d9d259ef228a6dbaff898db2d14f88a30991f9b11da1e44226ae01226c29383156ff145f18',
  },
  {
    username: 'REDSADOW99',
    salt: 'b76d97dea2c6a022671328b248c6a821',
    hash: '1b1bbbdcd167eeeade7a62846e9584d1eb32e70b34788bea24373eaa037a986e2beebb04889af4016392d05e48a86e6860532fd2323a6519ae36e78f984aa568',
  },
  {
    username: 'RED786',
    salt: '90a18b7b4ea89cee4273e4b111057a77',
    hash: 'c3f4a8fabcd6b0f0dc28a13ae35b9afc87bc062f47305a0e6cd1ac3cc8bf34c3d272c56486d47487be4f4c5bb1bbe9738c7e56a040c5b406ce4923c654f91007',
  },
];

const adminSessions = new Map<string, { username: string; expiresAt: number }>();

function verifyAdminCredential(username: string, password: string): AdminCredentialEntry | null {
  const cleanUser = username.trim().toUpperCase();
  const entry = AUTHORIZED_ADMIN_HASHES.find((item) => item.username === cleanUser);
  if (!entry) return null;
  try {
    const derived = crypto.scryptSync(password, entry.salt, 64);
    const expected = Buffer.from(entry.hash, 'hex');
    if (derived.length !== expected.length) return null;
    return crypto.timingSafeEqual(derived, expected) ? entry : null;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    const supabaseConfigured = Boolean(
      (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL)?.trim() &&
        (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY)?.trim()
    );
    res.json({
      status: 'ok',
      service: 'RED ALL SERVICE',
      aiConfigured: Boolean(getGeminiClient()),
      supabaseConfigured,
    });
  });

  // Server-verified Official Admin Login (restricted to authorized salted scrypt hashes)
  app.post('/api/auth/admin-login', (req, res) => {
    const { username, password } = (req.body || {}) as {
      username?: unknown;
      password?: unknown;
    };
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      res.status(400).json({ ok: false, error: 'Admin ID and Password are required.' });
      return;
    }

    const matched = verifyAdminCredential(username, password);
    if (!matched) {
      res.status(401).json({ ok: false, error: 'Invalid Admin ID or Password. Access denied.' });
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    adminSessions.set(token, {
      username: matched.username,
      expiresAt: Date.now() + 24 * 60 * 60 * 1000,
    });

    res.json({
      ok: true,
      token,
      admin: {
        id: `admin-${matched.username.toLowerCase()}`,
        username: matched.username,
        fullName: `Admin Officer (${matched.username})`,
        email: 'redsadow07@gmail.com',
        mobile: '7646915894',
        country: 'India',
        state: 'Bihar',
        district: 'Patna',
      },
    });
  });

  app.post('/api/auth/admin-logout', (req, res) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) adminSessions.delete(token);
    res.json({ ok: true });
  });

  // General AI text assistant for Document, Typing, Form Guide, Hindi conversion, Resume & PDF summarization
  app.post('/api/ai/generate', async (req, res) => {
    try {
      const { prompt, systemInstruction } = req.body as {
        prompt?: string;
        systemInstruction?: string;
      };

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'AI service key is not configured. Please check Settings > Secrets.',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt.trim(),
        system_instruction:
          systemInstruction?.trim() ||
          'You are a helpful Indian digital citizen portal assistant for RED ALL SERVICE. Respond cleanly and concisely in the requested language (Hindi or English).',
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const text = interaction.output_text ?? '';
      res.json({ text });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI generation failed.';
      console.error('[/api/ai/generate error]', message);
      res.status(500).json({ error: message });
    }
  });

  // Multimodal AI OCR & Image/Document analysis (Image to Text, Scanned PDF OCR, Photo enhancement guide)
  app.post('/api/ai/ocr', async (req, res) => {
    try {
      const { base64Data, mimeType, prompt } = req.body as {
        base64Data?: string;
        mimeType?: string;
        prompt?: string;
      };

      if (!base64Data || !mimeType) {
        res.status(400).json({ error: 'Image or document data and MIME type are required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'AI service key is not configured. Please check Settings > Secrets.',
        });
        return;
      }

      const cleanBase64 = base64Data.includes(',')
        ? base64Data.split(',')[1]
        : base64Data;

      const blockType = mimeType === 'application/pdf' ? 'document' : 'image';

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: blockType,
            mime_type: mimeType,
            data: cleanBase64,
          },
          {
            type: 'text',
            text:
              prompt?.trim() ||
              'Extract all visible text from this image or document accurately, preserving headings, Hindi/English words, numbers, and line breaks. Output only the extracted text.',
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const text = interaction.output_text ?? '';
      res.json({ text });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'OCR processing failed.';
      console.error('[/api/ai/ocr error]', message);
      res.status(500).json({ error: message });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RED ALL SERVICE running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
