import { getRuntimeLanguage } from '../i18n/translate';

export const DAY = 86_400_000;

export const cn = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ');

export const uid = (prefix = 'id') =>
  `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;

export const daysAgoISO = (days: number) => new Date(Date.now() - days * DAY).toISOString();

export const nowISO = () => new Date().toISOString();

export const formatDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const formatShortDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
};

export const formatNumber = (n: number, maximumFractionDigits = 2) =>
  Number(n).toLocaleString(getRuntimeLanguage(), {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  });

export const formatMoney = (n: number) =>
  Number(n).toLocaleString(getRuntimeLanguage(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const formatPrice = (kind: 'station' | 'api', n: number) => {
  if (kind === 'api') {
    return Number(n).toFixed(Math.abs(n) < 0.01 ? 6 : 2);
  }
  return Number(n)
    .toFixed(2)
    .replace(/\.00$/, '')
    .replace(/(\.\d)0$/, '$1');
};

export const formatRate = (n: number) => Number(n).toFixed(6);

export const timeAgo = (iso: string) => {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Math.max(0, Date.now() - then);
  const mins = Math.floor(diff / 60_000);
  const language = getRuntimeLanguage();
  if (language !== 'zh-CN') {
    const rtf = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
    if (mins < 1) return rtf.format(0, 'second');
    if (mins < 60) return rtf.format(-mins, 'minute');
    const hours = Math.floor(mins / 60);
    if (hours < 24) return rtf.format(-hours, 'hour');
    const days = Math.floor(hours / 24);
    if (days < 30) return rtf.format(-days, 'day');
    return formatShortDate(iso);
  }
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return formatShortDate(iso);
};

export const maskWallet = (wallet?: string) => {
  if (!wallet) return '未绑定';
  if (wallet.length <= 12) return wallet;
  return `${wallet.slice(0, 6)}…${wallet.slice(-4)}`;
};

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
export const isPhone = (s: string) => /^1[3-9]\d{9}$/.test(s.trim());
export const isAccount = (s: string) => isEmail(s) || isPhone(s);
export const isTrc20 = (s: string) => /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(s.trim());

export const copyText = async (text: string) => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to a temporary textarea below.
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.focus();
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
};

export const isSameMonth = (iso: string, now = new Date()) => {
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
};

export const inviteCodeFromName = (name: string) => {
  const clean = name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) || 'AI';
  return `${clean}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
};

export const resourceCopyText = (r: {
  name: string;
  channel: string;
  kind: 'station' | 'api';
  quotes: { label: string; amount: number; unit: string }[];
  settle: string;
  updatedLabel: string;
  description: string;
}) =>
  [
    `【${r.kind === 'station' ? '跑付号台' : 'API 额度'}】${r.name}`,
    `渠道：${r.channel}`,
    `报价：${r.quotes.map((q) => `${q.label} ${q.amount}${q.unit}`).join(' / ')}`,
    `结算：${r.settle}`,
    `更新：${r.updatedLabel}`,
    `说明：${r.description}`,
  ].join('\n');
