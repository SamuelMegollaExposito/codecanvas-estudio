import { cn } from '@/lib/cn';
import { gradientFor, initials } from '@/lib/format';
import type { PublicUser } from '@/lib/types';

const sizes = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-xs',
  xl: 'h-24 w-24 text-3xl',
};

/**
 * User avatar: the uploaded image when present, otherwise initials on a deterministic gradient
 * (no third-party avatar service, so the app works fully offline).
 */
export function Avatar({
  user,
  size = 'sm',
  className,
}: {
  user: Pick<PublicUser, 'username' | 'displayName' | 'avatarUrl'>;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const base = cn(
    'inline-grid shrink-0 place-items-center rounded-full font-semibold text-black/80 ring-1 ring-black/10',
    sizes[size],
    className,
  );
  if (user.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt={user.displayName}
        className={cn(base, 'object-cover')}
        loading="lazy"
      />
    );
  }
  return (
    <span className={base} style={{ background: gradientFor(user.username) }} aria-hidden>
      {initials(user.displayName)}
    </span>
  );
}
