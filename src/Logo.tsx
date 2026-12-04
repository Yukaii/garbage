import { LogoSVG } from './LogoSVG';

export function Logo({ className = "", size = 120 }: { className?: string; size?: number }) {
  return <LogoSVG className={className} size={size} />;
}
