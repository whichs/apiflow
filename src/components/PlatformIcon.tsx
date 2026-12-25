import { useState } from 'react';
import { cn } from '../lib/format';

const initials = (name: string) =>
  name
    .replace(/[（(].*?[)）]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('') || 'AI';

export function PlatformIcon({
  src,
  alt,
  size = 36,
  className,
  tile = false,
}: {
  src?: string;
  alt: string;
  size?: number;
  className?: string;
  tile?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const label = initials(alt);

  return (
    <span
      className={cn('platform-icon', tile && 'platform-icon--tile', className)}
      style={{ width: tile ? undefined : size, height: tile ? undefined : size }}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
         
          onError={() => setFailed(true)}
          style={{ width: size, height: size }}
        />
      ) : (
        <span className="platform-icon-fallback" style={{ width: size, height: size }}>
          {label}
        </span>
      )}
    </span>
  );
}
