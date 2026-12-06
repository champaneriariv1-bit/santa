import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { api, ApiError } from '../lib/api.ts';
import { auth, db, googleAuthProvider } from '../lib/firebase.ts';
import { handleFirestoreError, OperationType } from '../lib/firestore-errors.ts';
import type { AdminDashboardView, IssuedAccessCode } from '../types.ts';

interface AdminDashboardProps {
  adminToken: string | null;
  onAdminTokenChange: (token: string | null) => void;
  onPublicMetaChanged: () => void;
}

export function AdminDashboard({
  adminToken,
  onAdminTokenChange,
  onPublicMetaChanged,
}: AdminDashboardProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [dashboard, setDashboard] = useState<AdminDashboardView | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [dashError, setDashError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Add / edit participant
  const [newName, setNewName] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  // Issued codes sheet (shown once after generation)
  const [issuedCodes, setIssuedCodes] = useState<IssuedAccessCode[] | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Draw & reset confirmation modals
  const [drawConfirmOpen, setDrawConfirmOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetTyped, setResetTyped] = useState('');
  const [restoreDefaults, setRestoreDefaults] = useState(false);
  const [resetting, setResetting] = useState(false);

  // Optional Firestore backup sync
  const [syncingCloud, setSyncingCloud] = useState(false);

  const fetchStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const s = await api.getAdminStatus();
      setConfigured(s.configured);
    } catch {
      setAuthError('Unable to check organiser setup status.');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!adminToken) return;
    setDashLoading(true);
    setDashError(null);
    try {
      const data = await api.getAdminDashboard(adminToken);
      setDashboard(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onAdminTokenChange(null);
      } else {
        setDashError(
          err instanceof ApiError ? err.message : 'Unable to load dashboard.'
        );
      }
    } finally {
      setDashLoading(false);
    }
  }, [adminToken, onAdminTokenChange]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (adminToken) {
      loadDashboard();
    } else {
      setDashboard(null);
    }
  }, [adminToken, loadDashboard]);

  const handleFirstRunSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passwordInput.trim().length < 8) {
      setAuthError('Please choose a password of at least 8 characters.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await api.setupAdminPassword(passwordInput);
      setPasswordInput('');
      setConfirmPasswordInput('');
      setConfigured(true);
      onAdminTokenChange(res.token);
    } catch (err) {
      setAuthError(
        err instanceof ApiError ? err.message : 'Unable to complete organiser setup.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAdminLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passwordInput) {
      setAuthError('Please enter the organiser password.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await api.adminLogin(passwordInput);
      setPasswordInput('');
      onAdminTokenChange(res.token);
    } catch (err) {
      setAuthError(
        err instanceof ApiError ? err.message : 'Incorrect organiser password.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddParticipant = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken || !newName.trim()) return;
    setDashError(null);
    setActionNotice(null);
    setAdding(true);
    try {
      await api.addParticipant(adminToken, newName);
      setNewName('');
      await loadDashboard();
      onPublicMetaChanged();
      setActionNotice('Participant added to the exchange.');
    } catch (err) {
      setDashError(err instanceof ApiError ? err.message : 'Could not add participant.');
    } finally {
      setAdding(false);
    }
  };

  const handleSaveEdit = async (id: string) => {
    if (!adminToken || !editingName.trim()) return;
    setDashError(null);
    try {
      await api.updateParticipantName(adminToken, id, editingName);
      setEditingId(null);
      setEditingName('');
      await loadDashboard();
      onPublicMetaChanged();
    } catch (err) {
      setDashError(err instanceof ApiError ? err.message : 'Could not update participant.');
    }
  };

  const handleRemoveParticipant = async (id: string, name: string) => {
    if (!adminToken) return;
    setDashError(null);
    setActionNotice(null);
    try {
      await api.removeParticipant(adminToken, id);
      await loadDashboard();
      onPublicMetaChanged();
      setActionNotice(`Removed ${name} from the list.`);
    } catch (err) {
      setDashError(err instanceof ApiError ? err.message : 'Could not remove participant.');
    }
  };

  const handleGenerateOneCode = async (id: string) => {
    if (!adminToken) return;
    setDashError(null);
    try {
      const res = await api.generateParticipantCode(adminToken, id);
      setIssuedCodes([res]);
      await loadDashboard();
    } catch (err) {
      setDashError(err instanceof ApiError ? err.message : 'Unable to generate code.');
    }
  };

  const handleGenerateMissingCodes = async () => {
    if (!adminToken) return;
    setDashError(null);
    try {
      const res = await api.generateMissingCodes(adminToken);
      if (res.generated.length === 0) {
        setActionNotice('All participants already have an active access code.');
      } else {
        setIssuedCodes(res.generated);
        await loadDashboard();
      }
    } catch (err) {
      setDashError(err instanceof ApiError ? err.message : 'Unable to generate codes.');
    }
  };

  const handleCopyCode = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleStartDraw = async () => {
    if (!adminToken) return;
    setDashError(null);
    setDrawing(true);
    try {
      const res = await api.startDraw(adminToken);
      setDrawConfirmOpen(false);
      await loadDashboard();
      onPublicMetaChanged();
      setActionNotice(
        `Secret Santa draw completed across ${res.count} participants. Assignments are now sealed.`
      );
    } catch (err) {
      setDashError(err instanceof ApiError ? err.message : 'Unable to run draw.');
    } finally {
      setDrawing(false);
    }
  };

  const handleResetEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setDashError(null);
    setResetting(true);
    try {
      await api.resetEvent(adminToken, resetTyped.trim(), restoreDefaults);
      setResetConfirmOpen(false);
      setResetTyped('');
      setRestoreDefaults(false);
      await loadDashboard();
      onPublicMetaChanged();
      setActionNotice('Event draw and reveal statuses have been reset.');
    } catch (err) {
      setDashError(err instanceof ApiError ? err.message : 'Unable to reset event.');
    } finally {
      setResetting(false);
    }
  };

  const handleCloudArchiveSync = async () => {
    if (!dashboard) return;
    setSyncingCloud(true);
    setDashError(null);
    setActionNotice(null);
    try {
      let user = auth.currentUser;
      if (!user) {
        const cred = await signInWithPopup(auth, googleAuthProvider);
        user = cred.user;
      }
      const eventRef = doc(db, 'events', 'santa-2026');
      try {
        await setDoc(eventRef, {
          title: 'santa. — Secret Santa 2026',
          eventDate: dashboard.event.eventDate,
          drawCompleted: dashboard.event.drawCompleted,
          participantCount: dashboard.event.totalParticipants,
          revealedCount: dashboard.event.revealedCount,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'events/santa-2026');
      }

      const batch = writeBatch(db);
      for (const p of dashboard.participants) {
        const pRef = doc(db, 'events', 'santa-2026', 'participants', p.id);
        batch.set(pRef, {
          eventId: 'santa-2026',
          name: p.name,
          displayName: p.displayName,
          isRegistered: p.isRegistered,
          hasRevealed: p.hasRevealed,
          ownerUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          'events/santa-2026/participants'
        );
      }

      setActionNotice(
        'Non-secret attendance summary synced to your Firebase organiser archive.'
      );
    } catch (err) {
      setDashError(
        err instanceof Error
          ? err.message
          : 'Cloud archive sync was cancelled or unauthorized.'
      );
    } finally {
      setSyncingCloud(false);
    }
  };

  if (statusLoading) {
    return (
      <section className="max-w-lg mx-auto px-5 py-20 text-center">
        <p className="font-serif text-2xl italic text-[#33231F]/70">
          Preparing organiser portal...
        </p>
      </section>
    );
  }

  // First-run setup or password gate
  if (!adminToken) {
    return (
      <section className="max-w-lg mx-auto px-5 sm:px-8 py-14 sm:py-20 paper-grain">
        <div className="bg-[#F3ECE0] border border-[#33231F]/15 p-7 sm:p-11">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#A77B58]">
            <Lock className="w-3.5 h-3.5" />
            <span>Organiser Portal</span>
          </div>

          <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-medium text-[#33231F]">
            {configured ? 'Organiser Sign-In' : 'Claim Organiser Password'}
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-[#33231F]/75">
            {configured
              ? 'Enter the organiser passphrase to manage participants, issue access codes, and launch the draw. Individual assignments remain hidden.'
              : 'Set the initial organiser password for this Secret Santa 2026 exchange. Once claimed, this setup gate locks automatically.'}
          </p>

          <form
            onSubmit={configured ? handleAdminLogin : handleFirstRunSetup}
            className="mt-7 space-y-5"
          >
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs uppercase tracking-[0.16em] text-[#33231F]/80 mb-2 font-medium"
              >
                {configured ? 'Organiser Password' : 'Choose Password (min 8 chars)'}
              </label>
              <input
                id="admin-password"
                type="password"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  setAuthError(null);
                }}
                placeholder="Enter organiser passphrase"
                className="w-full min-h-[48px] px-4 py-3 bg-[#E9DDCB] border border-[#33231F]/25 text-sm text-[#33231F] focus:outline-none focus:border-[#641F2B]"
              />
            </div>

            {!configured && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs uppercase tracking-[0.16em] text-[#33231F]/80 mb-2 font-medium"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  value={confirmPasswordInput}
                  onChange={(e) => {
                    setConfirmPasswordInput(e.target.value);
                    setAuthError(null);
                  }}
                  placeholder="Re-enter password"
                  className="w-full min-h-[48px] px-4 py-3 bg-[#E9DDCB] border border-[#33231F]/25 text-sm text-[#33231F] focus:outline-none focus:border-[#641F2B]"
                />
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="border border-[#641F2B]/35 bg-[#641F2B]/8 px-4 py-3 text-sm text-[#641F2B]"
              >
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="w-full min-h-[48px] px-6 py-3 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#4E1620] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {authBusy
                ? 'Verifying...'
                : configured
                  ? 'Unlock Dashboard'
                  : 'Set Password & Enter'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-14 paper-grain">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-[#33231F]/15">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-[#A77B58]">
            Organiser Console · 19 December 2026
          </p>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#33231F]">
            Secret Santa 2026 Management
          </h1>
          <p className="mt-2 text-xs text-[#33231F]/70 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#641F2B]" />
            <span>
              Zero-peek guarantee: individual matches are sealed on the server and never returned to this dashboard.
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={loadDashboard}
            disabled={dashLoading}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 border border-[#33231F]/25 text-xs uppercase tracking-[0.14em] font-semibold text-[#33231F] hover:border-[#641F2B] cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${dashLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleCloudArchiveSync}
            disabled={syncingCloud || !dashboard}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 border border-[#33231F]/25 text-xs uppercase tracking-[0.14em] font-semibold text-[#33231F] hover:border-[#641F2B] cursor-pointer whitespace-nowrap"
          >
            <span>{syncingCloud ? 'Syncing...' : 'Sync Status to Firebase'}</span>
          </button>

          <button
            type="button"
            onClick={() => onAdminTokenChange(null)}
            className="min-h-[42px] px-4 py-2 bg-[#33231F] text-[#E9DDCB] text-xs uppercase tracking-[0.14em] font-semibold hover:bg-[#4E1620] cursor-pointer whitespace-nowrap"
          >
            Lock Dashboard
          </button>
        </div>
      </div>

      {dashError && (
        <div className="mt-6 border border-[#641F2B]/40 bg-[#641F2B]/10 px-5 py-3.5 text-sm text-[#641F2B]">
          {dashError}
        </div>
      )}

      {actionNotice && (
        <div className="mt-6 border border-[#33231F]/25 bg-[#F3ECE0] px-5 py-3.5 text-sm text-[#33231F] flex items-center justify-between gap-4">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-[#33231F]/60 hover:text-[#33231F] cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {dashboard && (
        <>
          {/* KPI Summary Strip */}
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="bg-[#F3ECE0] border border-[#33231F]/15 p-5 sm:p-6">
              <div className="text-xs uppercase tracking-[0.16em] text-[#33231F]/65">
                Participants
              </div>
              <div className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#33231F] tabular-nums">
                {dashboard.event.totalParticipants}
              </div>
              <div className="mt-1 text-xs text-[#A77B58]">
                {dashboard.event.drawCompleted ? 'Locked after draw' : 'Editable before draw'}
              </div>
            </div>

            <div className="bg-[#F3ECE0] border border-[#33231F]/15 p-5 sm:p-6">
              <div className="text-xs uppercase tracking-[0.16em] text-[#33231F]/65">
                Codes Issued
              </div>
              <div className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#33231F] tabular-nums">
                {dashboard.event.codedCount} / {dashboard.event.totalParticipants}
              </div>
              <div className="mt-1 text-xs text-[#33231F]/65">
                Individual hashed credentials
              </div>
            </div>

            <div className="bg-[#F3ECE0] border border-[#33231F]/15 p-5 sm:p-6">
              <div className="text-xs uppercase tracking-[0.16em] text-[#33231F]/65">
                Wishlists Registered
              </div>
              <div className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#33231F] tabular-nums">
                {dashboard.event.registeredCount} / {dashboard.event.totalParticipants}
              </div>
              <div className="mt-1 text-xs text-[#33231F]/65">
                Completed preferences
              </div>
            </div>

            <div className="bg-[#641F2B] text-[#E9DDCB] border border-[#641F2B] p-5 sm:p-6">
              <div className="text-xs uppercase tracking-[0.16em] text-[#E9DDCB]/75">
                Assignments Revealed
              </div>
              <div className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#E9DDCB] tabular-nums">
                {dashboard.event.revealedCount} / {dashboard.event.totalParticipants}
              </div>
              <div className="mt-1 text-xs text-[#A77B58]">
                {dashboard.event.drawCompleted ? 'Draw active' : 'Draw not started'}
              </div>
            </div>
          </div>

          {/* Primary Organiser Controls */}
          <div className="mt-8 bg-[#F3ECE0] border border-[#33231F]/15 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <h2 className="font-serif text-2xl font-medium text-[#33231F]">
                Draw & Invitation Controls
              </h2>
              <p className="mt-1 text-sm text-[#33231F]/75">
                {dashboard.event.drawCompleted
                  ? 'All assignments are generated and locked. Participants can now reveal their match.'
                  : 'Issue access codes to all guests, then start the draw once the participant list is final.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleGenerateMissingCodes}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 border border-[#33231F]/25 bg-[#E9DDCB] text-xs uppercase tracking-[0.16em] font-semibold text-[#33231F] hover:border-[#641F2B] cursor-pointer whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4 text-[#641F2B]" />
                <span>Generate Missing Codes</span>
              </button>

              {!dashboard.event.drawCompleted && (
                <button
                  type="button"
                  onClick={() => setDrawConfirmOpen(true)}
                  className="min-h-[44px] px-6 py-2.5 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.16em] font-semibold hover:bg-[#4E1620] cursor-pointer whitespace-nowrap"
                >
                  Start the Draw
                </button>
              )}

              <button
                type="button"
                onClick={() => setResetConfirmOpen(true)}
                className="min-h-[44px] px-5 py-2.5 border border-[#641F2B]/40 text-xs uppercase tracking-[0.16em] font-semibold text-[#641F2B] hover:bg-[#641F2B]/8 cursor-pointer whitespace-nowrap"
              >
                Reset Event
              </button>
            </div>
          </div>

          {/* Participant Directory */}
          <div className="mt-8 bg-[#F3ECE0] border border-[#33231F]/15">
            <div className="p-6 border-b border-[#33231F]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-medium text-[#33231F]">
                  Guest List ({dashboard.participants.length})
                </h2>
                <p className="text-xs text-[#33231F]/65 mt-0.5">
                  Aarna Shah (9G) and Aarna Shah (9A) are maintained as distinct identities.
                </p>
              </div>

              {!dashboard.event.drawCompleted && (
                <form onSubmit={handleAddParticipant} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Add guest name..."
                    maxLength={80}
                    className="min-h-[42px] px-3.5 py-2 bg-[#E9DDCB] border border-[#33231F]/25 text-sm text-[#33231F] focus:outline-none focus:border-[#641F2B]"
                  />
                  <button
                    type="submit"
                    disabled={adding || !newName.trim()}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 bg-[#33231F] text-[#E9DDCB] text-xs uppercase tracking-[0.14em] font-semibold hover:bg-[#641F2B] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </form>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#33231F]/12 text-[11px] uppercase tracking-[0.16em] text-[#33231F]/65">
                    <th className="py-3.5 px-6 font-medium">#</th>
                    <th className="py-3.5 px-4 font-medium">Participant</th>
                    <th className="py-3.5 px-4 font-medium">Access Code</th>
                    <th className="py-3.5 px-4 font-medium">Registration</th>
                    <th className="py-3.5 px-4 font-medium">Reveal Status</th>
                    <th className="py-3.5 px-6 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#33231F]/10 text-sm">
                  {dashboard.participants.map((p, index) => (
                    <tr key={p.id} className="hover:bg-[#E9DDCB]/45 transition-colors">
                      <td className="py-4 px-6 font-mono text-xs text-[#33231F]/55 tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </td>

                      <td className="py-4 px-4">
                        {editingId === p.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              maxLength={80}
                              className="min-h-[36px] px-2.5 py-1 bg-[#E9DDCB] border border-[#641F2B] text-sm text-[#33231F]"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(p.id)}
                              className="min-h-[36px] px-3 bg-[#641F2B] text-[#E9DDCB] text-xs cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="min-h-[36px] px-2 text-xs text-[#33231F]/70 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div>
                            <div className="font-medium text-[#33231F]">{p.name}</div>
                            {p.displayName && p.displayName !== p.name && (
                              <div className="text-xs text-[#33231F]/60">
                                Display: {p.displayName}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="py-4 px-4 text-xs">
                        {p.hasAccessCode ? (
                          <span className="text-[#33231F] font-medium">Issued</span>
                        ) : (
                          <span className="text-[#641F2B] font-medium">Not generated</span>
                        )}
                      </td>

                      <td className="py-4 px-4 text-xs">
                        {p.isRegistered ? (
                          <span className="text-[#33231F] font-medium">Registered</span>
                        ) : (
                          <span className="text-[#33231F]/55">Pending</span>
                        )}
                      </td>

                      <td className="py-4 px-4 text-xs">
                        {p.hasRevealed ? (
                          <span className="text-[#641F2B] font-semibold">Revealed</span>
                        ) : (
                          <span className="text-[#33231F]/55">Sealed</span>
                        )}
                      </td>

                      <td className="py-4 px-6 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleGenerateOneCode(p.id)}
                            className="min-h-[36px] px-3 py-1.5 border border-[#33231F]/25 text-xs font-medium text-[#33231F] hover:border-[#641F2B] hover:text-[#641F2B] cursor-pointer whitespace-nowrap"
                          >
                            {p.hasAccessCode ? 'Regenerate Code' : 'Generate Code'}
                          </button>

                          {!dashboard.event.drawCompleted && (
                            <>
                              <button
                                type="button"
                                aria-label={`Edit ${p.name}`}
                                onClick={() => {
                                  setEditingId(p.id);
                                  setEditingName(p.name);
                                }}
                                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center border border-[#33231F]/20 text-[#33231F]/75 hover:border-[#641F2B] hover:text-[#641F2B] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove ${p.name}`}
                                onClick={() => handleRemoveParticipant(p.id, p.name)}
                                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center border border-[#33231F]/20 text-[#641F2B] hover:bg-[#641F2B]/10 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* One-time Issued Access Codes Modal */}
      {issuedCodes && (
        <div className="fixed inset-0 z-50 bg-[#33231F]/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F3ECE0] border border-[#33231F]/25 max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl">
            <div className="p-6 border-b border-[#33231F]/15 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[#641F2B] font-semibold">
                  One-Time Access Codes
                </p>
                <h3 className="mt-1 font-serif text-2xl font-medium text-[#33231F]">
                  Share Privately With Each Participant
                </h3>
                <p className="mt-1 text-xs text-[#33231F]/75">
                  Codes are stored only as cryptographic hashes on the server. Copy them before closing this window.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssuedCodes(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[#33231F] cursor-pointer"
                aria-label="Close access codes modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto divide-y divide-[#33231F]/12">
              {issuedCodes.map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <span className="text-sm font-medium text-[#33231F]">
                    {item.name}
                  </span>
                  <div className="flex items-center gap-3">
                    <code className="font-mono text-sm tracking-wider bg-[#E9DDCB] px-3 py-1.5 border border-[#33231F]/20 text-[#641F2B] tabular-nums">
                      {item.accessCode}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(item.id, item.accessCode)}
                      className="min-h-[36px] px-3 border border-[#33231F]/25 text-xs font-medium text-[#33231F] hover:border-[#641F2B] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#641F2B]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-5 border-t border-[#33231F]/15 flex items-center justify-between gap-3 bg-[#E9DDCB]/60">
              <button
                type="button"
                onClick={() =>
                  handleCopyCode(
                    'all',
                    issuedCodes.map((c) => `${c.name}: ${c.accessCode}`).join('\n')
                  )
                }
                className="min-h-[42px] px-5 border border-[#33231F]/25 text-xs uppercase tracking-[0.15em] font-semibold text-[#33231F] hover:border-[#641F2B] cursor-pointer"
              >
                {copiedId === 'all' ? 'Copied All' : 'Copy All Codes'}
              </button>
              <button
                type="button"
                onClick={() => setIssuedCodes(null)}
                className="min-h-[42px] px-6 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.15em] font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Draw Confirmation Modal */}
      {drawConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-[#33231F]/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#F3ECE0] border border-[#33231F]/25 max-w-md w-full p-7 shadow-2xl">
            <p className="text-xs uppercase tracking-[0.2em] text-[#641F2B] font-semibold">
              Confirm Secret Draw
            </p>
            <h3 className="mt-2 font-serif text-2xl font-medium text-[#33231F]">
              Seal all {dashboard?.event.totalParticipants} assignments now?
            </h3>
            <p className="mt-3 text-sm text-[#33231F]/75 leading-relaxed">
              Every participant will be randomly matched on the server. Once started, the guest list locks and participants can immediately reveal their own match.
            </p>
            <div className="mt-7 flex gap-3 justify-end">
              <button
                type="button"
                disabled={drawing}
                onClick={() => setDrawConfirmOpen(false)}
                className="min-h-[44px] px-5 border border-[#33231F]/25 text-xs uppercase tracking-[0.16em] font-semibold text-[#33231F] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={drawing}
                onClick={handleStartDraw}
                className="min-h-[44px] px-6 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.16em] font-semibold hover:bg-[#4E1620] disabled:opacity-60 cursor-pointer"
              >
                {drawing ? 'Drawing...' : 'Start Draw'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Event Confirmation Modal */}
      {resetConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-[#33231F]/65 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleResetEvent}
            className="bg-[#F3ECE0] border border-[#641F2B]/40 max-w-md w-full p-7 shadow-2xl"
          >
            <p className="text-xs uppercase tracking-[0.2em] text-[#641F2B] font-semibold">
              Explicit Confirmation Required
            </p>
            <h3 className="mt-2 font-serif text-2xl font-medium text-[#33231F]">
              Reset Secret Santa 2026?
            </h3>
            <p className="mt-3 text-sm text-[#33231F]/75 leading-relaxed">
              This will permanently erase the current draw and all participant reveal statuses so a fresh draw can be run.
            </p>

            <label className="mt-5 flex items-center gap-2.5 text-sm text-[#33231F] cursor-pointer">
              <input
                type="checkbox"
                checked={restoreDefaults}
                onChange={(e) => setRestoreDefaults(e.target.checked)}
                className="w-4 h-4 accent-[#641F2B]"
              />
              <span>Also restore original 15 participants</span>
            </label>

            <div className="mt-5">
              <label
                htmlFor="reset-confirm-input"
                className="block text-xs uppercase tracking-[0.16em] text-[#33231F]/80 mb-2 font-medium"
              >
                Type RESET 2026 to confirm
              </label>
              <input
                id="reset-confirm-input"
                type="text"
                value={resetTyped}
                onChange={(e) => setResetTyped(e.target.value)}
                placeholder="RESET 2026"
                className="w-full min-h-[44px] px-3.5 py-2 bg-[#E9DDCB] border border-[#33231F]/25 font-mono text-sm text-[#33231F]"
              />
            </div>

            <div className="mt-7 flex gap-3 justify-end">
              <button
                type="button"
                disabled={resetting}
                onClick={() => {
                  setResetConfirmOpen(false);
                  setResetTyped('');
                }}
                className="min-h-[44px] px-5 border border-[#33231F]/25 text-xs uppercase tracking-[0.16em] font-semibold text-[#33231F] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetting || resetTyped.trim() !== 'RESET 2026'}
                className="min-h-[44px] px-6 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.16em] font-semibold hover:bg-[#4E1620] disabled:opacity-45 cursor-pointer"
              >
                {resetting ? 'Resetting...' : 'Reset Event'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
