import {
  ANNOUNCEMENTS,
  FAQS,
  FAQ_CATEGORIES,
  type Announcement,
  type FaqItem,
} from '../data/content';
import type { AppState } from './types';

/**
 * 站点公开内容：公告、常见问题、规则数字。
 * 优先读取应用状态（数据库 /api/state）中的 announcements / faqs / faqCategories / rules；
 * 数据库没有对应字段或格式不对时，退回打包的静态内容与默认数字。
 */

export interface SiteRules {
  referral: {
    initialRatePct: number;
    perInviteeCapUsdt: number;
    unlockThresholdUsdt: number;
    continuedRatePct: number;
  };
  settlement: {
    autoLimitUsdt: number;
    manualHours: number;
  };
  reseller: {
    thresholdUsdt: number;
    markupMinPct: number;
    markupMaxPct: number;
  };
}

export const DEFAULT_RULES: SiteRules = {
  referral: { initialRatePct: 10, perInviteeCapUsdt: 100, unlockThresholdUsdt: 1000, continuedRatePct: 5 },
  settlement: { autoLimitUsdt: 5000, manualHours: 6 },
  reseller: { thresholdUsdt: 10000, markupMinPct: 0, markupMaxPct: 50 },
};

type ContentState = Partial<AppState> | null | undefined;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

const num = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

export const selectAnnouncements = (state: ContentState): Announcement[] => {
  const list = state?.announcements;
  if (!Array.isArray(list)) return ANNOUNCEMENTS;
  const valid = list.filter(
    (a): a is Announcement =>
      isRecord(a) && typeof a.title === 'string' && typeof a.body === 'string',
  );
  return valid.length > 0 ? valid : ANNOUNCEMENTS;
};

export const selectFaqs = (state: ContentState): FaqItem[] => {
  const list = state?.faqs;
  if (!Array.isArray(list)) return FAQS;
  const valid = list.filter(
    (f): f is FaqItem =>
      isRecord(f) && typeof f.question === 'string' && typeof f.answer === 'string',
  );
  return valid.length > 0 ? valid : FAQS;
};

export const selectFaqCategories = (
  state: ContentState,
): { key: FaqItem['category']; label: string }[] => {
  const list = state?.faqCategories;
  if (!Array.isArray(list)) return FAQ_CATEGORIES;
  const valid = list.filter(
    (c): c is { key: FaqItem['category']; label: string } =>
      isRecord(c) && typeof c.key === 'string' && typeof c.label === 'string',
  );
  return valid.length > 0 ? valid : FAQ_CATEGORIES;
};

export const selectRules = (state: ContentState): SiteRules => {
  const r = state?.rules;
  const d = DEFAULT_RULES;
  if (!isRecord(r)) return d;
  const ref = isRecord(r.referral) ? r.referral : {};
  const set = isRecord(r.settlement) ? r.settlement : {};
  const res = isRecord(r.reseller) ? r.reseller : {};
  return {
    referral: {
      initialRatePct: num(ref.initialRatePct, d.referral.initialRatePct),
      perInviteeCapUsdt: num(ref.perInviteeCapUsdt, d.referral.perInviteeCapUsdt),
      unlockThresholdUsdt: num(ref.unlockThresholdUsdt, d.referral.unlockThresholdUsdt),
      continuedRatePct: num(ref.continuedRatePct, d.referral.continuedRatePct),
    },
    settlement: {
      autoLimitUsdt: num(set.autoLimitUsdt, d.settlement.autoLimitUsdt),
      manualHours: num(set.manualHours, d.settlement.manualHours),
    },
    reseller: {
      thresholdUsdt: num(res.thresholdUsdt, d.reseller.thresholdUsdt),
      markupMinPct: num(res.markupMinPct, d.reseller.markupMinPct),
      markupMaxPct: num(res.markupMaxPct, d.reseller.markupMaxPct),
    },
  };
};

const fmtNumber = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

/** 规则数字的展示文本，例如 10%、1,000、5,000 */
export const ruleTexts = (rules: SiteRules) => ({
  referralInitialRate: fmtNumber(rules.referral.initialRatePct) + '%',
  referralPerInviteeCap: fmtNumber(rules.referral.perInviteeCapUsdt),
  referralUnlockThreshold: fmtNumber(rules.referral.unlockThresholdUsdt),
  referralContinuedRate: fmtNumber(rules.referral.continuedRatePct) + '%',
  settlementAutoLimit: fmtNumber(rules.settlement.autoLimitUsdt),
  settlementManualHours: fmtNumber(rules.settlement.manualHours),
  resellerThreshold: fmtNumber(rules.reseller.thresholdUsdt),
  resellerMarkupMin: fmtNumber(rules.reseller.markupMinPct) + '%',
  resellerMarkupMax: fmtNumber(rules.reseller.markupMaxPct) + '%',
});

export type RuleTexts = ReturnType<typeof ruleTexts>;

/** 把文案里的 {ruleName} 占位符替换为规则数字；没有占位符的文案原样返回 */
export const fillRulePlaceholders = (text: string, rules: SiteRules): string => {
  if (typeof text !== 'string' || !text.includes('{')) return text;
  const texts = ruleTexts(rules) as Record<string, string>;
  return text.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(texts, key) ? texts[key] : match,
  );
};
