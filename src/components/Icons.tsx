import { memo, useSyncExternalStore } from 'react';
import { getStrollerPortraitUrl, isStrollerAssetsReady, subscribeStrollerAssets } from '../engine';
import type { PetBreed, PetKind } from '../engine';

interface IconProps {
  className?: string;
}

export function SpeakerIcon({ muted, className }: IconProps & { muted: boolean }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none" />
      {muted ? (
        <>
          <line x1="22" y1="9" x2="16" y2="15" />
          <line x1="16" y1="9" x2="22" y2="15" />
        </>
      ) : (
        <>
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </>
      )}
    </svg>
  );
}

export function PlayIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <polygon points="6 4 20 12 6 20 6 4" />
    </svg>
  );
}

export function PauseIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <rect x="5" y="4" width="5" height="16" rx="1.2" />
      <rect x="14" y="4" width="5" height="16" rx="1.2" />
    </svg>
  );
}

export function ResetIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function ShuffleIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="16 3 21 3 21 8" />
      <line x1="4" y1="20" x2="21" y2="3" />
      <polyline points="21 16 21 21 16 21" />
      <line x1="15" y1="15" x2="21" y2="21" />
      <line x1="4" y1="4" x2="9" y2="9" />
    </svg>
  );
}

export function TrashIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="3 6 5 6 21 6" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </svg>
  );
}

export function CopyIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

export function CheckIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function CloseIcon({ className }: IconProps) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export const PetIcon = memo(function PetIcon({
  pet,
  breed,
  color,
  size = 20,
  className,
}: IconProps & { pet: PetKind; breed?: PetBreed; color?: string; size?: number }) {
  const ready = useSyncExternalStore(subscribeStrollerAssets, isStrollerAssetsReady, () => false);
  const portraitUrl = ready && breed && color ? getStrollerPortraitUrl(breed, color) : null;

  if (portraitUrl) {
    return (
      <img
        src={portraitUrl}
        width={size}
        height={size}
        alt=""
        aria-hidden="true"
        className={className ? `stroller-portrait ${className}` : 'stroller-portrait'}
      />
    );
  }

  if (pet === 'dog') {
    return (
      <svg
        className={className}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <ellipse cx="5.2" cy="11.5" rx="3.4" ry="5.5" fill="#985a41" />
        <ellipse cx="18.8" cy="11.5" rx="3.4" ry="5.5" fill="#985a41" />
        <circle cx="12" cy="12" r="7.2" fill="#f5c684" />
        <ellipse cx="12" cy="14.6" rx="4" ry="3.1" fill="#ffe9b9" />
        <circle cx="9.2" cy="11.2" r="1.05" fill="#252723" />
        <circle cx="14.8" cy="11.2" r="1.05" fill="#252723" />
        <ellipse cx="12" cy="13.5" rx="1.4" ry="1.1" fill="#593b40" />
      </svg>
    );
  }
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <polygon points="4.5,12 4.5,3.5 10.5,8 13.5,8 19.5,3.5 19.5,12" fill="#a9b9d3" />
      <polygon points="6,9.5 6,5.5 9.2,8.3 14.8,8.3 18,5.5 18,9.5" fill="#ed9b9f" />
      <circle cx="12" cy="13" r="7.2" fill="#d7dce7" />
      <circle cx="9.2" cy="12.2" r="1.05" fill="#252723" />
      <circle cx="14.8" cy="12.2" r="1.05" fill="#252723" />
      <ellipse cx="12" cy="14.6" rx="1.3" ry="1" fill="#593b40" />
    </svg>
  );
});
