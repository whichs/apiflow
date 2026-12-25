import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { RISK_NOTICE } from '../data/content';
import { cn } from '../lib/format';

export function RiskNotice({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('risk-notice', compact && 'risk-notice--compact', className)} role="note">
      <span className="risk-notice-icon" aria-hidden="true">
        <ShieldAlert size={compact ? 18 : 20} />
      </span>
      <div>
        <strong>风险与合规提示</strong>
        <p>{RISK_NOTICE}</p>
        {!compact && (
          <Link to="/help#faq-risk" className="text-link">
            查看安全与合规说明
          </Link>
        )}
      </div>
    </div>
  );
}
