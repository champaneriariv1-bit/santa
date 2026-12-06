import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Header, type AppRoute } from './components/Header.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { ParticipantPortal } from './components/ParticipantPortal.tsx';
import { api } from './lib/api.ts';
import { testConnection } from './lib/firebase.ts';
import type { ParticipantSelfView, PublicMetaResponse } from './types.ts';

function resolveRouteFromPath(pathname: string): AppRoute | 'not-found' {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return 'landing';
  if (clean === '/enter') return 'enter';
  if (clean === '/experience') return 'experience';
  if (clean === '/organiser' || clean === '/admin') return 'organiser';
  return 'not-found';
}

function pathForRoute(route: AppRoute): string {
  switch (route) {
    case 'landing':
      return '/';
    case 'enter':
      return '/enter';
    case 'experience':
      return '/experience';
    case 'organiser':
      return '/organiser';
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute | 'not-found'>(() =>
    resolveRouteFromPath(window.location.pathname)
  );
  const [meta, setMeta] = useState<PublicMetaResponse>({
    eventDate: '2026-12-19',
    drawCompleted: false,
    participantCount: 15,
    participants: [],
  });
  const [metaLoading, setMetaLoading] = useState(true);

  // Tokens held strictly in React memory (never localStorage or sessionStorage)
  const [participantToken, setParticipantToken] = useState<string | null>(null);
  const [participantSelf, setParticipantSelf] = useState<ParticipantSelfView | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  const loadMeta = useCallback(async () => {
    try {
      const data = await api.getPublicMeta();
      setMeta(data);
    } catch (error) {
      console.error('Failed to fetch event metadata:', error);
    } finally {
      setMetaLoading(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((target: AppRoute, hash?: string) => {
    const nextPath = pathForRoute(target);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    setRoute(target);

    if (hash) {
      window.setTimeout(() => {
        const el = document.getElementById(hash);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleParticipantAuthenticated = (
    token: string,
    self: ParticipantSelfView
  ) => {
    setParticipantToken(token);
    setParticipantSelf(self);
    navigate('experience');
  };

  const handleParticipantSignOut = () => {
    setParticipantToken(null);
    setParticipantSelf(null);
    navigate('landing');
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#E9DDCB] text-[#33231F]">
        <Header
          route={route === 'not-found' ? 'landing' : route}
          isParticipantSignedIn={Boolean(participantToken && participantSelf)}
          onNavigate={navigate}
          onParticipantSignOut={handleParticipantSignOut}
        />

        <main className="flex-1">
          {metaLoading && route !== 'landing' ? (
            <div className="max-w-lg mx-auto px-6 py-24 text-center">
              <p className="font-serif text-2xl italic text-[#33231F]/70">
                Unwrapping the evening...
              </p>
            </div>
          ) : route === 'landing' ? (
            <LandingPage
              participantCount={meta.participantCount || 15}
              eventDate={meta.eventDate}
              isParticipantSignedIn={Boolean(participantToken && participantSelf)}
              onNavigate={(target) => navigate(target)}
            />
          ) : route === 'enter' || route === 'experience' ? (
            <ParticipantPortal
              mode={route}
              participants={meta.participants}
              token={participantToken}
              participant={participantSelf}
              onAuthenticated={handleParticipantAuthenticated}
              onProfileUpdated={(updated) => setParticipantSelf(updated)}
              onReturnHome={() => navigate('landing')}
            />
          ) : route === 'organiser' ? (
            <AdminDashboard
              adminToken={adminToken}
              onAdminTokenChange={setAdminToken}
              onPublicMetaChanged={loadMeta}
            />
          ) : (
            <section className="max-w-lg mx-auto px-6 py-24 text-center">
              <p className="text-xs uppercase tracking-[0.22em] text-[#A77B58]">
                404 · Page Not Found
              </p>
              <h1 className="mt-3 font-serif text-4xl font-medium text-[#33231F]">
                This invitation could not be found.
              </h1>
              <p className="mt-3 text-sm text-[#33231F]/75">
                Return to the main page to enter the Secret Santa 2026 experience.
              </p>
              <button
                type="button"
                onClick={() => navigate('landing')}
                className="mt-7 min-h-[46px] px-7 py-2.5 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#4E1620] cursor-pointer"
              >
                Return Home
              </button>
            </section>
          )}
        </main>
      </div>
    </ErrorBoundary>
  );
}
