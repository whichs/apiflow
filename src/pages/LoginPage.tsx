import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  LockKeyhole,
  LogIn,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { DEMO_ACCOUNTS, DEMO_CREDENTIALS } from '../lib/seed';
import { oauthStartUrl } from '../lib/api';
import { useApp } from '../lib/store';
import { AuthLayout } from '../components/AuthLayout';
import { useToast } from '../components/Toast';
import { cn } from '../lib/format';

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.5-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.1 29.3 4 24 4 16.1 4 9.2 8.5 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.3 35.9 26.8 37 24 37c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.1 39.5 16 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.6l.1.1 6.2 5.2C39.2 37.3 44 32 44 24c0-1.3-.1-2.5-.4-3.5z" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M18.244 2H21.5l-7.5 8.57L22.5 22h-6.59l-5.16-6.74L5.2 22H1.94l8.03-9.17L1.5 2h6.75l4.66 6.15L18.244 2zm-1.16 18h1.82L7.03 3.94H5.08L17.084 20z" />
    </svg>
  );
}

const OAUTH_ERRORS: Record<string, string> = {
  google_failed: 'Google 登录未完成，请重试。',
  google_cancelled: '已取消 Google 登录。',
  google_unverified: '这个 Google 账号的邮箱尚未验证。',
  google_not_configured: 'Google 登录尚未开通，请先用邮箱登录，或稍后重试。',
  x_failed: 'X 登录未完成，请重试。',
  x_cancelled: '已取消 X 登录。',
  x_not_configured: 'X 登录尚未开通，请先用邮箱登录，或稍后重试。',
};

// Google / X 登录先暂停，等正式上线再打开。改回 true 即恢复。
const SOCIAL_LOGIN_ENABLED = false;

export function LoginPage() {
  const { login, loginDemo, authConfig } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const next = searchParams.get('next');
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/account';
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const registerLink = next
    ? `/register?next=${encodeURIComponent(safeNext)}`
    : '/register';

  useEffect(() => {
    const code = searchParams.get('oauth_err');
    if (code) setError(OAUTH_ERRORS[code] || '第三方登录失败，请重试。');
  }, [searchParams]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!account.trim()) {
      setError('请输入邮箱或手机号。');
      return;
    }
    if (!password) {
      setError('请输入密码。');
      return;
    }
    setBusy(true);
    try {
      const result = await login(account, password);
      if (!result.ok) {
        setError(result.error ?? '登录失败，请稍后重试。');
        return;
      }
      toast.success('登录成功，欢迎回来');
      navigate(safeNext, { replace: true });
    } finally {
      setBusy(false);
    }
  };

  const demoLogin = async (userId = 'u_demo') => {
    setError('');
    setBusy(true);
    try {
      const accountInfo = DEMO_ACCOUNTS.find((item) => item.id === userId);
      const result = await loginDemo(userId);
      if (!result.ok) {
        setError(result.error ?? '体验账号暂不可用，请先注册。');
        return;
      }
      toast.success(`已登录${accountInfo ? `「${accountInfo.roleLabel}」${accountInfo.name}` : '体验账号'}`);
      navigate(safeNext, { replace: true });
    } finally {
      setBusy(false);
    }
  };

  const startOAuth = (provider: 'google' | 'x') => {
    const enabled = provider === 'google' ? authConfig.google : authConfig.x;
    if (!enabled) {
      setError(
        provider === 'google'
          ? 'Google 登录尚未开通：需要在 Google Cloud 为 apiflow.aogroupai.com 配置回调地址，并写入 Pages 密钥。'
          : 'X 登录尚未开通：需要提供 X_CLIENT_ID / X_CLIENT_SECRET，并在 X 开发者后台登记回调地址。',
      );
      return;
    }
    window.location.href = oauthStartUrl(provider, 'login');
  };

  return (
    <AuthLayout mode="login">
      <div className="auth-card">
        <div className="auth-card-head">
          <span className="auth-card-kicker">登录账户</span>
          <h2>欢迎回来</h2>
          <p>登录后管理你的资源、合作申请、收益与推荐奖励。</p>
        </div>

        {error && (
          <div className="form-alert form-alert--error" role="alert">
            {error}
          </div>
        )}

        {SOCIAL_LOGIN_ENABLED && (
          <>
<div className="oauth-row">
          <button type="button" className="btn btn-oauth btn-google" onClick={() => startOAuth('google')} disabled={busy}>
            <GoogleIcon />
            <span>使用 Google 登录</span>
          </button>
          <button type="button" className="btn btn-oauth btn-x" onClick={() => startOAuth('x')} disabled={busy}>
            <XIcon />
            <span>使用 X 登录</span>
          </button>
        </div>
        <div className="auth-divider"><span>或使用邮箱 / 手机号</span></div>
          </>
        )}

        <form className="form-grid" onSubmit={submit} noValidate>
          <label className="field">
            <span className="field-label">邮箱或手机号</span>
            <span className="input-icon-wrap">
              <UserRound size={16} aria-hidden="true" />
              <input
                className="input input--icon"
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder="name@example.com 或 13800001234"
                autoComplete="username"
              />
            </span>
          </label>
          <label className="field">
            <span className="field-label">密码</span>
            <span className="input-icon-wrap">
              <LockKeyhole size={16} aria-hidden="true" />
              <input
                className="input input--icon input--with-action"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入登录密码"
                autoComplete="current-password"
              />
              <button
                type="button"
                className="input-action"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>
          <div className="auth-inline-row">
            <span className="auth-inline-note">登录状态保存在当前浏览器</span>
            <span className="auth-forgot-note">演示环境不提供找回密码</span>
          </div>

          <button type="submit" className="btn btn-primary btn-large auth-submit" disabled={busy}>
            <LogIn size={18} aria-hidden="true" />
            {busy ? '登录中…' : '登录账户'}
          </button>
        </form>

        <div className="auth-divider">
          <span>或</span>
        </div>

        <div className="demo-login-panel">
          <div className="demo-login-head">
            <span className="demo-login-icon" aria-hidden="true">
              <Sparkles size={18} />
            </span>
            <div>
              <strong>使用体验账号</strong>
              <p>预置供给方、需求方、代理与管理员账号，一键体验不同角色工作台。</p>
            </div>
          </div>
          <code className="demo-credentials">
            {DEMO_CREDENTIALS.account} / {DEMO_CREDENTIALS.password}
          </code>
          <button type="button" className="btn btn-teal btn-block" onClick={() => demoLogin('u_demo')} disabled={busy}>
            一键进入体验账号
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <div className="demo-role-list" aria-label="其他角色体验账号">
            {DEMO_ACCOUNTS.filter((item) => item.id !== 'u_demo').map((accountInfo) => (
              <button
                key={accountInfo.id}
                type="button"
                className="demo-role-item"
                onClick={() => demoLogin(accountInfo.id)}
                disabled={busy}
              >
                <span className="demo-role-badge">{accountInfo.roleLabel}</span>
                <span className="demo-role-copy">
                  <strong>{accountInfo.name}</strong>
                  <small>{accountInfo.note}</small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            ))}
          </div>
          <p className="demo-login-note">
            <Info size={14} aria-hidden="true" />
            默认账号也可使用手机号 {DEMO_CREDENTIALS.phone} 登录。
          </p>
        </div>

        <p className="auth-switch">
          还没有账号？
          <Link to={registerLink}>立即注册</Link>
        </p>

        <p className={cn('auth-legal-note')}>
          登录即表示你已了解平台的风险提示与合规声明。演示环境已接入服务器存储，但不连接真实结算或模型调用网关。
        </p>
      </div>
    </AuthLayout>
  );
}
