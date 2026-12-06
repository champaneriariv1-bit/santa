import crypto from 'node:crypto';

export interface DrawParticipant {
  id: string;
  name: string;
}

export interface DrawAssignment {
  giverId: string;
  recipientId: string;
}

function shuffleCrypto<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function isNitya(p: DrawParticipant): boolean {
  return p.id === 'nitya' || p.name.trim().toLowerCase() === 'nitya';
}

function isAriv(p: DrawParticipant): boolean {
  return p.id === 'ariv' || p.name.trim().toLowerCase() === 'ariv';
}

/**
 * Generates a valid Secret Santa bijection across all participants.
 * Rules enforced:
 * - Nobody can pick themselves.
 * - Every participant gives to exactly one person and receives from exactly one person.
 * - Special fixed rule: If Nitya and Ariv are both present, Nitya MUST receive Ariv,
 *   and Ariv MUST NOT be assigned to anyone else.
 */
export function generateSecretDraw(participants: DrawParticipant[]): DrawAssignment[] {
  if (participants.length < 2) {
    throw new Error('At least 2 participants are required to run the Secret Santa draw.');
  }

  const uniqueIds = new Set(participants.map((p) => p.id));
  if (uniqueIds.size !== participants.length) {
    throw new Error('Duplicate participant identities detected.');
  }

  const nitya = participants.find(isNitya);
  const ariv = participants.find(isAriv);

  const assignments: DrawAssignment[] = [];
  let remainingGivers = [...participants];
  let remainingRecipients = [...participants];

  if (nitya && ariv) {
    if (nitya.id === ariv.id) {
      throw new Error('Nitya and Ariv must be distinct participants.');
    }
    assignments.push({ giverId: nitya.id, recipientId: ariv.id });
    remainingGivers = participants.filter((p) => p.id !== nitya.id);
    remainingRecipients = participants.filter((p) => p.id !== ariv.id);
  }

  // Uniform rejection sampling over constrained bijections (average ~2.7 tries for N=14)
  const maxAttempts = 5000;
  let matched: DrawAssignment[] | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const candidateRecipients = shuffleCrypto(remainingRecipients);
    let valid = true;
    const candidatePairs: DrawAssignment[] = [];

    for (let i = 0; i < remainingGivers.length; i++) {
      const giver = remainingGivers[i];
      const recipient = candidateRecipients[i];
      if (giver.id === recipient.id) {
        valid = false;
        break;
      }
      candidatePairs.push({ giverId: giver.id, recipientId: recipient.id });
    }

    if (valid) {
      matched = candidatePairs;
      break;
    }
  }

  // Deterministic backtracking fallback for edge cases (e.g. tiny custom test lists of 2 participants)
  if (!matched) {
    const used = new Set<string>();
    const path: DrawAssignment[] = [];
    const backtrack = (idx: number): boolean => {
      if (idx === remainingGivers.length) return true;
      const giver = remainingGivers[idx];
      const choices = shuffleCrypto(
        remainingRecipients.filter((r) => !used.has(r.id) && r.id !== giver.id)
      );
      for (const choice of choices) {
        used.add(choice.id);
        path.push({ giverId: giver.id, recipientId: choice.id });
        if (backtrack(idx + 1)) return true;
        path.pop();
        used.delete(choice.id);
      }
      return false;
    };

    if (!backtrack(0)) {
      throw new Error('Unable to find a valid assignment distribution for the current participant list.');
    }
    matched = path;
  }

  const finalAssignments = [...assignments, ...matched];

  // Strict post-generation invariant verification
  verifyDrawInvariants(participants, finalAssignments, nitya?.id, ariv?.id);
  return finalAssignments;
}

export function verifyDrawInvariants(
  participants: DrawParticipant[],
  assignments: DrawAssignment[],
  nityaId?: string,
  arivId?: string
): void {
  if (assignments.length !== participants.length) {
    throw new Error('Draw verification failed: assignment count mismatch.');
  }

  const giverSet = new Set<string>();
  const recipientSet = new Set<string>();
  const participantIds = new Set(participants.map((p) => p.id));

  for (const pair of assignments) {
    if (!participantIds.has(pair.giverId) || !participantIds.has(pair.recipientId)) {
      throw new Error('Draw verification failed: unknown participant reference.');
    }
    if (pair.giverId === pair.recipientId) {
      throw new Error('Draw verification failed: self-assignment detected.');
    }
    if (giverSet.has(pair.giverId)) {
      throw new Error('Draw verification failed: participant assigned multiple recipients.');
    }
    if (recipientSet.has(pair.recipientId)) {
      throw new Error('Draw verification failed: participant assigned twice.');
    }
    giverSet.add(pair.giverId);
    recipientSet.add(pair.recipientId);
  }

  if (giverSet.size !== participants.length || recipientSet.size !== participants.length) {
    throw new Error('Draw verification failed: incomplete bijection.');
  }

  if (nityaId && arivId) {
    const nityaPair = assignments.find((a) => a.giverId === nityaId);
    if (!nityaPair || nityaPair.recipientId !== arivId) {
      throw new Error('Draw verification failed: fixed assignment invariant violated.');
    }
  }
}
