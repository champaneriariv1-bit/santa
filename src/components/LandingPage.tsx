import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { Countdown } from './Countdown.tsx';
import { EditorialImage } from './EditorialImage.tsx';
import type { AppRoute } from './Header.tsx';

interface LandingPageProps {
  participantCount: number;
  eventDate: string;
  isParticipantSignedIn: boolean;
  onNavigate: (route: AppRoute) => void;
}

export function LandingPage({
  participantCount,
  eventDate,
  isParticipantSignedIn,
  onNavigate,
}: LandingPageProps) {
  const prefersReducedMotion = useReducedMotion();

  const fadeUp = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 16 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] as const },
      };

  return (
    <div className="paper-grain">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-10 pb-16 sm:pt-14 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <motion.div
            {...fadeUp}
            className="lg:col-span-6 flex flex-col justify-between py-2"
          >
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[#A77B58] font-medium">
                Private Edition · 19 December 2026
              </p>

              <h1 className="mt-5 font-serif text-[clamp(2.5rem,4.6vw,4.35rem)] leading-[1.03] font-medium tracking-tight text-[#33231F]">
                A little mystery. A lot of Christmas magic.
              </h1>

              <p className="mt-6 text-base sm:text-lg leading-relaxed text-[#33231F]/80 max-w-lg">
                {participantCount} people. {participantCount} surprises. One Christmas.
              </p>
            </div>

            <div className="mt-10 space-y-8">
              <Countdown targetDateIso={eventDate} />

              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate(isParticipantSignedIn ? 'experience' : 'enter')}
                  className="inline-flex items-center justify-center gap-3 min-h-[48px] px-8 py-3.5 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#4E1620] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>ENTER THE EXPERIENCE</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
                </button>

                <span className="text-xs text-[#33231F]/65">
                  Personal invitation code required
                </span>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="h-full border border-[#33231F]/15 p-2.5 sm:p-3.5 bg-[#F3ECE0]">
              <div className="relative h-full min-h-[320px] sm:min-h-[420px] lg:min-h-[500px] overflow-hidden bg-[#33231F]">
                <EditorialImage
                  src="/src/assets/images/hero_editorial_gifts_1796534521202.jpg"
                  alt="Handmade cream gift boxes bound in deep burgundy velvet ribbon and antique wax seals beside lit taper candles"
                  className="w-full h-full object-cover lg:h-full"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#33231F]/55 via-transparent to-transparent pointer-events-none" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-[#E9DDCB] text-xs tracking-[0.16em] uppercase">
                  <span>santa.</span>
                  <span className="tabular-nums">19 · 12 · 2026</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Section 2: The Exchange Ritual (Deep Burgundy Band) */}
      <section
        id="exchange"
        className="bg-[#641F2B] text-[#E9DDCB] py-16 sm:py-24 border-y border-[#33231F]/15"
      >
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-5">
              <div className="border border-[#E9DDCB]/20 p-2.5 bg-[#4E1620]">
                <EditorialImage
                  src="/src/assets/images/ribbon_wax_seal_1796534523459.jpg"
                  alt="Linen parcel tied with burgundy satin ribbon and stamped crimson wax seal"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
              <p className="mt-3 text-xs italic font-serif text-[#E9DDCB]/70">
                Fig. 01 — Sealed privately until 19 December 2026.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-8">
              <div>
                <p className="text-xs uppercase tracking-[0.22em] text-[#A77B58]">
                  How It Unfolds
                </p>
                <h2 className="mt-3 font-serif text-3xl sm:text-4xl lg:text-5xl font-medium leading-tight text-[#E9DDCB]">
                  One sealed envelope per person. Zero guesswork.
                </h2>
              </div>

              <div className="divide-y divide-[#E9DDCB]/15 border-y border-[#E9DDCB]/15">
                <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline">
                  <span className="sm:col-span-3 font-serif text-lg italic text-[#A77B58]">
                    01. Enter
                  </span>
                  <p className="sm:col-span-9 text-sm sm:text-base leading-relaxed text-[#E9DDCB]/85">
                    Select your name from the guest list of {participantCount} and unlock your personal sanctuary using your private invitation code.
                  </p>
                </div>

                <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline">
                  <span className="sm:col-span-3 font-serif text-lg italic text-[#A77B58]">
                    02. Curate
                  </span>
                  <p className="sm:col-span-9 text-sm sm:text-base leading-relaxed text-[#E9DDCB]/85">
                    Share your gift preferences, favourite textures, and things to avoid. Only the friend drawing your name will ever see your wishlist.
                  </p>
                </div>

                <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline">
                  <span className="sm:col-span-3 font-serif text-lg italic text-[#A77B58]">
                    03. Unseal
                  </span>
                  <p className="sm:col-span-9 text-sm sm:text-base leading-relaxed text-[#E9DDCB]/85">
                    Once the draw opens, reveal your match once and keep it secret until the evening of 19 December 2026.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: The Evening Gathering */}
      <section
        id="gathering"
        className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-24"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] text-[#A77B58] font-medium">
                The Evening · 19 December 2026
              </p>
              <h2 className="mt-3 font-serif text-3xl sm:text-4xl lg:text-5xl font-medium leading-tight text-[#33231F]">
                Thoughtfully chosen, privately matched.
              </h2>
              <p className="mt-5 text-base leading-relaxed text-[#33231F]/80 max-w-xl">
                Every assignment is drawn and sealed on the server so not even the organiser can peek at who has whom. Your identity, wishlist, and secret pick stay strictly yours.
              </p>
            </div>

            <div className="mt-8 border border-[#33231F]/15 p-2.5 bg-[#F3ECE0]">
              <EditorialImage
                src="/src/assets/images/candlelit_table_exchange_1796534522889.jpg"
                alt="Candlelit wooden Christmas dining table set with burgundy and caramel wrapped parcels"
                className="w-full aspect-[4/3] object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-8">
            <div className="border border-[#33231F]/15 p-2.5 bg-[#F3ECE0] flex-1">
              <EditorialImage
                src="/src/assets/images/editorial_ornament_detail_1796534522600.jpg"
                alt="Hand-blown caramel and burgundy glass ornament suspended on burgundy velvet ribbon"
                className="w-full h-full min-h-[280px] object-cover"
              />
            </div>

            <div className="border-t border-[#33231F]/15 pt-6 flex flex-col items-start gap-4">
              <p className="font-serif text-2xl italic text-[#33231F]">
                Ready to discover yours?
              </p>
              <button
                type="button"
                onClick={() => onNavigate(isParticipantSignedIn ? 'experience' : 'enter')}
                className="inline-flex items-center justify-center gap-3 min-h-[48px] px-7 py-3 bg-[#641F2B] text-[#E9DDCB] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#4E1620] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>ENTER THE EXPERIENCE</span>
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[#33231F]/15 py-10">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-baseline gap-4">
            <span className="font-serif text-2xl font-semibold text-[#33231F]">
              santa.
            </span>
            <span className="text-xs text-[#33231F]/65">
              19 December 2026 · {participantCount} Participants
            </span>
          </div>

          <div className="flex items-center gap-6 text-xs uppercase tracking-[0.16em] text-[#33231F]/75">
            <button
              type="button"
              onClick={() => onNavigate('enter')}
              className="hover:text-[#641F2B] transition-colors cursor-pointer whitespace-nowrap"
            >
              Participant Access
            </button>
            <button
              type="button"
              onClick={() => onNavigate('organiser')}
              className="hover:text-[#641F2B] transition-colors cursor-pointer whitespace-nowrap"
            >
              Organiser Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
