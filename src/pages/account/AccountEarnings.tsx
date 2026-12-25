import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Clock3,
  Info,
  Wallet,
} from 'lucide-react';
import {
  WITHDRAWAL_STATUS_LABEL,
  type UsageRecord,
  type Withdrawal,
} from '../../lib/types';
import {
  cn,
  formatMoney,
  formatRate,
  formatShortDate,
  maskWallet,
} from '../../lib/format';
import {
  getEarningsSummary,
  getUsageWithinDays,
  getUserUsage,
  getUserWithdrawals,
} from '../../lib/selectors';
import { useApp } from '../../lib/store';
import { ruleTexts, selectRules } from '../../lib/siteContent';
import { WithdrawModal } from './WithdrawModal';
import { useToast } from '../../components/Toast';

const usageTone = (status: UsageRecord['status']) => (status === 'settled' ? 'success' : 'warning');
const withdrawalTone = (status: Withdrawal['status']) =>
  status === 'completed' ? 'success' : status === 'processing' ? 'warning' : 'danger';

export function AccountEarnings() {
  const { currentUser, state } = useApp();
  const rt = ruleTexts(selectRules(state));
  const toast = useToast();
  const [range, setRange] = useState<'all' | '7' | '30'>('all');
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const usage = currentUser ? getUserUsage(state, currentUser.id) : [];
  const filteredUsage = useMemo(
    () => getUsageWithinDays(usage, range === 'all' ? 0 : Number(range)),
    [usage, range],
  );

  if (!currentUser) return null;
  const summary = getEarningsSummary(state, currentUser.id);
  const withdrawals = getUserWithdrawals(state, currentUser.id);
  const usageTotal = filteredUsage.reduce((sum, item) => sum + item.earning, 0);

  const openWithdraw = () => {
    if (summary.available <= 0) {
      toast.info('当前可提现金额为 0，确认收益结算后可再次申请。');
      return;
    }
    setWithdrawOpen(true);
  };

  return (
    <div className="account-section">
      <div className="account-section-head">
        <div>
          <p className="section-kicker">供给方门户</p>
          <h2>收益结算</h2>
          <p>查看待结算、已结算与使用明细，确认钱包后申请提现并跟踪处理状态。</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openWithdraw}>
          <Wallet size={17} aria-hidden="true" />
          申请提现
        </button>
      </div>

      <div className="stat-grid stat-grid--four">
        <div className="stat-card stat-card--static">
          <span className="stat-icon stat-icon--amber" aria-hidden="true">
            <Clock3 size={20} />
          </span>
          <div>
            <span className="stat-label">待结算</span>
            <strong>
              {formatMoney(summary.pending)} <small>USDT</small>
            </strong>
            <span className="stat-sub">有效用量确认后进入结算</span>
          </div>
        </div>
        <div className="stat-card stat-card--static">
          <span className="stat-icon stat-icon--blue" aria-hidden="true">
            <Wallet size={20} />
          </span>
          <div>
            <span className="stat-label">已结算</span>
            <strong>
              {formatMoney(summary.settled)} <small>USDT</small>
            </strong>
            <span className="stat-sub">累计有效用量收益</span>
          </div>
        </div>
        <div className="stat-card stat-card--static">
          <span className="stat-icon stat-icon--teal" aria-hidden="true">
            <ArrowUpRight size={20} />
          </span>
          <div>
            <span className="stat-label">本月收益</span>
            <strong>
              {formatMoney(summary.month)} <small>USDT</small>
            </strong>
            <span className="stat-sub">按有效用量 × 锁定费率</span>
          </div>
        </div>
        <div className="stat-card stat-card--static">
          <span className="stat-icon stat-icon--green" aria-hidden="true">
            <Wallet size={20} />
          </span>
          <div>
            <span className="stat-label">可提现</span>
            <strong>
              {formatMoney(summary.available)} <small>USDT</small>
            </strong>
            <span className="stat-sub">处理中 {formatMoney(summary.processing)} USDT</span>
          </div>
        </div>
      </div>

      <section className="table-card">
        <div className="table-card-head">
          <div>
            <h3>使用明细</h3>
            <p>收益 = 已接受的有效用量 × 该资源锁定的供应费率。</p>
          </div>
          <div className="table-card-tools">
            <span className="table-total">
              当前筛选收益 <strong>{formatMoney(usageTotal)} USDT</strong>
            </span>
            <label className="select-field select-field--compact">
              <span className="sr-only">时间范围</span>
              <select value={range} onChange={(event) => setRange(event.target.value as 'all' | '7' | '30')}>
                <option value="all">全部时间</option>
                <option value="7">近 7 天</option>
                <option value="30">近 30 天</option>
              </select>
            </label>
          </div>
        </div>

        {filteredUsage.length === 0 ? (
          <div className="table-empty">
            <Clock3 size={22} aria-hidden="true" />
            <p>当前时间范围内没有使用明细。</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">时间</th>
                  <th scope="col">资源 / 渠道</th>
                  <th scope="col">有效用量（$）</th>
                  <th scope="col">锁定费率</th>
                  <th scope="col">收益（USDT）</th>
                  <th scope="col">状态</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsage.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className="table-date">{formatShortDate(item.at)}</span>
                    </td>
                    <td>
                      <div className="table-resource">
                        <strong>{item.resourceName}</strong>
                        <span>{item.channel}</span>
                      </div>
                    </td>
                    <td>{item.usage.toLocaleString('zh-CN')}</td>
                    <td>
                      <span className="rate-chip">{formatRate(item.rate)}</span>
                    </td>
                    <td>
                      <strong className="table-earning">{formatMoney(item.earning)}</strong>
                    </td>
                    <td>
                      <span className={cn('status-badge', `status-badge--${usageTone(item.status)}`)}>
                        <span className="status-dot" aria-hidden="true" />
                        {item.status === 'settled' ? '已结算' : '待结算'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="table-card">
        <div className="table-card-head">
          <div>
            <h3>提现记录</h3>
            <p>结算资产为 USDT，通过 TRON（TRC20）网络支付。</p>
          </div>
          <span className="table-header-badge">
            <Info size={14} aria-hidden="true" />
            ≤ {rt.settlementAutoLimit} USDT 自动处理
          </span>
        </div>

        {withdrawals.length === 0 ? (
          <div className="table-empty">
            <Wallet size={22} aria-hidden="true" />
            <p>还没有提现记录。确认已结算收益后，可在右上角申请提现。</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">申请时间</th>
                  <th scope="col">类型</th>
                  <th scope="col">金额（USDT）</th>
                  <th scope="col">收款钱包</th>
                  <th scope="col">参考号</th>
                  <th scope="col">状态</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className="table-date">{formatShortDate(item.createdAt)}</span>
                    </td>
                    <td>{item.type === 'earnings' ? '收益提现' : '推荐奖励'}</td>
                    <td>
                      <strong className="table-earning">{formatMoney(item.amount)}</strong>
                    </td>
                    <td>
                      <code className="wallet-inline" title={item.wallet}>
                        {maskWallet(item.wallet)}
                      </code>
                    </td>
                    <td>
                      <span className="table-ref">{item.reference}</span>
                    </td>
                    <td>
                      <span
                        className={cn('status-badge', `status-badge--${withdrawalTone(item.status)}`)}
                      >
                        <span className="status-dot" aria-hidden="true" />
                        {WITHDRAWAL_STATUS_LABEL[item.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="settlement-notes">
        <div className="settlement-note-item">
          <span className="settlement-note-icon" aria-hidden="true">
            <Wallet size={18} />
          </span>
          <div>
            <strong>结算资产</strong>
            <span>USDT · TRON（TRC20）</span>
          </div>
        </div>
        <div className="settlement-note-item">
          <span className="settlement-note-icon" aria-hidden="true">
            <Clock3 size={18} />
          </span>
          <div>
            <strong>自动处理</strong>
            <span>单笔不超过 {rt.settlementAutoLimit} USDT</span>
          </div>
        </div>
        <div className="settlement-note-item">
          <span className="settlement-note-icon" aria-hidden="true">
            <Info size={18} />
          </span>
          <div>
            <strong>人工处理</strong>
            <span>超过 {rt.settlementAutoLimit} USDT，{rt.settlementManualHours} 小时内</span>
          </div>
        </div>
        <div className="settlement-note-item">
          <span className="settlement-note-icon" aria-hidden="true">
            <Info size={18} />
          </span>
          <div>
            <strong>收益计算</strong>
            <span>有效用量 × 锁定费率</span>
          </div>
        </div>
      </div>

      <WithdrawModal
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        type="earnings"
        available={summary.available}
      />
    </div>
  );
}
