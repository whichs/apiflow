import { cn } from '../lib/format';

export function LogoMark({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <img
      src="/assets/apiflow-mark-v2.png"
      width={size}
      height={size}
      className={cn('logo-mark', className)}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}

export function Brand({
  light = false,
  compact = false,
  className,
}: {
  light?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('brand', light && 'brand--light', compact && 'brand--compact', className)}>
      <LogoMark size={compact ? 30 : 38} />
      <span className="brand-copy">
        <span className="brand-name">
          <em>API</em>FLOW
        </span>
      </span>
    </span>
  );
}
