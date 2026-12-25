import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Info, Wallet } from 'lucide-react';
import { formatMoney, maskWallet } from '../../lib/format';
import { useApp } from '../../lib/store';
import { ruleTexts, selectRules } from '../../lib/siteContent';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';

export function WithdrawModal({
  open,
  onClose,
  type,
  available,
}: {
  open: boolean;
  onClose: () => void;
  type: 'earnings' | 'referral';
  available: number;
}) {
  const { currentUser, state, requestWithdrawal } = useApp();
  const rt = ruleTexts(selectRules(state));
  const toast = useToast();
  const [amount, setAmount] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const formId = `withdraw-form-${type}`;

  useEffect(() => {
    if (open) {
      setAmount('');
      setCode('');
      setError('');
    }
  }, [open]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!currentUser) return;
    if (!currentUser.wallet) {
      setError('请先在账户设置中绑定 USDT TRC20 钱包地址。');
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError('请输入大于 0 的提现金额。');
      return;
    }
    if (value > available + 1e-6) {
      setError(`可提现金额不足，当前可提现 ${formatMoney(available)} USDT。`);
      return;
    }
    if (currentUser.twoFactorEnabled && !/^\d{6}$/.test(code.trim())) {
      setError('请输入 6 位二次验证码。');
      return;
    }
    if (currentUser.twoFactorEnabled && code.trim() !== '123456') {
      setError('二次验证码不正确。演示环境验证码为 123456。');
      return;
    }
    const result = requestWithdrawal({ amount: value, type, wallet: currentUser.wallet });
    if (!result.ok) {
      setError(result.error ?? '提现申请失败，请稍后重试。');
      return;
    }
    toast.success('提现申请已提交，可在提现记录中跟踪进度');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="申请提现"
      eyebrow={type === 'earnings' ? '收益结算' : '推荐奖励'}
      size="sm"
      footer={
        <div className="modal-form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="submit" form={formId} className="btn btn-primary">
            <Wallet size={16} aria-hidden="true" />
            提交提现申请
          </button>
        </div>
      }
    >
      <form id={formId} className="form-grid" onSubmit={submit} noValidate>
        {error && (
          <div className="form-alert form-alert--error" role="alert">
            {error}
          </div>
        )}
        <div className="withdraw-available">
          <span>当前可提现</span>
          <strong>
            {formatMoney(available)} <small>USDT</small>
          </strong>
        </div>

        <label className="field">
          <span className="field-label">
            提现金额 <em>*</em>
          </span>
          <span className="amount-input-wrap">
            <input
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="输入提现数量"
              aria-label="提现金额"
            />
            <span className="amount-suffix">USDT</span>
            <button
              type="button"
              className="amount-all-btn"
              onClick={() => setAmount(String(Number(available.toFixed(2))))}
            >
              全部
            </button>
          </span>
          <span className="field-hint">
            结算资产为 USDT，网络为 TRON（TRC20）。≤ {rt.settlementAutoLimit} USDT 自动处理；超过 {rt.settlementAutoLimit} USDT 在 {rt.settlementManualHours} 小时内人工处理。
          </span>
        </label>

        <div className="wallet-confirm-box">
          <div className="wallet-confirm-head">
            <span>收款钱包地址</span>
            <span className="wallet-network-badge">TRON · TRC20</span>
          </div>
          {currentUser?.wallet ? (
            <>
              <code>{currentUser.wallet}</code>
              <small>请确认地址与网络无误。链上转账提交后不可撤销。</small>
            </>
          ) : (
            <div className="wallet-empty-state">
              <span>尚未绑定钱包地址</span>
              <Link to="/account/settings" className="text-link">
                去账户设置绑定
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>

        {currentUser?.twoFactorEnabled && (
          <label className="field">
            <span className="field-label">
              二次验证码 <em>*</em>
              <span className="field-hint">演示环境固定为 123456</span>
            </span>
            <input
              className="input input--mono"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="请输入 6 位验证码"
              autoComplete="one-time-code"
            />
          </label>
        )}

        <div className="form-info-note">
          <Info size={15} aria-hidden="true" />
          提交后可在提现记录中跟踪状态。提现金额会先冻结，处理完成后自动扣除。
        </div>
        {currentUser?.wallet && (
          <p className="withdraw-wallet-mask">收款地址：{maskWallet(currentUser.wallet)}</p>
        )}
      </form>
    </Modal>
  );
}
