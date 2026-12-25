import type { Resource } from '../data/resources';

export type UserRole = 'supplier' | 'demander' | 'reseller' | 'admin';

export const USER_ROLE_LABEL: Record<UserRole, string> = {
  supplier: '供给方',
  demander: '需求方',
  reseller: '代理 / Reseller',
  admin: '管理员',
};

export const USER_ROLE_DESCRIPTION: Record<UserRole, string> = {
  supplier: '持有 AI 号台或 API 额度，负责上架、报价、收益与推荐分润。',
  demander: '发布询价与合作申请，浏览资源并查看合作及使用记录。',
  reseller: '具备独立站点、自定义费率与客户管理能力的渠道代理。',
  admin: '平台运营角色，负责审核、风控、用户与数据统计。',
};

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  supplier: ['上架号台 / API 额度', '管理报价与资源状态', '查看收益并申请提现', '邀请供给方与推荐分润'],
  demander: ['浏览与筛选公开资源', '发起合作 / 询价', '查看合作与使用记录', '收藏与对比资源'],
  reseller: ['专属站点展示', '自定义加价费率', '客户 / 邀请关系管理', '平台协同结算与技术支持'],
  admin: ['审核资源与提现', '管理用户角色与状态', '处理代理申请', '维护平台自有号台与 API 费率', '查看风控与操作日志'],
};

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  telegram: string;
  wallet: string;
  inviteCode: string;
  referredBy?: string;
  createdAt: string;
  lastLoginAt?: string;
  roles: UserRole[];
  status: 'active' | 'disabled';
  agentStatus?: 'none' | 'pending' | 'approved';
  twoFactorEnabled?: boolean;
  resellerMarkup?: number;
}

export interface CooperationRequest {
  id: string;
  resourceId: string;
  resourceName: string;
  resourceKind: 'station' | 'api';
  channel: string;
  buyerId: string;
  buyerName: string;
  supplierId: string;
  supplierName: string;
  quantity: string;
  targetPrice: string;
  contact: string;
  note: string;
  status: 'pending' | 'confirmed' | 'rejected' | 'completed';
  createdAt: string;
  updatedAt?: string;
}

export interface UsageRecord {
  id: string;
  ownerId: string;
  resourceId: string;
  resourceName: string;
  channel: string;
  usage: number;
  rate: number;
  earning: number;
  unitLabel: string;
  at: string;
  status: 'pending' | 'settled';
}

export interface Withdrawal {
  id: string;
  userId: string;
  type: 'earnings' | 'referral';
  amount: number;
  wallet: string;
  status: 'processing' | 'completed' | 'rejected';
  createdAt: string;
  processedAt?: string;
  reference: string;
}

export interface ReferralRecord {
  id: string;
  referrerId: string;
  inviteeId?: string;
  inviteeName: string;
  status: 'registered' | 'active';
  validEarnings: number;
  rewardRate: number;
  reward: number;
  cap: number;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  body: string;
  kind: 'system' | 'request' | 'settlement' | 'referral';
  createdAt: string;
  read: boolean;
  link?: string;
}

export interface AgentApplication {
  id: string;
  userId: string;
  siteName: string;
  telegram: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName?: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface AppState {
  currentUserId: string | null;
  users: User[];
  resources: Resource[];
  requests: CooperationRequest[];
  usage: UsageRecord[];
  withdrawals: Withdrawal[];
  referrals: ReferralRecord[];
  notifications: Notification[];
  favorites: string[];
  agentApplications: AgentApplication[];
  auditLogs: AuditLog[];
  /** 站点公开内容，来自数据库；缺失时前端退回静态内容 */
  announcements?: import('../data/content').Announcement[];
  faqs?: import('../data/content').FaqItem[];
  faqCategories?: { key: string; label: string }[];
  rules?: unknown;
}

export const REQUEST_STATUS_LABEL: Record<CooperationRequest['status'], string> = {
  pending: '待确认',
  confirmed: '已确认',
  rejected: '已拒绝',
  completed: '已完成',
};

export const WITHDRAWAL_STATUS_LABEL: Record<Withdrawal['status'], string> = {
  processing: '处理中',
  completed: '已到账',
  rejected: '已驳回',
};

export const AGENT_STATUS_LABEL: Record<NonNullable<User['agentStatus']>, string> = {
  none: '未申请',
  pending: '审核中',
  approved: '已开通',
};
