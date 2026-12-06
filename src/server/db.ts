import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  generateAccessCode,
  hashSecret,
  normalizeAccessCode,
  verifyHashedSecret,
} from './auth.ts';
import { generateSecretDraw } from './draw.ts';

export const DEFAULT_PARTICIPANTS: Array<{ id: string; name: string }> = [
  { id: 'ariv', name: 'Ariv' },
  { id: 'nivan', name: 'Nivan' },
  { id: 'theevan', name: 'Theevan' },
  { id: 'bhavyansh', name: 'Bhavyansh' },
  { id: 'aarav-shah', name: 'Aarav Shah' },
  { id: 'aarav-sutaria', name: 'Aarav Sutaria' },
  { id: 'yatharth', name: 'Yatharth' },
  { id: 'arhaum-jain', name: 'Arhaum Jain' },
  { id: 'nitya', name: 'Nitya' },
  { id: 'aahna', name: 'Aahna' },
  { id: 'ira', name: 'Ira' },
  { id: 'reya', name: 'Reya' },
  { id: 'kiyaa', name: 'Kiyaa' },
  { id: 'aarna-shah-9g', name: 'Aarna Shah (9G)' },
  { id: 'aarna-shah-9a', name: 'Aarna Shah (9A)' },
];

export interface PublicParticipantOption {
  id: string;
  name: string;
}

export interface ParticipantSelfView {
  id: string;
  name: string;
  displayName: string;
  giftPreferences: string;
  likes: string;
  dislikes: string;
  isRegistered: boolean;
  hasRevealed: boolean;
  revealedAt: string | null;
  drawCompleted: boolean;
  eventDate: string;
  assignment: {
    name: string;
    displayName: string;
    giftPreferences: string;
    likes: string;
    dislikes: string;
  } | null;
}

export interface AdminParticipantView {
  id: string;
  name: string;
  displayName: string;
  isRegistered: boolean;
  hasRevealed: boolean;
  hasAccessCode: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDashboardView {
  event: {
    eventDate: string;
    drawCompleted: boolean;
    drawAt: string | null;
    totalParticipants: number;
    registeredCount: number;
    codedCount: number;
    revealedCount: number;
  };
  participants: AdminParticipantView[];
}

function slugifyName(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `guest-${crypto.randomBytes(3).toString('hex')}`;
}

class SantaDatabase {
  private db: DatabaseSync;

  constructor(dbPath?: string) {
    const resolvedPath =
      dbPath || path.join(process.cwd(), '.data', 'santa2026.db');
    if (resolvedPath !== ':memory:') {
      fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
    }
    this.db = new DatabaseSync(resolvedPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS event_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        event_date TEXT NOT NULL DEFAULT '2026-12-19',
        draw_completed INTEGER NOT NULL DEFAULT 0,
        draw_at TEXT,
        admin_password_hash TEXT,
        seeded_default INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS participants (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL DEFAULT '',
        gift_preferences TEXT NOT NULL DEFAULT '',
        likes TEXT NOT NULL DEFAULT '',
        dislikes TEXT NOT NULL DEFAULT '',
        access_code_hash TEXT,
        is_registered INTEGER NOT NULL DEFAULT 0,
        has_revealed INTEGER NOT NULL DEFAULT 0,
        revealed_at TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS assignments (
        giver_id TEXT PRIMARY KEY REFERENCES participants(id) ON DELETE CASCADE,
        recipient_id TEXT NOT NULL UNIQUE REFERENCES participants(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        CHECK (giver_id != recipient_id)
      );
    `);

    const state = this.db.prepare('SELECT id, seeded_default FROM event_state WHERE id = 1').get() as
      | { id: number; seeded_default: number }
      | undefined;

    if (!state) {
      this.db
        .prepare('INSERT INTO event_state (id, event_date, draw_completed, seeded_default) VALUES (1, ?, 0, 1)')
        .run('2026-12-19');
      this.seedDefaultParticipants();
    } else {
      this.db
        .prepare("UPDATE event_state SET event_date = '2026-12-19' WHERE id = 1 AND event_date = '2026-12-23'")
        .run();
      if (state.seeded_default === 0) {
        this.seedDefaultParticipants();
        this.db.prepare('UPDATE event_state SET seeded_default = 1 WHERE id = 1').run();
      }
    }
  }

  private seedDefaultParticipants(): void {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO participants (
        id, name, display_name, gift_preferences, likes, dislikes,
        access_code_hash, is_registered, has_revealed, revealed_at,
        sort_order, created_at, updated_at
      ) VALUES (?, ?, '', '', '', '', NULL, 0, 0, NULL, ?, ?, ?)
    `);
    DEFAULT_PARTICIPANTS.forEach((p, idx) => {
      stmt.run(p.id, p.name, idx + 1, now, now);
    });
  }

  public getPublicMeta(): {
    eventDate: string;
    drawCompleted: boolean;
    participantCount: number;
    participants: PublicParticipantOption[];
  } {
    const event = this.db
      .prepare('SELECT event_date, draw_completed FROM event_state WHERE id = 1')
      .get() as { event_date: string; draw_completed: number };
    const rows = this.db
      .prepare('SELECT id, name FROM participants ORDER BY sort_order ASC, created_at ASC')
      .all() as Array<{ id: string; name: string }>;

    return {
      eventDate: event.event_date,
      drawCompleted: event.draw_completed === 1,
      participantCount: rows.length,
      participants: rows,
    };
  }

  public authenticateParticipant(participantId: string, rawCode: string): ParticipantSelfView | null {
    const row = this.db
      .prepare('SELECT id, access_code_hash FROM participants WHERE id = ?')
      .get(participantId) as { id: string; access_code_hash: string | null } | undefined;

    if (!row || !row.access_code_hash) {
      return null;
    }

    const normalized = normalizeAccessCode(rawCode);
    if (!normalized) return null;

    const valid = verifyHashedSecret(normalized, row.access_code_hash);
    if (!valid) return null;

    return this.getParticipantSelf(participantId);
  }

  public getParticipantSelf(participantId: string): ParticipantSelfView | null {
    const row = this.db
      .prepare(`
        SELECT id, name, display_name, gift_preferences, likes, dislikes,
               is_registered, has_revealed, revealed_at
        FROM participants WHERE id = ?
      `)
      .get(participantId) as
      | {
          id: string;
          name: string;
          display_name: string;
          gift_preferences: string;
          likes: string;
          dislikes: string;
          is_registered: number;
          has_revealed: number;
          revealed_at: string | null;
        }
      | undefined;

    if (!row) return null;

    const event = this.db
      .prepare('SELECT event_date, draw_completed FROM event_state WHERE id = 1')
      .get() as { event_date: string; draw_completed: number };

    let assignment: ParticipantSelfView['assignment'] = null;
    if (row.has_revealed === 1 && event.draw_completed === 1) {
      const recipient = this.db
        .prepare(`
          SELECT r.name, r.display_name, r.gift_preferences, r.likes, r.dislikes
          FROM assignments a
          JOIN participants r ON r.id = a.recipient_id
          WHERE a.giver_id = ?
        `)
        .get(participantId) as
        | {
            name: string;
            display_name: string;
            gift_preferences: string;
            likes: string;
            dislikes: string;
          }
        | undefined;

      if (recipient) {
        assignment = {
          name: recipient.name,
          displayName: recipient.display_name,
          giftPreferences: recipient.gift_preferences,
          likes: recipient.likes,
          dislikes: recipient.dislikes,
        };
      }
    }

    return {
      id: row.id,
      name: row.name,
      displayName: row.display_name,
      giftPreferences: row.gift_preferences,
      likes: row.likes,
      dislikes: row.dislikes,
      isRegistered: row.is_registered === 1,
      hasRevealed: row.has_revealed === 1,
      revealedAt: row.revealed_at,
      drawCompleted: event.draw_completed === 1,
      eventDate: event.event_date,
      assignment,
    };
  }

  public updateParticipantProfile(
    participantId: string,
    payload: {
      displayName: string;
      giftPreferences: string;
      likes: string;
      dislikes: string;
    }
  ): ParticipantSelfView {
    const now = new Date().toISOString();
    const res = this.db
      .prepare(`
        UPDATE participants
        SET display_name = ?,
            gift_preferences = ?,
            likes = ?,
            dislikes = ?,
            is_registered = 1,
            updated_at = ?
        WHERE id = ?
      `)
      .run(
        payload.displayName.trim().slice(0, 80),
        payload.giftPreferences.trim().slice(0, 500),
        payload.likes.trim().slice(0, 400),
        payload.dislikes.trim().slice(0, 400),
        now,
        participantId
      );

    if (res.changes === 0) {
      throw new Error('Participant not found.');
    }

    const updated = this.getParticipantSelf(participantId);
    if (!updated) throw new Error('Participant not found.');
    return updated;
  }

  public revealParticipantAssignment(participantId: string): ParticipantSelfView {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const event = this.db
        .prepare('SELECT draw_completed FROM event_state WHERE id = 1')
        .get() as { draw_completed: number };
      if (event.draw_completed !== 1) {
        throw new Error('DRAW_NOT_READY');
      }

      const participant = this.db
        .prepare('SELECT id, has_revealed, revealed_at FROM participants WHERE id = ?')
        .get(participantId) as
        | { id: string; has_revealed: number; revealed_at: string | null }
        | undefined;
      if (!participant) {
        throw new Error('PARTICIPANT_NOT_FOUND');
      }

      const assignmentExists = this.db
        .prepare('SELECT recipient_id FROM assignments WHERE giver_id = ?')
        .get(participantId) as { recipient_id: string } | undefined;
      if (!assignmentExists) {
        throw new Error('ASSIGNMENT_NOT_FOUND');
      }

      if (participant.has_revealed === 0) {
        const now = new Date().toISOString();
        this.db
          .prepare(`
            UPDATE participants
            SET has_revealed = 1,
                revealed_at = ?,
                updated_at = ?
            WHERE id = ?
          `)
          .run(now, now, participantId);
      }

      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }

    const selfView = this.getParticipantSelf(participantId);
    if (!selfView || !selfView.assignment) {
      throw new Error('Unable to load revealed assignment.');
    }
    return selfView;
  }

  public getAdminAuthStatus(): { configured: boolean; usingEnvSecret: boolean } {
    const envPwd = process.env.ADMIN_PASSWORD?.trim();
    if (envPwd && envPwd.length > 0) {
      return { configured: true, usingEnvSecret: true };
    }
    const row = this.db
      .prepare('SELECT admin_password_hash FROM event_state WHERE id = 1')
      .get() as { admin_password_hash: string | null };
    return { configured: Boolean(row.admin_password_hash), usingEnvSecret: false };
  }

  public setupFirstRunAdminPassword(password: string): boolean {
    const envPwd = process.env.ADMIN_PASSWORD?.trim();
    if (envPwd && envPwd.length > 0) {
      return false;
    }
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const row = this.db
        .prepare('SELECT admin_password_hash FROM event_state WHERE id = 1')
        .get() as { admin_password_hash: string | null };
      if (row.admin_password_hash) {
        this.db.exec('ROLLBACK;');
        return false;
      }
      const hashed = hashSecret(password);
      this.db
        .prepare('UPDATE event_state SET admin_password_hash = ? WHERE id = 1')
        .run(hashed);
      this.db.exec('COMMIT;');
      return true;
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  public verifyAdminPassword(candidate: string): boolean {
    const envPwd = process.env.ADMIN_PASSWORD?.trim();
    if (envPwd && envPwd.length > 0) {
      // Compare SHA-256 digests in constant time
      const a = crypto.createHash('sha256').update(candidate).digest();
      const b = crypto.createHash('sha256').update(envPwd).digest();
      return crypto.timingSafeEqual(a, b);
    }
    const row = this.db
      .prepare('SELECT admin_password_hash FROM event_state WHERE id = 1')
      .get() as { admin_password_hash: string | null };
    if (!row.admin_password_hash) return false;
    return verifyHashedSecret(candidate, row.admin_password_hash);
  }

  /**
   * Returns organiser dashboard view.
   * STRICT PRIVACY INVARIANT: Never queries or exposes `assignments` or `access_code_hash`.
   */
  public getAdminDashboard(): AdminDashboardView {
    const event = this.db
      .prepare('SELECT event_date, draw_completed, draw_at FROM event_state WHERE id = 1')
      .get() as { event_date: string; draw_completed: number; draw_at: string | null };

    const rows = this.db
      .prepare(`
        SELECT id, name, display_name, is_registered, has_revealed,
               (access_code_hash IS NOT NULL) AS has_access_code,
               created_at, updated_at
        FROM participants
        ORDER BY sort_order ASC, created_at ASC
      `)
      .all() as Array<{
      id: string;
      name: string;
      display_name: string;
      is_registered: number;
      has_revealed: number;
      has_access_code: number;
      created_at: string;
      updated_at: string;
    }>;

    const participants: AdminParticipantView[] = rows.map((r) => ({
      id: r.id,
      name: r.name,
      displayName: r.display_name,
      isRegistered: r.is_registered === 1,
      hasRevealed: r.has_revealed === 1,
      hasAccessCode: r.has_access_code === 1,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));

    return {
      event: {
        eventDate: event.event_date,
        drawCompleted: event.draw_completed === 1,
        drawAt: event.draw_at,
        totalParticipants: participants.length,
        registeredCount: participants.filter((p) => p.isRegistered).length,
        codedCount: participants.filter((p) => p.hasAccessCode).length,
        revealedCount: participants.filter((p) => p.hasRevealed).length,
      },
      participants,
    };
  }

  public addParticipant(rawName: string): AdminParticipantView {
    const name = rawName.trim().slice(0, 80);
    if (!name) throw new Error('Participant name is required.');

    const event = this.db
      .prepare('SELECT draw_completed FROM event_state WHERE id = 1')
      .get() as { draw_completed: number };
    if (event.draw_completed === 1) {
      throw new Error('DRAW_LOCKED');
    }

    const baseId = slugifyName(name);
    let candidateId = baseId;
    let suffix = 2;
    while (this.db.prepare('SELECT 1 FROM participants WHERE id = ?').get(candidateId)) {
      candidateId = `${baseId}-${suffix++}`;
    }

    const maxOrder = this.db
      .prepare('SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM participants')
      .get() as { max_order: number };
    const now = new Date().toISOString();

    this.db
      .prepare(`
        INSERT INTO participants (
          id, name, display_name, gift_preferences, likes, dislikes,
          access_code_hash, is_registered, has_revealed, revealed_at,
          sort_order, created_at, updated_at
        ) VALUES (?, ?, '', '', '', '', NULL, 0, 0, NULL, ?, ?, ?)
      `)
      .run(candidateId, name, maxOrder.max_order + 1, now, now);

    return {
      id: candidateId,
      name,
      displayName: '',
      isRegistered: false,
      hasRevealed: false,
      hasAccessCode: false,
      createdAt: now,
      updatedAt: now,
    };
  }

  public updateParticipantName(participantId: string, rawName: string): void {
    const name = rawName.trim().slice(0, 80);
    if (!name) throw new Error('Participant name is required.');

    const event = this.db
      .prepare('SELECT draw_completed FROM event_state WHERE id = 1')
      .get() as { draw_completed: number };
    if (event.draw_completed === 1) {
      throw new Error('DRAW_LOCKED');
    }

    const now = new Date().toISOString();
    const res = this.db
      .prepare('UPDATE participants SET name = ?, updated_at = ? WHERE id = ?')
      .run(name, now, participantId);
    if (res.changes === 0) {
      throw new Error('Participant not found.');
    }
  }

  public removeParticipant(participantId: string): void {
    const event = this.db
      .prepare('SELECT draw_completed FROM event_state WHERE id = 1')
      .get() as { draw_completed: number };
    if (event.draw_completed === 1) {
      throw new Error('DRAW_LOCKED');
    }

    const res = this.db.prepare('DELETE FROM participants WHERE id = ?').run(participantId);
    if (res.changes === 0) {
      throw new Error('Participant not found.');
    }
  }

  public generateParticipantCode(participantId: string): { id: string; name: string; accessCode: string } {
    const row = this.db
      .prepare('SELECT id, name FROM participants WHERE id = ?')
      .get(participantId) as { id: string; name: string } | undefined;
    if (!row) {
      throw new Error('Participant not found.');
    }

    const accessCode = generateAccessCode();
    const normalized = normalizeAccessCode(accessCode);
    const hashed = hashSecret(normalized);
    const now = new Date().toISOString();

    this.db
      .prepare('UPDATE participants SET access_code_hash = ?, updated_at = ? WHERE id = ?')
      .run(hashed, now, participantId);

    return { id: row.id, name: row.name, accessCode };
  }

  public generateMissingCodes(): Array<{ id: string; name: string; accessCode: string }> {
    const rows = this.db
      .prepare('SELECT id, name FROM participants WHERE access_code_hash IS NULL ORDER BY sort_order ASC')
      .all() as Array<{ id: string; name: string }>;

    const issued: Array<{ id: string; name: string; accessCode: string }> = [];
    const now = new Date().toISOString();

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const stmt = this.db.prepare(
        'UPDATE participants SET access_code_hash = ?, updated_at = ? WHERE id = ?'
      );
      for (const row of rows) {
        const accessCode = generateAccessCode();
        const normalized = normalizeAccessCode(accessCode);
        const hashed = hashSecret(normalized);
        stmt.run(hashed, now, row.id);
        issued.push({ id: row.id, name: row.name, accessCode });
      }
      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }

    return issued;
  }

  public executeSecretDraw(): { count: number; drawAt: string } {
    const drawAt = new Date().toISOString();

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const event = this.db
        .prepare('SELECT draw_completed FROM event_state WHERE id = 1')
        .get() as { draw_completed: number };
      if (event.draw_completed === 1) {
        throw new Error('DRAW_ALREADY_COMPLETED');
      }

      const participants = this.db
        .prepare('SELECT id, name FROM participants ORDER BY sort_order ASC, created_at ASC')
        .all() as Array<{ id: string; name: string }>;

      if (participants.length < 2) {
        throw new Error('At least 2 participants are needed to start the draw.');
      }

      const pairs = generateSecretDraw(participants);

      this.db.prepare('DELETE FROM assignments').run();
      const insertStmt = this.db.prepare(
        'INSERT INTO assignments (giver_id, recipient_id, created_at) VALUES (?, ?, ?)'
      );
      for (const pair of pairs) {
        insertStmt.run(pair.giverId, pair.recipientId, drawAt);
      }

      this.db
        .prepare('UPDATE participants SET has_revealed = 0, revealed_at = NULL')
        .run();

      this.db
        .prepare('UPDATE event_state SET draw_completed = 1, draw_at = ? WHERE id = 1')
        .run(drawAt);

      this.db.exec('COMMIT;');
      return { count: pairs.length, drawAt };
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  public resetEvent(restoreDefaultParticipants = false): void {
    const now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      this.db.prepare('DELETE FROM assignments').run();
      this.db
        .prepare('UPDATE event_state SET draw_completed = 0, draw_at = NULL WHERE id = 1')
        .run();

      if (restoreDefaultParticipants) {
        this.db.prepare('DELETE FROM participants').run();
        this.seedDefaultParticipants();
      } else {
        this.db
          .prepare('UPDATE participants SET has_revealed = 0, revealed_at = NULL, updated_at = ?')
          .run(now);
      }

      this.db.exec('COMMIT;');
    } catch (err) {
      this.db.exec('ROLLBACK;');
      throw err;
    }
  }

  public close(): void {
    this.db.close();
  }
}

declare global {
  var _santaDb: SantaDatabase | undefined;
}

export function getDb(): SantaDatabase {
  if (!global._santaDb) {
    global._santaDb = new SantaDatabase();
  }
  return global._santaDb;
}

export { SantaDatabase };
