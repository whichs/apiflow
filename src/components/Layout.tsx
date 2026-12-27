import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
  ChevronRight,
  LogIn,
  Mail,
  MessageCircle,
  Menu,
  Plus,
  Send,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { SOURCE_LINKS } from '../data/content';
import { cn } from '../lib/format';
import { getUnreadCount } from '../lib/selectors';
import { useApp } from '../lib/store';
import { USER_ROLE_LABEL } from '../lib/types';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Brand } from './Logo';
import { RiskNotice } from './RiskNotice';

const NAV = [
  { to: '/market', label: '号台市场' },
  { to: '/rates', label: 'API 费率' },
  { to: '/how-it-works', label: '合作流程' },
  { to: '/reseller', label: '代理计划' },
  { to: '/help', label: '帮助中心' },
];

function Header() {
  const { currentUser, state, logout } = useApp();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const unread = getUnreadCount(state, currentUser?.id);
  const isSupplier = !!currentUser?.roles.includes('supplier');
  const isAdmin = !!currentUser?.roles.includes('admin');
  const canDemand = !!currentUser?.roles.includes('demander');
  const navItems =
    isAdmin && (currentUser?.roles.length ?? 0) > 1
      ? [...NAV, { to: '/admin', label: '管理后台' }]
      : NAV;
  const cta = currentUser
    ? isSupplier
      ? { to: '/supplier/list', label: '上架资源', icon: Plus }
      : isAdmin
        ? { to: '/admin', label: '管理后台', icon: ShieldCheck }
        : { to: '/market', label: '浏览市场', icon: ArrowUpRight }
    : { to: '/supplier/list', label: '上架资源', icon: Plus };
  const CtaIcon = cta.icon;
  const roleLabels = currentUser
    ? currentUser.roles.map((role) => USER_ROLE_LABEL[role]).join(' · ')
    : '';

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <>
      {open && <div className="mobile-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <header className="site-header">
        <div className="site-header__inner">
          <Link to="/" className="brand-link" aria-label="APIFLOW 首页">
            <Brand />
          </Link>

          <nav className="primary-nav" aria-label="主导航">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => cn('nav-link', isActive && 'is-active')}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="header-actions">
            <LanguageSwitcher className="header-language" />
            {currentUser && (
              <Link
                to="/account/notifications"
                className="icon-btn header-bell"
                aria-label={`通知中心，${unread} 条未读`}
              >
                <Bell size={19} aria-hidden="true" />
                {unread > 0 && <span className="count-dot">{unread > 9 ? '9+' : unread}</span>}
              </Link>
            )}
            {currentUser ? (
              <Link to="/account" className="user-chip" title="进入个人中心">
                <span className="avatar avatar--small" aria-hidden="true">
                  {currentUser.name.slice(0, 1)}
                </span>
                <span className="user-chip-name">{currentUser.name}</span>
              </Link>
            ) : (
              <Link to="/login" className="header-login">
                <LogIn size={16} aria-hidden="true" />
                登录
              </Link>
            )}
            <Link to={cta.to} className="btn btn-primary btn-small header-cta">
              <CtaIcon size={16} aria-hidden="true" />
              {cta.label}
            </Link>
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              aria-label={open ? '关闭菜单' : '打开菜单'}
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {open && (
          <div className="mobile-menu-panel">
            <nav className="mobile-nav" aria-label="移动端导航">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => cn('mobile-nav-link', isActive && 'is-active')}
                >
                  <span>{item.label}</span>
                  <ChevronRight size={17} aria-hidden="true" />
                </NavLink>
              ))}
            </nav>
            <div className="mobile-menu-divider" />
            <div className="mobile-language-row">
              <span>界面语言</span>
              <LanguageSwitcher compact />
            </div>
            {currentUser ? (
              <div className="mobile-account">
                <Link to="/account" className="mobile-user">
                  <span className="avatar" aria-hidden="true">
                    {currentUser.name.slice(0, 1)}
                  </span>
                  <span>
                    <strong>{currentUser.name}</strong>
                    <small>
                      {roleLabels}
                      {unread > 0 ? ` · ${unread} 条未读通知` : ''}
                    </small>
                  </span>
                </Link>
                <div className="mobile-account-actions">
                  {isSupplier && (
                    <Link to="/account/earnings" className="btn btn-ghost btn-small">
                      <Wallet size={15} aria-hidden="true" />
                      收益
                    </Link>
                  )}
                  {canDemand && (
                    <Link to="/account/requests" className="btn btn-ghost btn-small">
                      <Send size={15} aria-hidden="true" />
                      合作
                    </Link>
                  )}
                  <Link to="/account/notifications" className="btn btn-ghost btn-small">
                    <Bell size={15} aria-hidden="true" />
                    通知
                  </Link>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => {
                      logout();
                      setOpen(false);
                    }}
                  >
                    退出登录
                  </button>
                </div>
              </div>
            ) : (
              <div className="mobile-account-actions">
                <Link to="/login" className="btn btn-ghost">
                  登录
                </Link>
                <Link to="/register" className="btn btn-primary">
                  免费注册
                </Link>
              </div>
            )}
            {cta.to !== '/admin' && (
              <Link to={cta.to} className="btn btn-primary mobile-cta">
                <CtaIcon size={17} aria-hidden="true" />
                {cta.label}
              </Link>
            )}
            <div className="mobile-contact">
              <span>联系我们</span>
              <a href={SOURCE_LINKS.paofuTelegram} target="_blank" rel="noreferrer">
                <Send size={14} aria-hidden="true" /> 号台合作
              </a>
              <a href={SOURCE_LINKS.apikeySupport} target="_blank" rel="noreferrer">
                <Send size={14} aria-hidden="true" /> API 额度支持
              </a>
            </div>
          </div>
        )}
      </header>
    </>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-top">
        <div className="footer-brand-col">
          <Brand />
          <p className="footer-tagline">统一的 AI 资源交易前台，让号台与 API 额度在同一处被看见、被信任、被结算。</p>
          <div className="footer-source">
            <span>公开数据来源</span>
            <a href={SOURCE_LINKS.paofu} target="_blank" rel="noreferrer">
              paofu.one <ArrowUpRight size={13} />
            </a>
            <a href={SOURCE_LINKS.apikey} target="_blank" rel="noreferrer">
              apikey.im <ArrowUpRight size={13} />
            </a>
          </div>
        </div>

        <div className="footer-col">
          <h3>平台</h3>
          <Link to="/market">号台市场</Link>
          <Link to="/rates">公开 API 费率</Link>
          <Link to="/how-it-works">合作流程</Link>
          <Link to="/help">帮助中心</Link>
          <a href="https://tokenbank.aogroupai.com/alliance" target="_blank" rel="noreferrer">
            黑平台曝光
          </a>
          <Link to="/reseller">代理计划</Link>
        </div>

        <div className="footer-col">
          <h3>供给方</h3>
          <Link to="/supplier/list">上架资源</Link>
          <Link to="/account/resources">我的资源</Link>
          <Link to="/account/earnings">收益与提现</Link>
          <Link to="/account/referrals">推荐中心</Link>
          <Link to="/account/settings">账户设置</Link>
        </div>

        <div className="footer-col">
          <h3>友情链接</h3>
          <a href="https://tokenbank.aogroupai.com/alliance" target="_blank" rel="noreferrer">
            黑平台曝光
          </a>
          <a href="https://ippure.com" target="_blank" rel="noreferrer">
            IP纯净度检查
          </a>
          <a href="https://ip.net.coffee/claude/" target="_blank" rel="noreferrer">
            Claude IP 检测
          </a>
        </div>

        <div className="footer-col footer-contact">
          <h3>官方联系</h3>
          <a href="mailto:Service@Aogroupai.com" translate="no">
            <Mail size={15} aria-hidden="true" /> Service@Aogroupai.com
          </a>
          <a href="https://t.me/Joezhu" target="_blank" rel="noreferrer" translate="no">
            <Send size={15} aria-hidden="true" /> TG：https://t.me/Joezhu
          </a>
          <a href="https://wa.me/85260983677" target="_blank" rel="noreferrer" translate="no">
            <MessageCircle size={15} aria-hidden="true" /> WhatsApp：wa.me/85260983677
          </a>
        </div>
      </div>

      <div className="container footer-risk">
        <RiskNotice compact />
      </div>
      <div className="container footer-bottom">
        <span>© 2026 APIFLOW · 统一 AI 资源交易前台</span>
      </div>
    </footer>
  );
}

export function SiteLayout() {
  return (
    <div className="app-shell">
      <Header />
      <main id="main" className="site-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
