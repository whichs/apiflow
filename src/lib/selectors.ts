import type { Resource } from '../data/resources';
import { isSameMonth, nowISO } from './format';
import type {
  AppState,
  CooperationRequest,
  Notification,
  ReferralRecord,
  UsageRecord,
  User,
  Withdrawal,
} from './types';
import type { UserRole } from './types';
import { selectRules } from './siteContent';

export const hasRole = (user: User | null | undefined, role: UserRole) =>
  !!user && Array.isArray(user.roles) && user.roles.includes(role);

export const getUserById = (state: AppState, id?: string | null): User | null =>
  state.users.find((u) => u.id === id) ?? null;

export const getResourceOwner = (state: AppState, resource: Resource) =>
  getUserById(state, resource.ownerId);

export const getUserResources = (state: AppState, userId: string) =>
  state.resources.filter((r) => r.ownerId === userId);

export const getIncomingRequests = (state: AppState, userId: string) =>
  state.requests
    .filter((r) => r.supplierId === userId)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

export const getOutgoingRequests = (state: AppState, userId: string) =>
  state.requests
    .filter((r) => r.buyerId === userId)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

export interface EarningsSummary {
  pending: number;
  settled: number;
  month: number;
  total: number;
  withdrawn: number;
  processing: number;
  available: number;
}

export const getEarningsSummary = (state: AppState, userId: string): EarningsSummary => {
  const records = state.usage.filter((u) => u.ownerId === userId);
  const pending = records.filter((u) => u.status === 'pending').reduce((s, u) => s + u.earning, 0);
  const settled = records.filter((u) => u.status === 'settled').reduce((s, u) => s + u.earning, 0);
  const month = records
    .filter((u) => isSameMonth(u.at))
    .reduce((s, u) => s + u.earning, 0);
  const withdrawals = state.withdrawals.filter((w) => w.userId === userId && w.type === 'earnings');
  const withdrawn = withdrawals
    .filter((w) => w.status === 'completed')
    .reduce((s, w) => s + w.amount, 0);
  const processing = withdrawals
    .filter((w) => w.status === 'processing')
    .reduce((s, w) => s + w.amount, 0);
  const reserved = withdrawals
    .filter((w) => w.status === 'processing' || w.status === 'completed')
    .reduce((s, w) => s + w.amount, 0);
  return {
    pending: round(pending),
    settled: round(settled),
    month: round(month),
    total: round(pending + settled),
    withdrawn: round(withdrawn),
    processing: round(processing),
    available: round(Math.max(0, settled - reserved)),
  };
};

export interface ReferralSummary {
  invited: number;
  active: number;
  totalRewards: number;
  available: number;
  withdrawn: number;
  threshold: number;
  qualified: boolean;
  nextRate: number;
}

export const getReferralSummary = (state: AppState, userId: string): ReferralSummary => {
  const records = state.referrals.filter((r) => r.referrerId === userId);
  const totalRewards = records.reduce((s, r) => s + r.reward, 0);
  const withdrawals = state.withdrawals.filter((w) => w.userId === userId && w.type === 'referral');
  const reserved = withdrawals
    .filter((w) => w.status === 'processing' || w.status === 'completed')
    .reduce((s, w) => s + w.amount, 0);
  const withdrawn = withdrawals
    .filter((w) => w.status === 'completed')
    .reduce((s, w) => s + w.amount, 0);
  // 推荐奖励解锁门槛与比例来自应用状态（数据库 rules），缺失时使用默认值
  const rules = selectRules(state);
  const threshold = rules.referral.unlockThresholdUsdt;
  return {
    invited: records.length,
    active: records.filter((r) => r.status === 'active').length,
    totalRewards: round(totalRewards),
    available: round(Math.max(0, totalRewards - reserved)),
    withdrawn: round(withdrawn),
    threshold,
    qualified: totalRewards >= threshold,
    nextRate:
      totalRewards >= threshold
        ? rules.referral.continuedRatePct / 100
        : rules.referral.initialRatePct / 100,
  };
};

export const getUserNotifications = (state: AppState, userId: string) =>
  state.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

export const getUnreadCount = (state: AppState, userId?: string | null) =>
  userId
    ? state.notifications.filter((n) => n.userId === userId && !n.read).length
    : 0;

export const getUserUsage = (state: AppState, userId: string) =>
  state.usage
    .filter((u) => u.ownerId === userId)
    .sort((a, b) => +new Date(b.at) - +new Date(a.at));

export const getUserWithdrawals = (state: AppState, userId: string) =>
  state.withdrawals
    .filter((w) => w.userId === userId)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

export const getUserAuditLogs = (state: AppState, userId: string) =>
  (state.auditLogs ?? [])
    .filter((log) => log.userId === userId)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

export const getUsageWithinDays = (records: UsageRecord[], days: number) => {
  if (days <= 0) return records;
  const cutoff = Date.now() - days * 86_400_000;
  return records.filter((u) => +new Date(u.at) >= cutoff);
};

export const getAgentCumulativeSupply = (state: AppState, userId: string) => {
  const summary = getEarningsSummary(state, userId);
  return round(summary.pending + summary.settled);
};

export const findFulfilledRequestOwners = (
  requests: CooperationRequest[],
  userId: string,
  role: 'buyer' | 'supplier',
) => requests.filter((r) => (role === 'buyer' ? r.buyerId : r.supplierId) === userId);

export const round = (n: number) => Math.round(n * 100) / 100;

export type { Notification, ReferralRecord, Withdrawal };
