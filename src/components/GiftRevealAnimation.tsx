import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { RecipientProfile } from '../types.ts';

interface GiftRevealAnimationProps {
  recipient: RecipientProfile;
  animateOnMount: boolean;
  onReturnHome: () => void;
}

export function GiftRevealAnimation({
  recipient,
  animateOnMount,
  onReturnHome,
}: GiftRevealAnimationProps) {
  const prefersReducedMotion = useReducedMotion();
  const [stage, setStage] = useState<'sealed' | 'untying' | 'revealed'>(
    animateOnMount && !prefersReducedMotion ? 'sealed' : 'revealed'
  );

  useEffect(() => {
    if (!animateOnMount || prefersReducedMotion) {
      setStage('revealed');
      return;
    }

    const t1 = window.setTimeout(() => setStage('untying'), 350);
    const t2 = window.setTimeout(() => setStage('revealed'), 1750);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [animateOnMount, prefersReducedMotion]);

  if (stage !== 'revealed') {
    return (
      <div className="flex flex-col items-center justify-center py-12 sm:py-16 px-4">
        <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
          {/* Warm candlelit radial glow */}
          <motion.div
            initial={{ opacity: 0.25, scale: 0.9 }}
            animate={{
              opacity: stage === 'untying' ? 0.85 : 0.35,
              scale: stage === 'untying' ? 1.15 : 0.95,
            }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-4 rounded-full bg-[#A77B58]/30 blur-2xl pointer-events-none"
          />

          {/* Gift Box Base */}
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-52 h-52 sm:w-56 sm:h-56 bg-[#F3ECE0] border border-[#33231F]/15 shadow-xl flex items-center justify-center overflow-hidden"
          >
            {/* Subtle paper texture lines */}
            <div className="absolute inset-2 border border-[#A77B58]/25 pointer-events-none" />

            {/* Vertical Burgundy Velvet Ribbon */}
            <motion.div
              animate={{
                scaleY: stage === 'untying' ? 0 : 1,
                opacity: stage === 'untying' ? 0 : 1,
              }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-8 bg-[#641F2B] shadow-inner origin-center"
            />

            {/* Horizontal Burgundy Velvet Ribbon */}
            <motion.div
              animate={{
                scaleX: stage === 'untying' ? 0 : 1,
                opacity: stage === 'untying' ? 0 : 1,
              }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
              className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-8 bg-[#641F2B] shadow-inner origin-center"
            />

            {/* Wax Seal Crest */}
            <motion.div
              animate={{
                scale: stage === 'untying' ? 1.25 : 1,
                opacity: stage === 'untying' ? 0 : 1,
                y: stage === 'untying' ? -18 : 0,
              }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-16 h-16 rounded-full bg-[#4E1620] border-2 border-[#A77B58]/70 shadow-lg flex items-center justify-center"
            >
              <span className="font-serif italic text-xl text-[#E9DDCB] tracking-tight">
                s.
              </span>
            </motion.div>

            {/* Box Lid parting upward */}
            <motion.div
              animate={{
                y: stage === 'untying' ? -140 : 0,
                opacity: stage === 'untying' ? 0 : 1,
              }}
              transition={{ duration: 0.9, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 bg-[#E9DDCB]/35 pointer-events-none"
            />
          </motion.div>
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-6 font-serif text-xl italic text-[#33231F]/80"
        >
          Untying the ribbon...
        </motion.p>
      </div>
    );
  }

  const hasWishlist =
    Boolean(recipient.displayName) ||
    Boolean(recipient.giftPreferences) ||
    Boolean(recipient.likes) ||
    Boolean(recipient.dislikes);

  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-xl mx-auto"
    >
      <div className="bg-[#641F2B] text-[#E9DDCB] p-8 sm:p-12 border border-[#A77B58]/40 shadow-2xl relative">
        <div className="border border-[#E9DDCB]/20 p-6 sm:p-10 text-center">
          <p className="text-xs uppercase tracking-[0.26em] text-[#E9DDCB]/75">
            YOUR SECRET SANTA PICK IS...
          </p>

          <div className="my-8 py-6 border-y border-[#E9DDCB]/20">
            <h2 className="font-serif text-4xl sm:text-5xl md:text-6xl font-medium tracking-tight text-[#E9DDCB]">
              {recipient.name}
            </h2>
            {recipient.displayName && recipient.displayName !== recipient.name && (
              <p className="mt-2 font-serif text-lg italic text-[#E9DDCB]/80">
                Goes by “{recipient.displayName}”
              </p>
            )}
          </div>

          {hasWishlist ? (
            <div className="text-left space-y-4 bg-[#4E1620]/70 border border-[#E9DDCB]/15 p-5 sm:p-6 mb-8">
              <p className="text-xs uppercase tracking-[0.2em] text-[#A77B58]">
                Their Gift Notes
              </p>
              {recipient.giftPreferences && (
                <div>
                  <div className="text-xs uppercase tracking-[0.14em] text-[#E9DDCB]/60">
                    Gift Preferences
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-[#E9DDCB]">
                    {recipient.giftPreferences}
                  </p>
                </div>
              )}
              {recipient.likes && (
                <div>
                  <div className="text-xs uppercase tracking-[0.14em] text-[#E9DDCB]/60">
                    Likes
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-[#E9DDCB]">
                    {recipient.likes}
                  </p>
                </div>
              )}
              {recipient.dislikes && (
                <div>
                  <div className="text-xs uppercase tracking-[0.14em] text-[#E9DDCB]/60">
                    Dislikes / Please Avoid
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-[#E9DDCB]">
                    {recipient.dislikes}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#E9DDCB]/75 mb-8 leading-relaxed">
              {recipient.name} hasn’t added gift notes yet. Check back closer to 19 December 2026 to see if they update their wishlist.
            </p>
          )}

          <p className="font-serif text-xl sm:text-2xl tracking-[0.14em] text-[#A77B58] uppercase">
            KEEP IT SECRET.
          </p>

          <div className="mt-8 pt-6 border-t border-[#E9DDCB]/15 flex justify-center">
            <button
              type="button"
              onClick={onReturnHome}
              className="min-h-[44px] px-7 py-2.5 bg-[#E9DDCB] text-[#33231F] text-xs uppercase tracking-[0.18em] font-semibold hover:bg-[#F3ECE0] transition-colors cursor-pointer whitespace-nowrap"
            >
              Return Home
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
