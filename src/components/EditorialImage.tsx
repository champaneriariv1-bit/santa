import { useState } from 'react';
import { Gift } from 'lucide-react';

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function EditorialImage({ src, alt, className = '' }: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-gradient-to-br from-[#641F2B] via-[#4E1620] to-[#33231F] text-[#E9DDCB] flex flex-col items-center justify-center p-8 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Gift className="w-8 h-8 text-[#A77B58] mb-3" strokeWidth={1.25} />
        <p className="font-serif italic text-lg text-[#E9DDCB]/90 max-w-xs">{alt}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
