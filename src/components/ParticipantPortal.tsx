import { useEffect, useState, type FormEvent } from 'react';
import { Check, Lock, Sparkles, UserCheck } from 'lucide-react';
import { api, ApiError } from '../lib/api.ts';
import type { ParticipantSelfView, PublicParticipantOption } from '../types.ts';
import { GiftRevealAnimation } from './GiftRevealAnimation.tsx';

interface ParticipantPortalProps {
  mode: 'enter' | 'experience';
  participants: PublicParticipantOption[];
  token: string | null;
  participant: ParticipantSelfView | null;
  onAuthenticated: (token: string, self: ParticipantSelfView) => void;
  onProfileUpdated: (self: ParticipantSelfView) => void;
  onReturnHome: () => void;
}

export function ParticipantPortal({
  mode,
  participants,
  token,
  participant,
  onAuthenticated,
  onProfileUpdated,
  onReturnHome,
}: ParticipantPortalProps) {
  const [selectedId, setSelectedId] = useState<string>(participants[0]?.id ?? '');
  const [accessCode, setAccessCode] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<'reveal' | 'wishlist'>('reveal');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState<string | null>(null);
  const [animateReveal, setAnimateReveal] = useState(false);

  // Wishlist form state
  const [displayName, setDisplayName] = useState(participant?.displayName ?? '');
  const [giftPreferences, setGiftPreferences] = useState(participant?.giftPreferences ?? '');
  const [likes, setLikes] = useState(participant?.likes ?? '');
  const [dislikes, setDislikes] = useState(participant?.dislikes ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedId && participants.length > 0) {
      setSelectedId(participants[0].id);
    }
  }, [participants, selectedId]);

  useEffect(() => {
    if (participant) {
      setDisplayName(participant.displayName);
      setGiftPreferences(participant.giftPreferences);
      setLikes(participant.likes);
      setDislikes(participant.dislikes);
    }
  }, [participant]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!selectedId) {
      setLoginError('Please select your name from the guest list.');
      return;
    }
    if (!accessCode.trim()) {
      setLoginError('Please enter your individual access code.');
      return;
    }
    setLoggingIn(true);
    try {
      const res = await api.participantLogin(selectedId, accessCode);
      setAccessCode('');
      setAnimateReveal(false);
      onAuthenticated(res.token, res.participant);
    } catch (err) {
      setLoginError(
        err instanceof ApiError
          ? err.message
          : 'Unable to verify your invitation code. Please try again.'
      );
    } finally {
      setLoggingIn(false);
    }
  };

  const handleConfirmReveal = async () => {
    if (!token) return;
    setRevealError(null);
    setRevealing(true);
    try {
      const res = await api.revealParticipantAssignment(token);
      setConfirmOpen(false);
      setAnimateReveal(true);
      onProfileUpdated(res.participant);
    } catch (err) {
      setRevealError(
        err instanceof ApiError
          ? err.message
          : 'Unable to reveal your assignment right now.'
      );
    } finally {
      setRevealing(false);
    }
  };

  const handleSaveWishlist = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setProfileError(null);
    setProfileMessage(null);
    setSavingProfile(true);
    try {
      const res = await api.updateParticipantProfile(token, {
        displayName,
        giftPreferences,
        likes,
        dislikes,
      });
      onProfileUpdated(res.participant);
      setProfileMessage('Your wishlist and registration details have been saved.');
    } catch (err) {
      setProfileError(
        err instanceof ApiError ? err.message : 'Unable to save your wishlist.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  // Sign-in gate when not authenticated
  if (mode === 'enter' || !token || !participant) {
    return (
      <section className="max-w-xl mx-auto px-5 sm:px-8 py-12 sm:py-20 paper-grain">
        <div className="bg-[#F3ECE0] border border-[#33231F]/15 p-7 sm:p-11 shadow-sm">
          <p className="text-xs uppercase tracking-[0.22em] text-[#A77B58]">
            Private Invitation · 19 December 2026
          </p>
          <h1 className="mt-3 font-serif text-3xl sm:text-4xl font-medium text-[#33231F]">
            Enter the Experience
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#33231F]/75">
            Choose your name from the guest list and enter the private access code shared with you by the organiser.
          </p>

          <form onSubmit={handleLogin} className="mt-8 space-y-5">
            <div>
              <label
                htmlFor="participant-select"
                className="block text-xs uppercase tracking-[0.16em] text-[#33231F]/80 mb-2 font-medium"
              >
                Your Name
              </label>
              <select
                id="participant-select"
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setLoginError(null);
                }}
                className="w-full min-h-[48px] px-4 py-3 bg-[#E9DDCB] border border-[#33231F]/25 text-sm text-[#33231F] focus:outline-none focus:border-[#641F2B]"
              >
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="access-code-input"
                className="block text-xs uppercase tracking-[0.16em] text-[#33231F]/80 mb-2 font-medium"
              >
                Personal Access Code
              </label>
              <input
                id="access-code-input"
                type="password"
                autoComplete="off"
                value={accessCode}
                onChange={(e) => {
                  setAccessCode(e.target.value);
                  setLoginError(null);
                }}
                placeholder="e.g. K7M9-P4WR"
                className="w-full min-h-[48px] px-4 py-3 bg-[#E9DDCB] border border-[#33231F]/25 font-mono text-sm tracking-wider text-[#33231F] placeholder:text-[#33231F]/40 focus:outline-none focus:border-[#641F2B]"
              />
            </div>

            {loginError && (
              <div
                role="alert"
                className="border border-[#641F2B]/35 bg-[#641F2B]/8 px-4 py-3 text-sm text-[#641F2B]"
              >
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full min-h-[48px] px-6 py-3 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#4E1620] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loggingIn ? 'Verifying Invitation...' : 'Access My Personal Page'}
            </button>
          </form>

          <div className="mt-7 pt-5 border-t border-[#33231F]/12 flex items-center justify-between text-xs text-[#33231F]/65">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#A77B58]" />
              <span>Private server-verified access</span>
            </span>
            <button
              type="button"
              onClick={onReturnHome}
              className="hover:text-[#641F2B] underline underline-offset-4 cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-4xl mx-auto px-5 sm:px-8 py-10 sm:py-16 paper-grain">
      {/* Personal Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#33231F]/15">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#A77B58]">
            Welcome, {participant.name}
          </p>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#33231F]">
            Your Secret Santa Sanctuary
          </h1>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#33231F]/75">
          <UserCheck className="w-4 h-4 text-[#641F2B]" />
          <span>
            {participant.isRegistered ? 'Wishlist Registered' : 'Wishlist Optional / Pending'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{participant.hasRevealed ? 'Match Revealed' : 'Match Sealed'}</span>
        </div>
      </div>

      {/* Segmented View Tabs */}
      <div className="mt-6 flex items-center gap-2 border-b border-[#33231F]/12 pb-4">
        <button
          type="button"
          onClick={() => setActiveTab('reveal')}
          className={`min-h-[42px] px-5 py-2 text-xs uppercase tracking-[0.16em] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'reveal'
              ? 'bg-[#641F2B] text-[#E9DDCB]'
              : 'bg-[#F3ECE0] text-[#33231F] border border-[#33231F]/15 hover:border-[#641F2B]/50'
          }`}
        >
          My Secret Reveal
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('wishlist')}
          className={`min-h-[42px] px-5 py-2 text-xs uppercase tracking-[0.16em] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'wishlist'
              ? 'bg-[#641F2B] text-[#E9DDCB]'
              : 'bg-[#F3ECE0] text-[#33231F] border border-[#33231F]/15 hover:border-[#641F2B]/50'
          }`}
        >
          My Gift Wishlist
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-8">
        {activeTab === 'reveal' ? (
          <div>
            {!participant.drawCompleted ? (
              <div className="bg-[#F3ECE0] border border-[#33231F]/15 p-8 sm:p-12 text-center">
                <p className="text-xs uppercase tracking-[0.22em] text-[#A77B58]">
                  Awaiting The Draw
                </p>
                <h2 className="mt-4 font-serif text-3xl sm:text-4xl font-medium text-[#33231F]">
                  The names haven’t been drawn yet.
                </h2>
                <p className="mt-4 text-sm sm:text-base text-[#33231F]/75 max-w-md mx-auto leading-relaxed">
                  Once the organiser launches the Secret Santa 2026 draw, your sealed match will appear right here. In the meantime, complete your wishlist so your Secret Santa knows what delights you.
                </p>
                <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('wishlist')}
                    className="min-h-[46px] px-7 py-3 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#4E1620] transition-colors cursor-pointer"
                  >
                    Complete My Wishlist
                  </button>
                  <button
                    type="button"
                    onClick={onReturnHome}
                    className="min-h-[46px] px-7 py-3 border border-[#33231F]/25 text-xs uppercase tracking-[0.18em] font-semibold text-[#33231F] hover:border-[#641F2B] transition-colors cursor-pointer"
                  >
                    Return Home
                  </button>
                </div>
              </div>
            ) : participant.hasRevealed && participant.assignment ? (
              <GiftRevealAnimation
                recipient={participant.assignment}
                animateOnMount={animateReveal}
                onReturnHome={onReturnHome}
              />
            ) : confirmOpen ? (
              <div className="max-w-lg mx-auto bg-[#F3ECE0] border border-[#641F2B]/35 p-8 sm:p-11 text-center shadow-md">
                <p className="text-xs uppercase tracking-[0.22em] text-[#641F2B] font-semibold">
                  Final Confirmation
                </p>
                <h2 className="mt-4 font-serif text-2xl sm:text-3xl font-medium text-[#33231F]">
                  Once revealed, your assignment cannot be changed.
                </h2>
                <p className="mt-4 text-sm text-[#33231F]/75 leading-relaxed">
                  Make sure nobody is glancing over your shoulder before you unseal your Christmas match.
                </p>

                {revealError && (
                  <div className="mt-5 border border-[#641F2B]/35 bg-[#641F2B]/8 px-4 py-3 text-sm text-[#641F2B]">
                    {revealError}
                  </div>
                )}

                <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    type="button"
                    disabled={revealing}
                    onClick={handleConfirmReveal}
                    className="min-h-[48px] px-7 py-3 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#4E1620] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {revealing ? 'Unsealing...' : 'Yes, Reveal My Match'}
                  </button>
                  <button
                    type="button"
                    disabled={revealing}
                    onClick={() => setConfirmOpen(false)}
                    className="min-h-[48px] px-7 py-3 border border-[#33231F]/25 text-xs uppercase tracking-[0.18em] font-semibold text-[#33231F] hover:border-[#641F2B] transition-colors cursor-pointer"
                  >
                    Go Back
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-[#641F2B] text-[#E9DDCB] p-8 sm:p-14 text-center border border-[#A77B58]/40 shadow-xl">
                <div className="max-w-lg mx-auto">
                  <Sparkles className="w-6 h-6 text-[#A77B58] mx-auto mb-4" strokeWidth={1.5} />
                  <p className="text-xs uppercase tracking-[0.24em] text-[#E9DDCB]/70">
                    Sealed For {participant.name}
                  </p>
                  <h2 className="mt-4 font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#E9DDCB]">
                    YOUR SECRET IS WAITING.
                  </h2>
                  <p className="mt-4 text-sm sm:text-base text-[#E9DDCB]/80 leading-relaxed">
                    Your Secret Santa 2026 recipient has been privately assigned and locked. Tap below when you are ready to break the wax seal.
                  </p>

                  <div className="mt-9">
                    <button
                      type="button"
                      onClick={() => setConfirmOpen(true)}
                      className="min-h-[50px] px-9 py-3.5 bg-[#E9DDCB] text-[#33231F] text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#F3ECE0] transition-colors cursor-pointer"
                    >
                      REVEAL MY SANTA
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-[#F3ECE0] border border-[#33231F]/15 p-7 sm:p-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-6 border-b border-[#33231F]/12">
              <div>
                <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#33231F]">
                  Gift Preferences & Profile
                </h2>
                <p className="mt-1 text-sm text-[#33231F]/70">
                  Shared privately only with the person who draws your name.
                </p>
              </div>
              {participant.isRegistered && (
                <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#641F2B] font-semibold">
                  <Check className="w-4 h-4" />
                  <span>Registered</span>
                </span>
              )}
            </div>

            <form onSubmit={handleSaveWishlist} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="display-name-input"
                  className="block text-xs uppercase tracking-[0.16em] text-[#33231F]/80 mb-2 font-medium"
                >
                  Optional Display Name / Nickname
                </label>
                <input
                  id="display-name-input"
                  type="text"
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="How your Secret Santa knows you"
                  className="w-full min-h-[46px] px-4 py-2.5 bg-[#E9DDCB] border border-[#33231F]/25 text-sm text-[#33231F] focus:outline-none focus:border-[#641F2B]"
                />
              </div>

              <div>
                <label
                  htmlFor="preferences-input"
                  className="block text-xs uppercase tracking-[0.16em] text-[#33231F]/80 mb-2 font-medium"
                >
                  Gift Preferences & Wishlist Ideas
                </label>
                <textarea
                  id="preferences-input"
                  rows={3}
                  maxLength={500}
                  value={giftPreferences}
                  onChange={(e) => setGiftPreferences(e.target.value)}
                  placeholder="Books, scents, desk accessories, coffee beans, clothing size..."
                  className="w-full px-4 py-3 bg-[#E9DDCB] border border-[#33231F]/25 text-sm text-[#33231F] focus:outline-none focus:border-[#641F2B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="likes-input"
                    className="block text-xs uppercase tracking-[0.16em] text-[#33231F]/80 mb-2 font-medium"
                  >
                    Things You Love (Likes)
                  </label>
                  <textarea
                    id="likes-input"
                    rows={3}
                    maxLength={400}
                    value={likes}
                    onChange={(e) => setLikes(e.target.value)}
                    placeholder="Dark chocolate, handwritten notes, warm neutrals..."
                    className="w-full px-4 py-3 bg-[#E9DDCB] border border-[#33231F]/25 text-sm text-[#33231F] focus:outline-none focus:border-[#641F2B]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="dislikes-input"
                    className="block text-xs uppercase tracking-[0.16em] text-[#33231F]/80 mb-2 font-medium"
                  >
                    Please Avoid (Dislikes / Allergies)
                  </label>
                  <textarea
                    id="dislikes-input"
                    rows={3}
                    maxLength={400}
                    value={dislikes}
                    onChange={(e) => setDislikes(e.target.value)}
                    placeholder="Nuts, strong floral perfumes, mugs..."
                    className="w-full px-4 py-3 bg-[#E9DDCB] border border-[#33231F]/25 text-sm text-[#33231F] focus:outline-none focus:border-[#641F2B]"
                  />
                </div>
              </div>

              {profileError && (
                <div className="border border-[#641F2B]/35 bg-[#641F2B]/8 px-4 py-3 text-sm text-[#641F2B]">
                  {profileError}
                </div>
              )}

              {profileMessage && (
                <div className="border border-[#33231F]/25 bg-[#E9DDCB] px-4 py-3 text-sm text-[#33231F]">
                  {profileMessage}
                </div>
              )}

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="min-h-[48px] px-7 py-3 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#4E1620] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {savingProfile ? 'Saving Wishlist...' : 'Save Wishlist & Register'}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('reveal')}
                  className="text-xs uppercase tracking-[0.16em] text-[#33231F]/75 hover:text-[#641F2B] underline underline-offset-4 cursor-pointer"
                >
                  Back to My Reveal
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
