import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  AuthenticatedRequest,
  requireAdminAuth,
  requireParticipantAuth,
  signSessionToken,
} from './src/server/auth.ts';
import { getDb } from './src/server/db.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Public non-sensitive metadata (only names + event state, zero assignments or codes)
  app.get('/api/public/meta', (_req, res) => {
    try {
      const db = getDb();
      res.json(db.getPublicMeta());
    } catch (error) {
      console.error('Failed to load event metadata:', error);
      res.status(500).json({ error: 'Unable to load event details.' });
    }
  });

  // Participant Authentication
  app.post('/api/participant/login', (req, res) => {
    try {
      const { participantId, accessCode } = req.body ?? {};
      if (typeof participantId !== 'string' || typeof accessCode !== 'string') {
        res.status(400).json({ error: 'Please select your name and enter your access code.' });
        return;
      }

      const db = getDb();
      const participant = db.authenticateParticipant(participantId, accessCode);
      if (!participant) {
        res.status(401).json({
          error: 'Invalid name or access code. Please check your invitation code and try again.',
        });
        return;
      }

      const token = signSessionToken('participant', participant.id);
      res.json({ token, participant });
    } catch (error) {
      console.error('Participant login failed:', error);
      res.status(500).json({ error: 'Sign-in failed. Please try again.' });
    }
  });

  app.get('/api/participant/me', requireParticipantAuth, (req: AuthenticatedRequest, res) => {
    try {
      const db = getDb();
      const participant = db.getParticipantSelf(req.session!.sub);
      if (!participant) {
        res.status(404).json({ error: 'Participant record not found.' });
        return;
      }
      res.json({ participant });
    } catch (error) {
      console.error('Failed to fetch participant profile:', error);
      res.status(500).json({ error: 'Unable to load your profile.' });
    }
  });

  app.put('/api/participant/profile', requireParticipantAuth, (req: AuthenticatedRequest, res) => {
    try {
      const { displayName, giftPreferences, likes, dislikes } = req.body ?? {};
      if (
        typeof displayName !== 'string' ||
        typeof giftPreferences !== 'string' ||
        typeof likes !== 'string' ||
        typeof dislikes !== 'string'
      ) {
        res.status(400).json({ error: 'Invalid profile payload.' });
        return;
      }

      const db = getDb();
      const participant = db.updateParticipantProfile(req.session!.sub, {
        displayName,
        giftPreferences,
        likes,
        dislikes,
      });
      res.json({ participant });
    } catch (error) {
      console.error('Failed to update participant profile:', error);
      res.status(500).json({ error: 'Unable to save your wishlist.' });
    }
  });

  app.post('/api/participant/reveal', requireParticipantAuth, (req: AuthenticatedRequest, res) => {
    try {
      const db = getDb();
      const participant = db.revealParticipantAssignment(req.session!.sub);
      res.json({ participant });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'DRAW_NOT_READY') {
        res.status(409).json({
          error: 'The Secret Santa draw has not been opened by the organiser yet.',
        });
        return;
      }
      if (msg === 'PARTICIPANT_NOT_FOUND' || msg === 'ASSIGNMENT_NOT_FOUND') {
        res.status(404).json({ error: 'Your assignment could not be located.' });
        return;
      }
      console.error('Failed to reveal assignment:', error);
      res.status(500).json({ error: 'Unable to reveal your assignment right now.' });
    }
  });

  // Organiser (Admin) Authentication & Setup
  app.get('/api/admin/status', (_req, res) => {
    try {
      const db = getDb();
      res.json(db.getAdminAuthStatus());
    } catch (error) {
      console.error('Admin status check failed:', error);
      res.status(500).json({ error: 'Unable to check organiser status.' });
    }
  });

  app.post('/api/admin/setup', (req, res) => {
    try {
      const { password } = req.body ?? {};
      if (typeof password !== 'string' || password.trim().length < 8) {
        res.status(400).json({ error: 'Please choose an organiser password of at least 8 characters.' });
        return;
      }

      const db = getDb();
      const claimed = db.setupFirstRunAdminPassword(password.trim());
      if (!claimed) {
        res.status(409).json({ error: 'Organiser password is already configured.' });
        return;
      }

      const token = signSessionToken('admin', 'organiser');
      res.json({ token });
    } catch (error) {
      console.error('Admin setup failed:', error);
      res.status(500).json({ error: 'Unable to configure organiser password.' });
    }
  });

  app.post('/api/admin/login', (req, res) => {
    try {
      const { password } = req.body ?? {};
      if (typeof password !== 'string' || password.length === 0) {
        res.status(400).json({ error: 'Please enter the organiser password.' });
        return;
      }

      const db = getDb();
      const status = db.getAdminAuthStatus();
      if (!status.configured) {
        res.status(409).json({ error: 'Organiser password has not been set up yet.' });
        return;
      }

      if (!db.verifyAdminPassword(password)) {
        res.status(401).json({ error: 'Incorrect organiser password.' });
        return;
      }

      const token = signSessionToken('admin', 'organiser');
      res.json({ token });
    } catch (error) {
      console.error('Admin login failed:', error);
      res.status(500).json({ error: 'Unable to sign in.' });
    }
  });

  // Protected Organiser Dashboard Routes (NEVER expose assignments)
  app.get('/api/admin/dashboard', requireAdminAuth, (_req, res) => {
    try {
      const db = getDb();
      res.json(db.getAdminDashboard());
    } catch (error) {
      console.error('Admin dashboard error:', error);
      res.status(500).json({ error: 'Unable to load dashboard.' });
    }
  });

  app.post('/api/admin/participants', requireAdminAuth, (req, res) => {
    try {
      const { name } = req.body ?? {};
      if (typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Participant name is required.' });
        return;
      }
      const db = getDb();
      const created = db.addParticipant(name);
      res.status(201).json({ participant: created });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'DRAW_LOCKED') {
        res.status(409).json({ error: 'Participants cannot be added after the draw has been completed.' });
        return;
      }
      if (msg.includes('UNIQUE')) {
        res.status(409).json({ error: 'A participant with that name already exists.' });
        return;
      }
      console.error('Failed to add participant:', error);
      res.status(500).json({ error: 'Unable to add participant.' });
    }
  });

  app.patch('/api/admin/participants/:id', requireAdminAuth, (req, res) => {
    try {
      const id = String(req.params.id);
      const { name } = req.body ?? {};
      if (typeof name !== 'string' || !name.trim()) {
        res.status(400).json({ error: 'Participant name is required.' });
        return;
      }
      const db = getDb();
      db.updateParticipantName(id, name);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'DRAW_LOCKED') {
        res.status(409).json({ error: 'Participants cannot be edited after the draw has been completed.' });
        return;
      }
      if (msg.includes('UNIQUE')) {
        res.status(409).json({ error: 'Another participant already uses that name.' });
        return;
      }
      if (msg === 'Participant not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      console.error('Failed to update participant:', error);
      res.status(500).json({ error: 'Unable to update participant.' });
    }
  });

  app.delete('/api/admin/participants/:id', requireAdminAuth, (req, res) => {
    try {
      const id = String(req.params.id);
      const db = getDb();
      db.removeParticipant(id);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'DRAW_LOCKED') {
        res.status(409).json({ error: 'Participants cannot be removed after the draw has been completed.' });
        return;
      }
      if (msg === 'Participant not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      console.error('Failed to remove participant:', error);
      res.status(500).json({ error: 'Unable to remove participant.' });
    }
  });

  app.post('/api/admin/participants/:id/code', requireAdminAuth, (req, res) => {
    try {
      const id = String(req.params.id);
      const db = getDb();
      const generated = db.generateParticipantCode(id);
      res.json(generated);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'Participant not found.') {
        res.status(404).json({ error: msg });
        return;
      }
      console.error('Failed to generate access code:', error);
      res.status(500).json({ error: 'Unable to generate access code.' });
    }
  });

  app.post('/api/admin/codes/generate-missing', requireAdminAuth, (_req, res) => {
    try {
      const db = getDb();
      const generated = db.generateMissingCodes();
      res.json({ generated });
    } catch (error) {
      console.error('Failed to generate missing codes:', error);
      res.status(500).json({ error: 'Unable to generate access codes.' });
    }
  });

  app.post('/api/admin/draw', requireAdminAuth, (_req, res) => {
    try {
      const db = getDb();
      const result = db.executeSecretDraw();
      res.json({ ok: true, count: result.count, drawAt: result.drawAt });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : '';
      if (msg === 'DRAW_ALREADY_COMPLETED') {
        res.status(409).json({ error: 'The Secret Santa draw has already been completed.' });
        return;
      }
      console.error('Failed to execute draw:', error);
      res.status(500).json({ error: msg || 'Unable to execute draw.' });
    }
  });

  app.post('/api/admin/reset', requireAdminAuth, (req, res) => {
    try {
      const { confirmation, restoreDefaultParticipants } = req.body ?? {};
      if (confirmation !== 'RESET 2026') {
        res.status(400).json({ error: 'Please type RESET 2026 to confirm resetting the event.' });
        return;
      }
      const db = getDb();
      db.resetEvent(Boolean(restoreDefaultParticipants));
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to reset event:', error);
      res.status(500).json({ error: 'Unable to reset event.' });
    }
  });

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`santa. server listening on http://0.0.0.0:${port}`);
  });
}

const isEntryPoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isEntryPoint) {
  startServer().catch((err) => {
    console.error('Server failed to start:', err);
    process.exit(1);
  });
}
