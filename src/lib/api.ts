import type {
  AdminDashboardView,
  AdminParticipantView,
  IssuedAccessCode,
  ParticipantSelfView,
  PublicMetaResponse,
} from '../types.ts';

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export const api = {
  getPublicMeta: () => requestJson<PublicMetaResponse>('/api/public/meta'),

  participantLogin: (participantId: string, accessCode: string) =>
    requestJson<{ token: string; participant: ParticipantSelfView }>('/api/participant/login', {
      method: 'POST',
      body: JSON.stringify({ participantId, accessCode }),
    }),

  getParticipantMe: (token: string) =>
    requestJson<{ participant: ParticipantSelfView }>('/api/participant/me', {}, token),

  updateParticipantProfile: (
    token: string,
    payload: {
      displayName: string;
      giftPreferences: string;
      likes: string;
      dislikes: string;
    }
  ) =>
    requestJson<{ participant: ParticipantSelfView }>(
      '/api/participant/profile',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    ),

  revealParticipantAssignment: (token: string) =>
    requestJson<{ participant: ParticipantSelfView }>(
      '/api/participant/reveal',
      { method: 'POST' },
      token
    ),

  getAdminStatus: () =>
    requestJson<{ configured: boolean; usingEnvSecret: boolean }>('/api/admin/status'),

  setupAdminPassword: (password: string) =>
    requestJson<{ token: string }>('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  adminLogin: (password: string) =>
    requestJson<{ token: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  getAdminDashboard: (token: string) =>
    requestJson<AdminDashboardView>('/api/admin/dashboard', {}, token),

  addParticipant: (token: string, name: string) =>
    requestJson<{ participant: AdminParticipantView }>(
      '/api/admin/participants',
      {
        method: 'POST',
        body: JSON.stringify({ name }),
      },
      token
    ),

  updateParticipantName: (token: string, id: string, name: string) =>
    requestJson<{ ok: boolean }>(
      `/api/admin/participants/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ name }),
      },
      token
    ),

  removeParticipant: (token: string, id: string) =>
    requestJson<{ ok: boolean }>(
      `/api/admin/participants/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  generateParticipantCode: (token: string, id: string) =>
    requestJson<IssuedAccessCode>(
      `/api/admin/participants/${encodeURIComponent(id)}/code`,
      { method: 'POST' },
      token
    ),

  generateMissingCodes: (token: string) =>
    requestJson<{ generated: IssuedAccessCode[] }>(
      '/api/admin/codes/generate-missing',
      { method: 'POST' },
      token
    ),

  startDraw: (token: string) =>
    requestJson<{ ok: boolean; count: number; drawAt: string }>(
      '/api/admin/draw',
      { method: 'POST' },
      token
    ),

  resetEvent: (token: string, confirmation: string, restoreDefaultParticipants: boolean) =>
    requestJson<{ ok: boolean }>(
      '/api/admin/reset',
      {
        method: 'POST',
        body: JSON.stringify({ confirmation, restoreDefaultParticipants }),
      },
      token
    ),
};

export { ApiError };
