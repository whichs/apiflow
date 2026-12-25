import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  CircleDollarSign,
  Copy,
  Gift,
  Info,
  Send,
  Share2,
  Unlock,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { formatMoney, formatShortDate, cn, copyText } from '../../lib/format';
import { getReferralSummary } from '../../lib/selectors';
import { ruleTexts, selectRules, type RuleTexts } from '../../lib/siteContent';
import { useApp } from '../../lib/store';
import { WithdrawModal } from './WithdrawModal';
import { useToast } from '../../components/Toast';

const buildSteps = (rt: RuleTexts) => [
  {
    icon: UserPlus,
    title: '邀请注册',
    body: '分享专属邀请链接或邀请码，受邀用户必须通过链接 / 邀请码完成注册。',
  },
  {
    icon: CircleDollarSign,
    title: '获得奖励',
    body: `受邀供应商产生有效 API 用量收益后，按 ${rt.referralInitialRate} 计算推荐奖励，单人初始上限 ${rt.referralPerInviteeCap} USDT。`,
  },
  {
    icon: Unlock,
    title: '解锁持续奖励',
    body: `累计推荐奖励达到 ${rt.referralUnlockThreshold} USDT 后，解锁 ${rt.referralContinuedRate} 的超额奖励比例。`,
  },
];

export function AccountReferrals() {
  const { currentUser, state } = useApp();
  const toast = useToast();
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  if (!currentUser) return null;
  const summary = getReferralSummary(state, currentUser.id);
  const rules = selectRules(state);
  const rt = ruleTexts(rules);
  const STEPS = buildSteps(rt);
  const records = state.referrals
    .filter((r) => r.referrerId === currentUser.id)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  const inviteLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}/register?ref=${currentUser.inviteCode}`
      : `/register?ref=${currentUser.inviteCode}`;
  const progress = Math.min(100, (summary.totalRewards / summary.threshold) * 100);
  const shareText = `加入 APIFLOW，上架号台或 API 额度资源，按有效用量获得 USDT 结算。使用我的邀请码 ${currentUser.inviteCode}`;
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(shareText)}`;

  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);
    if (ok) toast.success(`${label}已复制`);
    else toast.error('复制失败，请手动复制');
  };

  const openWithdraw = () => {
    if (summary.available <= 0) {
      toast.info('当前没有可提现的推荐奖励');
      return;
    }
    setWithdrawOpen(true);
  };

  return (
    <div className="account-section">
      <div className="account-section-head">
        <div>
          <p className="section-kicker">推荐体系</p>
          <h2>推荐中心</h2>
          <p>邀请其他供给方加入，被邀请用户产生有效使用后，你可以查看并提现推荐分润。</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={openWithdraw}
          disabled={summary.available <= 0}
        >
          <Wallet size={17} aria-hidden="true" />
          提现推荐奖励
        </button>
      </div>

      <div className="stat-grid stat-grid--four">
        <div className="stat-card stat-card--static">
          <span className="stat-icon stat-icon--blue" aria-hidden="true">
            <Users size={20} />
          </span>
          <div>
            <span className="stat-label">已邀请</span>
            <strong>
              {summary.invited} <small>人</small>
            </strong>
            <span className="stat-sub">通过你的链接或邀请码注册</span>
          </div>
        </div>
        <div className="stat-card stat-card--static">
          <span className="stat-icon stat-icon--teal" aria-hidden="true">
            <CheckCircle2 size={20} />
          </span>
          <div>
            <span className="stat-label">有效供给方</span>
            <strong>
              {summary.active} <small>人</small>
            </strong>
            <span className="stat-sub">已产生有效用量收益</span>
          </div>
        </div>
        <div className="stat-card stat-card--static">
          <span className="stat-icon stat-icon--amber" aria-hidden="true">
            <Gift size={20} />
          </span>
          <div>
            <span className="stat-label">累计奖励</span>
            <strong>
              {formatMoney(summary.totalRewards)} <small>USDT</small>
            </strong>
            <span className="stat-sub">门槛 {summary.threshold.toLocaleString('zh-CN')} USDT</span>
          </div>
        </div>
        <div className="stat-card stat-card--static">
          <span className="stat-icon stat-icon--green" aria-hidden="true">
            <Wallet size={20} />
          </span>
          <div>
            <span className="stat-label">可提现奖励</span>
            <strong>
              {formatMoney(summary.available)} <small>USDT</small>
            </strong>
            <span className="stat-sub">已提现 {formatMoney(summary.withdrawn)} USDT</span>
          </div>
        </div>
      </div>

      <div className="referral-center-grid">
        <section className="panel-card referral-link-panel">
          <div className="panel-card-head">
            <span className="panel-step-label">YOUR LINK</span>
            <h2>我的专属邀请链接</h2>
            <p>将链接或邀请码分享给其他供给方。对方通过链接注册并产生有效使用后，奖励会自动计入。</p>
          </div>
          <div className="invite-field-row">
            <code className="invite-link">{inviteLink}</code>
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={() => copy(inviteLink, '邀请链接')}
            >
              <Copy size={15} aria-hidden="true" />
              复制链接
            </button>
          </div>
          <div className="invite-code-row">
            <span>
              邀请码 <strong>{currentUser.inviteCode}</strong>
            </span>
            <button
              type="button"
              className="text-link"
              onClick={() => copy(currentUser.inviteCode, '邀请码')}
            >
              <Copy size={14} aria-hidden="true" />
              复制邀请码
            </button>
          </div>
          <div className="invite-actions">
            <a href={shareUrl} target="_blank" rel="noreferrer" className="btn btn-teal">
              <Send size={16} aria-hidden="true" />
              分享到 Telegram
            </a>
            <Link to="/help#faq-referral" className="btn btn-ghost">
              查看奖励规则
            </Link>
          </div>
          <div className="invite-share-note">
            <Share2 size={15} aria-hidden="true" />
            示例：受邀用户注册后，需实际产生有效用量收益才开始计奖；仅注册不会产生奖励。
          </div>
        </section>

        <section className="panel-card referral-rate-panel">
          <span className="panel-step-label">REWARD TIER</span>
          <h2>奖励比例与门槛</h2>
          <div className="referral-rate-grid">
            <div className="referral-rate-item">
              <span>初始奖励比例</span>
              <strong>{rt.referralInitialRate}</strong>
              <small>每位受邀供应商初始上限 {rt.referralPerInviteeCap} USDT</small>
            </div>
            <div className="referral-rate-item referral-rate-item--teal">
              <span>持续奖励比例</span>
              <strong>{rt.referralContinuedRate}</strong>
              <small>累计奖励满 {rt.referralUnlockThreshold} USDT 后解锁</small>
            </div>
          </div>
          <div className="referral-progress-head">
            <span>累计奖励进度</span>
            <strong>
              {formatMoney(summary.totalRewards)} / {summary.threshold.toLocaleString('zh-CN')} USDT
            </strong>
          </div>
          <div
            className="agent-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress)}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
          <p className="referral-progress-note">
            {summary.qualified
              ? `你已解锁 ${rt.referralContinuedRate} 的持续奖励比例，后续有效收益按新比例计奖。`
              : `距离解锁持续奖励还差 ${formatMoney(summary.threshold - summary.totalRewards)} USDT。`}
          </p>
          <div className="form-info-note">
            <Info size={15} aria-hidden="true" />
            推荐奖励通过 TRON（TRC20）以 USDT 结算。平台保留按正式规则调整奖励机制的权利。
          </div>
        </section>
      </div>

      <div className="referral-step-grid">
        {STEPS.map(({ icon: Icon, title, body }) => (
          <article className="referral-step-card" key={title}>
            <span className="referral-step-icon" aria-hidden="true">
              <Icon size={20} />
            </span>
            <h3>{title}</h3>
            <p>{body}</p>
          </article>
        ))}
      </div>

      <section className="table-card">
        <div className="table-card-head">
          <div>
            <h3>受邀记录</h3>
            <p>有效供给方产生收益后，奖励金额会更新在这里。</p>
          </div>
          <span className="table-header-badge">
            <Users size={14} aria-hidden="true" />
            共 {records.length} 位受邀用户
          </span>
        </div>
        {records.length === 0 ? (
          <div className="table-empty">
            <Gift size={22} aria-hidden="true" />
            <p>还没有受邀供给方。复制邀请链接，邀请朋友加入 APIFLOW。</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">受邀用户</th>
                  <th scope="col">状态</th>
                  <th scope="col">有效收益（USDT）</th>
                  <th scope="col">奖励比例</th>
                  <th scope="col">奖励金额（USDT）</th>
                  <th scope="col">加入时间</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td>
                      <div className="invitee-cell">
                        <span className="avatar avatar--tiny" aria-hidden="true">
                          {record.inviteeName.slice(0, 1)}
                        </span>
                        {record.inviteeName}
                      </div>
                    </td>
                    <td>
                      <span
                        className={cn(
                          'status-badge',
                          `status-badge--${record.status === 'active' ? 'success' : 'muted'}`,
                        )}
                      >
                        <span className="status-dot" aria-hidden="true" />
                        {record.status === 'active' ? '有效供给方' : '已注册'}
                      </span>
                    </td>
                    <td>{formatMoney(record.validEarnings)}</td>
                    <td>{(record.rewardRate * 100).toFixed(0)}%</td>
                    <td>
                      <strong className="table-earning">{formatMoney(record.reward)}</strong>
                    </td>
                    <td>
                      <span className="table-date">{formatShortDate(record.createdAt)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <WithdrawModal
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        type="referral"
        available={summary.available}
      />
    </div>
  );
}
