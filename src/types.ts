export interface PublicParticipantOption {
  id: string;
  name: string;
}

export interface PublicMetaResponse {
  eventDate: string;
  drawCompleted: boolean;
  participantCount: number;
  participants: PublicParticipantOption[];
}

export interface RecipientProfile {
  name: string;
  displayName: string;
  giftPreferences: string;
  likes: string;
  dislikes: string;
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
  assignment: RecipientProfile | null;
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

export interface IssuedAccessCode {
  id: string;
  name: string;
  accessCode: string;
}
