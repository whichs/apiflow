import type { Resource } from '../data/resources';

export type UserRole = 'supplier' | 'demander' | 'reseller' | 'admin';

/** 需求方客户类型标签（信息分类，不是新登录角色） */
export type DemanderClientType =
  | 'ip_vendor'
  | 'relay'
  | 'station_owner'
  | 'enterprise_direct'
  | 'private_station'
  | 'retail';

export const DEMANDER_CLIENT_TYPES: {
  key: DemanderClientType;
  label: string;
  hint: string;
}[] = [
  { key: 'ip_vendor', label: 'IP厂商', hint: '提供网络或代理相关能力的下游客户' },
  { key: 'relay', label: '中转站', hint: '中转或聚合类下游客户' },
  { key: 'station_owner', label: '台主', hint: '自营号台的下游客户' },
  { key: 'enterprise_direct', label: '大厂直营', hint: '大型平台或直营渠道客户' },
  { key: 'private_station', label: '私台', hint: '私有号台运营方' },
  { key: 'retail', label: '散户', hint: '个人或小规模用量客户' },
];

export const DEMANDER_CLIENT_TYPE_LABEL: Record<DemanderClientType, string> = Object.fromEntries(
  DEMANDER_CLIENT_TYPES.map((item) => [item.key, item.label]),
) as Record<DemanderClientType, string>;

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
  /** 仅需求方使用的客户类型标签；用户自选，不编造 */
  demanderClientType?: DemanderClientType | '';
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

/** 资源报价或状态变化记录；只从功能上线后开始积累 */
export interface MarketEvent {
  id: string;
  resourceId: string;
  resourceName: string;
  kind: 'price' | 'status';
  summary: string;
  fromLabel?: string;
  toLabel?: string;
  createdAt: string;
  actorId?: string;
}

/** 管理员维护的评级标签定义；不自动打分 */
export interface RatingTag {
  id: string;
  label: string;
  meaning: string;
  createdAt: string;
  updatedAt?: string;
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
  /** @deprecated 兼容旧本地数据；运行时以 userFavorites 为准 */
  favorites: string[];
  /** 按用户隔离的收藏列表 */
  userFavorites: Record<string, string[]>;
  marketEvents: MarketEvent[];
  ratingTags: RatingTag[];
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
