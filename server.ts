import express, { Request, Response, NextFunction } from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import firebaseConfig from './firebase-applet-config.json';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Admin for ID token verification (no IAM role needed)
const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });
const adminAuth = getAuth(adminApp);

interface AuthRequest extends Request {
  user?: DecodedIdToken;
}

// Simple per-user sliding window rate limiter for AI matching
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitMap.get(key) || []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitMap.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitMap.set(key, timestamps);
  return true;
}

async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Empty token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    console.error('Firebase token verification error:', error);
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

interface MatchItemInput {
  id: string;
  userId?: string;
  itemName: string;
  description: string;
  itemType: 'LOST' | 'FOUND';
  categoryId: string;
  categoryName?: string;
  locationId: string;
  locationName?: string;
  dateReported: string;
}

interface AiMatchResult {
  matchedItemId: string;
  confidenceScore: number;
  matchReason: string;
  matchingSignals: string[];
}

// Ensure confined uploads directory exists
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '4mb' }));

  // Basic health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'CampusFind' });
  });

  // Secure authenticated photo upload endpoint (camera/gallery -> confined local storage URL)
  app.post('/api/uploads', requireAuth, (req: AuthRequest, res: Response) => {
    const uid = req.user?.uid || req.ip || 'anonymous';
    if (!checkRateLimit(`upload_${uid}`)) {
      res.status(429).json({ error: 'Upload rate limit exceeded. Please wait a moment.' });
      return;
    }

    const { dataUrl } = req.body as { dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Missing image data.' });
      return;
    }

    const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Unsupported image format. Please use JPEG, PNG, or WebP.' });
      return;
    }

    const mime = match[1];
    const base64Data = match[2];
    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > 2.5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be under 2.5 MB.' });
      return;
    }

    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const filename = `${crypto.randomUUID()}.${ext}`;
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }

    fs.writeFileSync(resolvedPath, buffer);
    res.json({ imageUrl: `/api/uploads/${filename}` });
  });

  app.get('/api/uploads/:filename', (req: Request, res: Response) => {
    const { filename } = req.params;
    if (!/^[a-zA-Z0-9-]+\.(jpg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.sendFile(resolvedPath);
  });

  // Server-side Gemini AI Lost & Found Matching Endpoint
  app.post('/api/ai/match', requireAuth, async (req: AuthRequest, res: Response) => {
    const uid = req.user?.uid || req.ip || 'anonymous';
    if (!checkRateLimit(uid)) {
      res.status(429).json({ error: 'Too many match requests. Please wait a minute before retrying.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'Gemini AI matching is not configured. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { newItem, candidates } = req.body as {
      newItem?: MatchItemInput;
      candidates?: MatchItemInput[];
    };

    if (
      !newItem ||
      typeof newItem.itemName !== 'string' ||
      typeof newItem.description !== 'string' ||
      !['LOST', 'FOUND'].includes(newItem.itemType) ||
      !Array.isArray(candidates)
    ) {
      res.status(400).json({ error: 'Invalid payload for AI item matching.' });
      return;
    }

    const sanitizedCandidates = candidates
      .filter(
        (c) =>
          c &&
          typeof c.id === 'string' &&
          typeof c.itemName === 'string' &&
          typeof c.description === 'string' &&
          c.id !== newItem.id &&
          c.itemType !== newItem.itemType
      )
      .slice(0, 30);

    if (sanitizedCandidates.length === 0) {
      res.json({ matches: [] });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const promptPayload = {
        newlyReportedItem: {
          id: newItem.id,
          type: newItem.itemType,
          name: newItem.itemName.slice(0, 140),
          category: (newItem.categoryName || newItem.categoryId).slice(0, 80),
          location: (newItem.locationName || newItem.locationId).slice(0, 120),
          dateReported: newItem.dateReported.slice(0, 40),
          description: newItem.description.slice(0, 1200),
        },
        candidateOppositeItems: sanitizedCandidates.map((c) => ({
          id: c.id,
          type: c.itemType,
          name: c.itemName.slice(0, 140),
          category: (c.categoryName || c.categoryId).slice(0, 80),
          location: (c.locationName || c.locationId).slice(0, 120),
          dateReported: c.dateReported.slice(0, 40),
          description: c.description.slice(0, 800),
        })),
      };

      const callGeminiMatch = () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: JSON.stringify(promptPayload),
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            systemInstruction:
              'You are CampusFind AI Matcher for a university lost-and-found platform. Compare the newlyReportedItem against candidateOppositeItems (where LOST matches FOUND and vice versa). Identify realistic potential matches based on item type, brand, color, model, accessories, distinctive marks, campus location proximity, and date proximity. Score each genuine candidate 0-100. Only return matches with confidenceScore >= 55, sorted highest first, maximum 5 matches. Never invent IDs; matchedItemId MUST exactly match one of the candidate ids.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                matches: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      matchedItemId: {
                        type: Type.STRING,
                        description: 'Exact ID from candidateOppositeItems',
                      },
                      confidenceScore: {
                        type: Type.INTEGER,
                        description: 'Match confidence score from 0 to 100',
                      },
                      matchReason: {
                        type: Type.STRING,
                        description: 'Concise 1-sentence explanation of why these two reports likely describe the same item',
                      },
                      matchingSignals: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Short signals such as Same category, Matching color/brand, Adjacent location',
                      },
                    },
                    required: ['matchedItemId', 'confidenceScore', 'matchReason', 'matchingSignals'],
                  },
                },
              },
              required: ['matches'],
            },
          },
        });

      let response;
      const maxAttempts = 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          response = await callGeminiMatch();
          break;
        } catch (attemptErr: unknown) {
          const msg = attemptErr instanceof Error ? attemptErr.message : String(attemptErr);
          const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE');
          if (!isTransient || attempt === maxAttempts) {
            throw attemptErr;
          }
          await new Promise((resolve) => setTimeout(resolve, attempt * 800));
        }
      }

      const rawText = (response?.text ?? '{"matches":[]}').trim();
      let parsed: { matches?: AiMatchResult[] } = { matches: [] };
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = { matches: [] };
      }

      const validIds = new Set(sanitizedCandidates.map((c) => c.id));
      const cleanMatches = (parsed.matches || [])
        .filter(
          (m) =>
            m &&
            typeof m.matchedItemId === 'string' &&
            validIds.has(m.matchedItemId) &&
            typeof m.confidenceScore === 'number' &&
            m.confidenceScore >= 55
        )
        .sort((a, b) => b.confidenceScore - a.confidenceScore)
        .slice(0, 5)
        .map((m) => ({
          matchedItemId: m.matchedItemId,
          confidenceScore: Math.min(100, Math.max(0, Math.round(m.confidenceScore))),
          matchReason: String(m.matchReason || 'Similar item attributes and campus location.').slice(0, 280),
          matchingSignals: Array.isArray(m.matchingSignals)
            ? m.matchingSignals.slice(0, 4).map((s) => String(s).slice(0, 60))
            : [],
        }));

      res.json({ matches: cleanMatches });
    } catch (error: unknown) {
      console.error('Gemini AI matching error:', error);
      const rawMessage = error instanceof Error ? error.message : 'AI matching service error';
      if (rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE')) {
        res.status(503).json({
          error: 'The AI matching service is temporarily busy due to high demand. Your report was saved—please try again in a moment.',
        });
        return;
      }
      res.status(502).json({
        error: `AI matching could not complete: ${rawMessage}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusFind server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
