import { useState } from 'react';
import { Menu, X } from 'lucide-react';

export type AppRoute = 'landing' | 'enter' | 'experience' | 'organiser';

interface HeaderProps {
  route: AppRoute;
  isParticipantSignedIn: boolean;
  onNavigate: (route: AppRoute, hash?: string) => void;
  onParticipantSignOut: () => void;
}

export function Header({
  route,
  isParticipantSignedIn,
  onNavigate,
  onParticipantSignOut,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (target: AppRoute, hash?: string) => {
    setMobileOpen(false);
    onNavigate(target, hash);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#E9DDCB]/92 backdrop-blur-md border-b border-[#33231F]/12">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleLink('landing')}
          className="font-serif text-2xl sm:text-[28px] font-semibold tracking-tight text-[#33231F] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#641F2B] transition-colors"
        >
          santa.
        </button>

        {/* Zone 2: Concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#33231F]/80">
          <button
            type="button"
            onClick={() => handleLink('landing', 'exchange')}
            className="hover:text-[#641F2B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            The Exchange
          </button>
          <button
            type="button"
            onClick={() => handleLink('landing', 'gathering')}
            className="hover:text-[#641F2B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            19 December
          </button>
          <button
            type="button"
            onClick={() => handleLink(isParticipantSignedIn ? 'experience' : 'enter')}
            className={`hover:text-[#641F2B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              route === 'enter' || route === 'experience' ? 'text-[#641F2B] underline' : ''
            }`}
          >
            My Reveal
          </button>
          <button
            type="button"
            onClick={() => handleLink('organiser')}
            className={`hover:text-[#641F2B] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              route === 'organiser' ? 'text-[#641F2B] underline' : ''
            }`}
          >
            Organiser
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {isParticipantSignedIn ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onParticipantSignOut();
              }}
              className="hidden md:inline-flex items-center justify-center min-h-[40px] px-5 py-2 border border-[#33231F]/25 text-xs uppercase tracking-[0.16em] font-semibold text-[#33231F] hover:border-[#641F2B] hover:text-[#641F2B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleLink('enter')}
              className="hidden md:inline-flex items-center justify-center min-h-[40px] px-5 py-2 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.16em] font-semibold hover:bg-[#4E1620] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Enter Experience
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-[#33231F] cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#33231F]/12 bg-[#E9DDCB] px-5 py-4 space-y-1">
          <button
            type="button"
            onClick={() => handleLink('landing', 'exchange')}
            className="w-full min-h-[44px] text-left text-sm font-medium text-[#33231F] hover:text-[#641F2B] flex items-center cursor-pointer"
          >
            The Exchange
          </button>
          <button
            type="button"
            onClick={() => handleLink('landing', 'gathering')}
            className="w-full min-h-[44px] text-left text-sm font-medium text-[#33231F] hover:text-[#641F2B] flex items-center cursor-pointer"
          >
            19 December
          </button>
          <button
            type="button"
            onClick={() => handleLink(isParticipantSignedIn ? 'experience' : 'enter')}
            className="w-full min-h-[44px] text-left text-sm font-medium text-[#33231F] hover:text-[#641F2B] flex items-center cursor-pointer"
          >
            My Reveal
          </button>
          <button
            type="button"
            onClick={() => handleLink('organiser')}
            className="w-full min-h-[44px] text-left text-sm font-medium text-[#33231F] hover:text-[#641F2B] flex items-center cursor-pointer"
          >
            Organiser
          </button>
          <div className="pt-2">
            {isParticipantSignedIn ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onParticipantSignOut();
                }}
                className="w-full min-h-[44px] border border-[#33231F]/25 text-xs uppercase tracking-[0.16em] font-semibold text-[#33231F] cursor-pointer"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleLink('enter')}
                className="w-full min-h-[44px] bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.16em] font-semibold cursor-pointer"
              >
                Enter the Experience
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
