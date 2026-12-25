import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Gift,
  Handshake,
  Info,
  LockKeyhole,
  Package,
  UserPlus,
  UserRound,
} from 'lucide-react';
import { isAccount, cn } from '../lib/format';
import { oauthStartUrl } from '../lib/api';
import { useApp } from '../lib/store';
import type { UserRole } from '../lib/types';
import { AuthLayout } from '../components/AuthLayout';
import { useToast } from '../components/Toast';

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

// Google / X 登录先暂停，等正式上线再打开。改回 true 即恢复。
const SOCIAL_LOGIN_ENABLED = false;

export function RegisterPage() {
  const { register, authConfig } = useApp();
  const navigate = useNavigate();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const next = searchParams.get('next');
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/account';
  const ref = searchParams.get('ref') ?? '';
  const loginLink = next ? `/login?next=${encodeURIComponent(safeNext)}` : '/login';

  const [form, setForm] = useState({
    name: '',
    account: '',
    password: '',
    confirm: '',
    inviteCode: ref,
    roles: ['supplier', 'demander'] as UserRole[],
    agree: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const toggleRole = (role: 'supplier' | 'demander') => {
    setForm((prev) => {
      const has = prev.roles.includes(role);
      const roles = has ? prev.roles.filter((r) => r !== role) : [...prev.roles, role];
      return { ...prev, roles };
    });
  };

  const startOAuth = (provider: 'google' | 'x') => {
    if (!form.agree) {
      setError('请先勾选同意条款，再用 Google / X 注册。');
      return;
    }
    const enabled = provider === 'google' ? authConfig.google : authConfig.x;
    if (!enabled) {
      setError(
        provider === 'google'
          ? 'Google 注册尚未开通：需要为 apiflow.aogroupai.com 配置 Google OAuth 回调并写入 Pages 密钥。'
          : 'X 注册尚未开通：需要提供 X_CLIENT_ID / X_CLIENT_SECRET，并登记回调地址。',
      );
      return;
    }
    window.location.href = oauthStartUrl(provider, 'register');
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (form.name.trim().length < 2) {
      setError('昵称至少需要 2 个字符。');
      return;
    }
    if (!isAccount(form.account)) {
      setError('请输入有效的手机号或邮箱地址。');
      return;
    }
    if (form.password.length < 6) {
      setError('密码至少需要 6 位。');
      return;
    }
    if (form.password !== form.confirm) {
      setError('两次输入的密码不一致。');
      return;
    }
    if (form.roles.length === 0) {
      setError('请至少选择一个初始身份：供给方或需求方。');
      return;
    }
    if (!form.agree) {
      setError('请先勾选同意平台风险提示与用户协议。');
      return;
    }
    setBusy(true);
    try {
      const result = await register({
        name: form.name,
        account: form.account,
        password: form.password,
        inviteCode: form.inviteCode,
        roles: form.roles,
      });
      if (!result.ok) {
        setError(result.error ?? '注册失败，请稍后重试。');
        return;
      }
      toast.success('注册成功，已创建服务器账户');
      navigate(safeNext, { replace: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout mode="register">
      <div className="auth-card">
        <div className="auth-card-head">
          <span className="auth-card-kicker">创建账户</span>
          <h2>加入 APIFLOW</h2>
          <p>注册后即可上架资源、发起合作，并在多设备同步你的账户数据。</p>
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
            <span>使用 Google 注册</span>
          </button>
          <button type="button" className="btn btn-oauth btn-x" onClick={() => startOAuth('x')} disabled={busy}>
            <XIcon />
            <span>使用 X 注册</span>
          </button>
        </div>
        <div className="auth-divider"><span>或使用邮箱 / 手机号</span></div>
          </>
        )}

        <form className="form-grid" onSubmit={submit} noValidate>
          <label className="field">
            <span className="field-label">昵称</span>
            <span className="input-icon-wrap">
              <UserRound size={16} aria-hidden="true" />
              <input className="input input--icon" value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="怎么称呼你" />
            </span>
          </label>
          <label className="field">
            <span className="field-label">邮箱或手机号</span>
            <span className="input-icon-wrap">
              <UserRound size={16} aria-hidden="true" />
              <input
                className="input input--icon"
                value={form.account}
                onChange={(e) => update('account', e.target.value)}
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
                value={form.password}
                onChange={(e) => update('password', e.target.value)}
                placeholder="至少 6 位"
                autoComplete="new-password"
              />
              <button type="button" className="input-action" onClick={() => setShowPassword((v) => !v)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>
          <label className="field">
            <span className="field-label">确认密码</span>
            <span className="input-icon-wrap">
              <LockKeyhole size={16} aria-hidden="true" />
              <input
                className="input input--icon"
                type={showPassword ? 'text' : 'password'}
                value={form.confirm}
                onChange={(e) => update('confirm', e.target.value)}
                placeholder="再输入一次"
                autoComplete="new-password"
              />
            </span>
          </label>
          <label className="field">
            <span className="field-label">邀请码（可选）</span>
            <span className="input-icon-wrap">
              <Gift size={16} aria-hidden="true" />
              <input className="input input--icon" value={form.inviteCode} onChange={(e) => update('inviteCode', e.target.value)} placeholder="如有邀请码请填写" />
            </span>
          </label>

          <div className="role-pick-field">
            <span className="field-label">初始身份（可多选）</span>
            <div className="role-pick-grid">
              <button type="button" className={cn('role-pick-card', form.roles.includes('supplier') && 'is-selected')} onClick={() => toggleRole('supplier')}>
                <Package size={18} />
                <strong>供给方</strong>
                <small>上架号台 / API 额度</small>
              </button>
              <button type="button" className={cn('role-pick-card', form.roles.includes('demander') && 'is-selected')} onClick={() => toggleRole('demander')}>
                <Handshake size={18} />
                <strong>需求方</strong>
                <small>浏览资源并发起合作</small>
              </button>
            </div>
          </div>

          <label className="checkbox-label checkbox-label--block">
            <input type="checkbox" checked={form.agree} onChange={(e) => update('agree', e.target.checked)} />
            <span>我已阅读并同意平台风险提示与用户协议</span>
          </label>

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            <UserPlus size={16} aria-hidden="true" />
            {busy ? '创建中…' : '创建账户'}
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </form>

        <p className="auth-switch">
          已有账号？
          <Link to={loginLink}>去登录</Link>
        </p>
        <p className="auth-legal-note">
          <Info size={14} aria-hidden="true" />
          注册信息会写入 APIFLOW 服务器（Cloudflare D1），密码以哈希存储，不会明文保存。
        </p>
      </div>
    </AuthLayout>
  );
}
