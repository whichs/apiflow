import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BASE_RESOURCES,
  CHANNEL_ICON,
  PLATFORM_OWNER_ID,
  isAdminPlatformResource,
  isExternalSyncedResource,
  type Resource,
  type ResourceCategory,
  type ResourceKind,
  type ResourceQuote,
  type ResourceStatus,
  STATUS_LABEL,
} from '../data/resources';
import {
  inviteCodeFromName,
  formatDate,
  isAccount,
  isEmail,
  isPhone,
  isTrc20,
  nowISO,
  uid,
} from './format';
import { apiLogin, apiLogout, apiRegister, fetchState, putState } from './api';
import { createSeedState, DEMO_ACCOUNTS, DEMO_CREDENTIALS } from './seed';
import { getEarningsSummary, getReferralSummary, round } from './selectors';
import { ruleTexts, selectRules } from './siteContent';
import type {
  AgentApplication,
  AppState,
  CooperationRequest,
  DemanderClientType,
  MarketEvent,
  Notification,
  RatingTag,
  ReferralRecord,
  User,
  UserRole,
  Withdrawal,
} from './types';
import { DEMANDER_CLIENT_TYPE_LABEL, USER_ROLE_LABEL } from './types';

const STORAGE_KEY = 'aiflow_state_v4';
const ALL_ROLES: UserRole[] = ['supplier', 'demander', 'reseller', 'admin'];

const sanitizeRoles = (roles: UserRole[]) =>
  Array.from(new Set(roles)).filter((role): role is UserRole => ALL_ROLES.includes(role));

const isValidTelegram = (value: string) => /^@?[A-Za-z0-9_]{4,32}$/.test(value);


const emptyFavorites = (): Record<string, string[]> => ({});

const normalizeAppState = (raw: AppState): AppState => {
  const users = (raw.users || []).map((user) => ({
    ...user,
    roles:
      Array.isArray(user.roles) && user.roles.length > 0
        ? sanitizeRoles(user.roles)
        : (['supplier', 'demander'] as UserRole[]),
    status: user.status ?? 'active',
    inviteCode: user.inviteCode === 'AIFLOW88' ? 'APIFLOW88' : user.inviteCode,
    demanderClientType: user.demanderClientType ?? '',
  }));

  let userFavorites: Record<string, string[]> =
    raw.userFavorites && typeof raw.userFavorites === 'object' ? { ...raw.userFavorites } : emptyFavorites();

  // 兼容旧版全局 favorites：归到当前用户名下
  if ((!raw.userFavorites || Object.keys(raw.userFavorites).length === 0) && Array.isArray(raw.favorites)) {
    if (raw.currentUserId) {
      userFavorites[raw.currentUserId] = [...raw.favorites];
    }
  }

  const currentFavorites = raw.currentUserId ? userFavorites[raw.currentUserId] ?? [] : [];

  return {
    ...raw,
    users,
    favorites: currentFavorites,
    userFavorites,
    marketEvents: Array.isArray(raw.marketEvents) ? raw.marketEvents : [],
    ratingTags: Array.isArray(raw.ratingTags) ? raw.ratingTags : [],
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
    auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
  };
};


export const getUserFavoriteIds = (state: AppState, userId: string | null | undefined) => {
  if (!userId) return [] as string[];
  return state.userFavorites?.[userId] ?? state.favorites ?? [];
};

const loadState = (): AppState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (
        parsed &&
        Array.isArray(parsed.users) &&
        Array.isArray(parsed.resources) &&
        Array.isArray(parsed.notifications) &&
        Array.isArray(parsed.auditLogs)
      ) {
        return normalizeAppState(parsed);
      }
    }
  } catch {
    // Ignore malformed storage and rebuild the demo state.
  }
  return normalizeAppState(createSeedState());
};

interface RegisterInput {
  name: string;
  account: string;
  password: string;
  inviteCode?: string;
  roles: UserRole[];
}

interface ProfilePatch {
  name?: string;
  telegram?: string;
  wallet?: string;
  email?: string;
  phone?: string;
  demanderClientType?: DemanderClientType | '';
}

interface RequestInput {
  resourceId: string;
  quantity: string;
  targetPrice: string;
  contact: string;
  note: string;
}

interface AdminCreateUserInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  roles: UserRole[];
  status: User['status'];
  telegram: string;
  wallet: string;
}

interface AdminUpdateUserInput {
  name: string;
  email: string;
  phone: string;
  telegram: string;
  wallet: string;
  roles: UserRole[];
  status: User['status'];
  password?: string;
  resellerMarkup?: number;
}

export interface AdminPlatformResourceInput {
  kind: ResourceKind;
  name: string;
  channel: string;
  channelKey?: string;
  category?: ResourceCategory;
  provider?: string;
  subtitle?: string;
  quotes: ResourceQuote[];
  settle: string;
  description: string;
  status: ResourceStatus;
  models?: string[];
  packages?: string[];
  types?: string[];
  minQuote?: number;
  maxQuote?: number;
  referenceRate?: number;
  platformUrl?: string;
  officialUrl?: string;
  icon?: string;
}

interface Result {
  ok: boolean;
  error?: string;
  id?: string;
}

interface AppContextValue {
  state: AppState;
  currentUser: User | null;
  login: (account: string, password: string) => Promise<Result>;
  loginDemo: (userId?: string) => Promise<Result>;
  register: (input: RegisterInput) => Promise<Result>;
  logout: () => Promise<void>;
  serverReady: boolean;
  authConfig: { google: boolean; x: boolean };
  updateProfile: (patch: ProfilePatch) => Result;
  changePassword: (current: string, next: string) => Result;
  setTwoFactorEnabled: (enabled: boolean) => Result;
  activateSelfRole: (role: 'supplier' | 'demander') => Result;
  deactivateSelfRole: (role: 'supplier' | 'demander') => Result;
  updateResellerMarkup: (markup: number) => Result;
  notify: (input: Omit<Notification, 'id' | 'createdAt' | 'read'> & { read?: boolean }) => void;
  addResource: (resource: Resource) => void;
  updateResource: (id: string, patch: Partial<Resource>) => Result;
  removeResource: (id: string) => Result;
  toggleFavorite: (id: string) => boolean;
  createRequest: (input: RequestInput) => Result;
  respondRequest: (id: string, status: 'confirmed' | 'rejected') => Result;
  requestWithdrawal: (input: { amount: number; type: 'earnings' | 'referral'; wallet: string }) => Result;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  applyAgent: (input: { siteName: string; telegram: string; note: string }) => Result;
  adminUpdateUserRoles: (userId: string, roles: UserRole[]) => Result;
  adminSetUserStatus: (userId: string, status: User['status']) => Result;
  adminCreateUser: (input: AdminCreateUserInput) => Result;
  adminUpdateUser: (userId: string, input: AdminUpdateUserInput) => Result;
  adminDeleteUser: (userId: string) => Result;
  adminModerateResource: (
    resourceId: string,
    action: 'approve' | 'reject' | 'takedown' | 'restore',
  ) => Result;
  adminUpsertPlatformResource: (input: AdminPlatformResourceInput & { id?: string }) => Result;
  adminDeletePlatformResource: (resourceId: string) => Result;
  adminSyncExternalCatalog: () => Result;
  adminProcessWithdrawal: (withdrawalId: string, decision: 'approve' | 'reject') => Result;
  adminProcessAgentApplication: (
    applicationId: string,
    decision: 'approve' | 'reject',
  ) => Result;
  upsertRatingTag: (input: { id?: string; label: string; meaning: string }) => Result;
  deleteRatingTag: (id: string) => Result;
  setResourceRatingTags: (resourceId: string, ratingTagIds: string[]) => Result;
  resetDemo: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadState);
  const [serverReady, setServerReady] = useState(false);
  const [authConfig, setAuthConfig] = useState({ google: false, x: false });
  const skipNextPersist = useRef(true);
  const hydrateDone = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const remote = await fetchState();
        if (cancelled) return;
        if (remote?.state) {
          skipNextPersist.current = true;
          const normalized = normalizeAppState({
            ...remote.state,
            currentUserId: remote.user?.id ?? remote.state.currentUserId ?? null,
            users: (remote.state.users || []).map((user: User) => ({
              ...user,
              password: user.password || '',
              roles:
                Array.isArray(user.roles) && user.roles.length > 0
                  ? user.roles
                  : (['supplier', 'demander'] as UserRole[]),
              status: user.status ?? 'active',
            })),
          });
          setState(normalized);
        }
        const cfg = await fetch('/api/auth/config', { credentials: 'include' })
          .then((r) => r.json())
          .catch(() => ({ google: false, x: false }));
        if (!cancelled) setAuthConfig({ google: !!cfg.google, x: !!cfg.x });
      } finally {
        if (!cancelled) {
          hydrateDone.current = true;
          setServerReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage can be unavailable in private browsing; the app still works in memory.
    }
  }, [state]);

  useEffect(() => {
    if (!hydrateDone.current) return;
    if (skipNextPersist.current) {
      skipNextPersist.current = false;
      return;
    }
    if (!state.currentUserId) return;
    const handle = window.setTimeout(() => {
      void putState(state);
    }, 400);
    return () => window.clearTimeout(handle);
  }, [state]);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId],
  );

  const pushAudit = (userId: string, action: string, detail: string) => {
    setState((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: uid('log'),
          userId,
          userName: prev.users.find((u) => u.id === userId)?.name ?? '系统',
          action,
          detail,
          createdAt: nowISO(),
        },
        ...(prev.auditLogs ?? []),
      ].slice(0, 300),
    }));
  };

  const applyRemoteState = async () => {
    const remote = await fetchState();
    if (remote?.state) {
      skipNextPersist.current = true;
      setState(
        normalizeAppState({
          ...remote.state,
          currentUserId: remote.user?.id ?? remote.state.currentUserId ?? null,
          users: (remote.state.users || []).map((user: User) => ({
            ...user,
            password: '',
            roles:
              Array.isArray(user.roles) && user.roles.length > 0
                ? user.roles
                : (['supplier', 'demander'] as UserRole[]),
            status: user.status ?? 'active',
          })),
        }),
      );
    }
  };

  const login = async (account: string, password: string): Promise<Result> => {
    const key = account.trim();
    const remote = await apiLogin(key, password);
    if (remote.ok) {
      await applyRemoteState();
      return { ok: true };
    }
    const user = state.users.find(
      (u) =>
        u.email.toLowerCase() === key.toLowerCase() ||
        u.phone === key ||
        (isEmail(key) && u.email.toLowerCase() === key.toLowerCase()),
    );
    if (remote.status >= 500 || remote.status === 0) {
      if (!user) return { ok: false, error: '账号不存在，请先注册或使用体验账号。' };
      if (user.status === 'disabled') return { ok: false, error: '该账号已被平台停用，请联系管理员。' };
      if (user.password && user.password !== password) return { ok: false, error: '密码不正确，请重新输入。' };
      setState((prev) => ({
        ...prev,
        currentUserId: user.id,
        favorites: prev.userFavorites?.[user.id] ?? [],
        users: prev.users.map((u) => (u.id === user.id ? { ...u, lastLoginAt: nowISO() } : u)),
      }));
      return { ok: true };
    }
    if (remote.data?.error === 'disabled') return { ok: false, error: '该账号已被平台停用，请联系管理员。' };
    return { ok: false, error: '账号或密码不正确，请重新输入。' };
  };

  const loginDemo = async (userId = 'u_demo'): Promise<Result> => {
    const seeded = createSeedState().users.find((u) => u.id === userId);
    const email = state.users.find((u) => u.id === userId)?.email || seeded?.email;
    const password =
      state.users.find((u) => u.id === userId)?.password ||
      seeded?.password ||
      DEMO_CREDENTIALS.password;
    if (email && password) {
      const remote = await apiLogin(email, password);
      if (remote.ok) {
        await applyRemoteState();
        return { ok: true };
      }
    }
    const demoUser = state.users.find((u) => u.id === userId);
    if (!demoUser) {
      const fresh = createSeedState();
      const exists = fresh.users.some((u) => u.id === userId);
      if (!exists) return { ok: false, error: '体验账号不存在。' };
      fresh.currentUserId = userId;
      fresh.users = fresh.users.map((u) =>
        u.id === userId ? { ...u, lastLoginAt: nowISO() } : u,
      );
      setState(normalizeAppState(fresh));
      return { ok: true };
    }
    if (demoUser.status === 'disabled') return { ok: false, error: '该体验账号已被停用。' };
    setState((prev) => ({
      ...prev,
      currentUserId: userId,
      favorites: prev.userFavorites?.[userId] ?? [],
      users: prev.users.map((u) => (u.id === userId ? { ...u, lastLoginAt: nowISO() } : u)),
    }));
    return { ok: true };
  };

  const register = async (input: RegisterInput): Promise<Result> => {
    const name = input.name.trim();
    const account = input.account.trim();
    const password = input.password;
    const requestedRoles = Array.from(new Set(input.roles)).filter(
      (role): role is 'supplier' | 'demander' => role === 'supplier' || role === 'demander',
    );
    if (name.length < 2) return { ok: false, error: '昵称至少需要 2 个字符。' };
    if (!isAccount(account)) return { ok: false, error: '请输入有效的手机号或邮箱地址。' };
    if (password.length < 6) return { ok: false, error: '密码至少需要 6 位。' };
    if (requestedRoles.length === 0) {
      return { ok: false, error: '请至少选择一个初始身份：供给方或需求方。' };
    }
    const remote = await apiRegister({
      name,
      email: isEmail(account) ? account : '',
      phone: isPhone(account) ? account : '',
      password,
      roles: requestedRoles,
      inviteCode: input.inviteCode,
    });
    if (remote.ok) {
      await applyRemoteState();
      return { ok: true };
    }
    if (remote.data?.error === 'email_taken') return { ok: false, error: '该账号已注册，请直接登录。' };
    if (remote.status >= 500 || remote.status === 0) {
      return { ok: false, error: '服务器暂不可用，请稍后重试。' };
    }
    return { ok: false, error: '注册失败，请稍后重试。' };
  };

  const logout = async () => {
    await apiLogout();
    skipNextPersist.current = true;
    setState((prev) => ({ ...prev, currentUserId: null }));
  };

  const updateProfile = (patch: ProfilePatch): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    const nextName = patch.name?.trim() ?? currentUser.name;
    if (nextName.length < 2) return { ok: false, error: '昵称至少需要 2 个字符。' };
    const nextWallet = patch.wallet?.trim() ?? currentUser.wallet;
    if (nextWallet && !isTrc20(nextWallet)) {
      return { ok: false, error: '钱包地址格式不正确：应以 T 开头，共 34 位 TRC20 地址字符。' };
    }
    const nextTelegram = patch.telegram?.trim() ?? currentUser.telegram;
    if (nextTelegram && !/^@?[A-Za-z0-9_]{4,32}$/.test(nextTelegram)) {
      return { ok: false, error: 'Telegram 用户名格式不正确，例如 @yourname。' };
    }
    const nextEmail = patch.email?.trim() ?? currentUser.email;
    const nextPhone = patch.phone?.trim() ?? currentUser.phone;
    if (nextEmail && !isEmail(nextEmail)) return { ok: false, error: '邮箱格式不正确。' };
    if (nextPhone && !isPhone(nextPhone)) return { ok: false, error: '手机号格式不正确。' };
    const conflict = state.users.some(
      (u) =>
        u.id !== currentUser.id &&
        ((nextEmail && u.email.toLowerCase() === nextEmail.toLowerCase()) ||
          (nextPhone && u.phone === nextPhone)),
    );
    if (conflict) return { ok: false, error: '该邮箱或手机号已被其他账号使用。' };

    const nextClientType =
      patch.demanderClientType !== undefined
        ? patch.demanderClientType
        : (currentUser.demanderClientType ?? '');
    if (
      nextClientType &&
      !['ip_vendor', 'relay', 'station_owner', 'enterprise_direct', 'private_station', 'retail'].includes(
        nextClientType,
      )
    ) {
      return { ok: false, error: '客户类型无效。' };
    }

    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? {
              ...u,
              name: nextName,
              wallet: nextWallet,
              telegram: nextTelegram.startsWith('@') || !nextTelegram ? nextTelegram : `@${nextTelegram}`,
              email: nextEmail,
              phone: nextPhone,
              demanderClientType: nextClientType,
            }
          : u,
      ),
    }));
    pushAudit(currentUser.id, '更新账户资料', '更新基础资料 / 绑定信息');
    return { ok: true };
  };

  const changePassword = (current: string, next: string): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (currentUser.password !== current) return { ok: false, error: '当前密码不正确。' };
    if (next.length < 6) return { ok: false, error: '新密码至少需要 6 位。' };
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, password: next } : u)),
    }));
    pushAudit(currentUser.id, '修改登录密码', '登录密码已更新');
    return { ok: true };
  };

  const setTwoFactorEnabled = (enabled: boolean): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, twoFactorEnabled: enabled } : u,
      ),
    }));
    pushAudit(
      currentUser.id,
      enabled ? '开启二次验证' : '关闭二次验证',
      '提现前的二次验证设置',
    );
    return { ok: true };
  };

  const activateSelfRole = (role: 'supplier' | 'demander'): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (currentUser.roles.includes(role)) return { ok: true };
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, roles: [...u.roles, role] } : u,
      ),
    }));
    pushAudit(
      currentUser.id,
      '开通账户身份',
      role === 'supplier' ? '开通供给方身份' : '开通需求方身份',
    );
    return { ok: true };
  };

  const deactivateSelfRole = (role: 'supplier' | 'demander'): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes(role)) return { ok: true };
    if (currentUser.roles.length <= 1) {
      return { ok: false, error: '账户至少需要保留一个身份，不能移除最后一个角色。' };
    }
    if (role === 'supplier') {
      const ownsResource = state.resources.some((r) => r.ownerId === currentUser.id);
      if (ownsResource) {
        return {
          ok: false,
          error: '账户下仍有上架资源。请先删除或暂停相关资源后再移除供给方身份。',
        };
      }
      const pendingWithdrawal = state.withdrawals.some(
        (w) => w.userId === currentUser.id && w.status === 'processing',
      );
      if (pendingWithdrawal) {
        return { ok: false, error: '存在处理中的提现申请，暂时不能移除供给方身份。' };
      }
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id
          ? { ...u, roles: u.roles.filter((item) => item !== role), agentStatus: role === 'supplier' ? 'none' : u.agentStatus }
          : u,
      ),
    }));
    pushAudit(
      currentUser.id,
      '移除账户身份',
      role === 'supplier' ? '移除供给方身份' : '移除需求方身份',
    );
    return { ok: true };
  };

  const updateResellerMarkup = (markup: number): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('reseller')) {
      return { ok: false, error: '当前账户尚未开通代理 / Reseller 身份。' };
    }
    const markupRules = selectRules(state).reseller;
    if (
      !Number.isFinite(markup) ||
      markup < markupRules.markupMinPct ||
      markup > markupRules.markupMaxPct
    ) {
      const mt = ruleTexts(selectRules(state));
      return { ok: false, error: `加价比例需在 ${mt.resellerMarkupMin} – ${mt.resellerMarkupMax} 之间。` };
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, resellerMarkup: Math.round(markup * 100) / 100 } : u,
      ),
    }));
    pushAudit(currentUser.id, '更新代理费率', `加价比例 ${markup}%`);
    return { ok: true };
  };

  const notify: AppContextValue['notify'] = (input) => {
    setState((prev) => ({
      ...prev,
      notifications: [
        {
          ...input,
          id: uid('ntf'),
          createdAt: nowISO(),
          read: input.read ?? false,
        },
        ...prev.notifications,
      ],
    }));
  };

  const addResource = (resource: Resource) => {
    if (!currentUser?.roles.includes('supplier')) return;
    // 供给方上架的来源固定为平台，不能声称 paofu / apikey 等外部来源
    const ownListing: Resource = {
      ...resource,
      ownerId: currentUser.id,
      source: 'platform',
      sourceLabel: '平台自营 · 供给方上架',
      sourceUrl: '',
    };
    setState((prev) => ({ ...prev, resources: [ownListing, ...prev.resources] }));
    if (currentUser) {
      pushAudit(
        currentUser.id,
        '上架资源',
        `${resource.name} · ${resource.kind === 'api' ? 'API 额度' : '跑付号台'}`,
      );
    }
  };


  const formatQuoteSnapshot = (resource: Resource) =>
    resource.kind === 'api'
      ? String(resource.referenceRate ?? resource.quotes[0]?.amount ?? resource.sortPrice)
      : resource.quotes.map((q) => `${q.label}:${q.amount}`).join(' / ');

  const collectFavoriteUserIds = (prev: AppState, resourceId: string) => {
    const map = prev.userFavorites ?? {};
    return Object.entries(map)
      .filter(([, ids]) => Array.isArray(ids) && ids.includes(resourceId))
      .map(([userId]) => userId);
  };

  const appendMarketEvent = (
    prev: AppState,
    event: Omit<MarketEvent, 'id' | 'createdAt'> & { createdAt?: string },
  ): MarketEvent[] => {
    const next: MarketEvent = {
      id: uid('mev'),
      createdAt: event.createdAt ?? nowISO(),
      resourceId: event.resourceId,
      resourceName: event.resourceName,
      kind: event.kind,
      summary: event.summary,
      fromLabel: event.fromLabel,
      toLabel: event.toLabel,
      actorId: event.actorId,
    };
    return [next, ...(prev.marketEvents ?? [])].slice(0, 500);
  };

  const updateResource = (id: string, patch: Partial<Resource>): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('supplier')) {
      return { ok: false, error: '当前账户未开通供给方身份。' };
    }
    const target = state.resources.find((r) => r.id === id);
    if (!target) return { ok: false, error: '资源不存在。' };
    if (target.ownerId !== currentUser.id) return { ok: false, error: '您只能管理自己上架的资源。' };

    const actorId = currentUser.id;
    setState((prev) => {
      const before = prev.resources.find((r) => r.id === id);
      if (!before) return prev;
      const { source: _s, sourceLabel: _sl, sourceUrl: _su, ownerId: _o, id: _id, ...safePatch } = patch;
      const synced = isExternalSyncedResource(before);
      const updated: Resource = {
        ...before,
        ...safePatch,
        id: before.id,
        ownerId: before.ownerId,
        source: synced ? before.source : 'platform',
        sourceLabel: synced ? before.sourceLabel : before.sourceLabel || '平台自营 · 供给方上架',
        sourceUrl: synced ? before.sourceUrl : before.sourceUrl ?? '',
        updatedAt: nowISO(),
        updatedLabel: formatDate(nowISO()),
      };

      let marketEvents = prev.marketEvents ?? [];
      const notifications: Notification[] = [];
      const now = nowISO();

      const beforeQuotes = formatQuoteSnapshot(before);
      const afterQuotes = formatQuoteSnapshot(updated);
      if (beforeQuotes !== afterQuotes) {
        marketEvents = appendMarketEvent(prev, {
          resourceId: before.id,
          resourceName: before.name,
          kind: 'price',
          summary: `「${before.name}」报价已更新`,
          fromLabel: beforeQuotes,
          toLabel: afterQuotes,
          actorId,
          createdAt: now,
        });
        // refresh prev reference for chaining
        prev = { ...prev, marketEvents };
      }

      if (before.status !== updated.status) {
        marketEvents = appendMarketEvent(prev, {
          resourceId: before.id,
          resourceName: before.name,
          kind: 'status',
          summary: `「${before.name}」状态变更为${STATUS_LABEL[updated.status]}`,
          fromLabel: STATUS_LABEL[before.status],
          toLabel: STATUS_LABEL[updated.status],
          actorId,
          createdAt: now,
        });
        for (const userId of collectFavoriteUserIds(prev, before.id)) {
          if (userId === actorId) continue;
          notifications.push({
            id: uid('ntf'),
            userId,
            title: '收藏资源状态变化',
            body: `你收藏的「${before.name}」已从${STATUS_LABEL[before.status]}变为${STATUS_LABEL[updated.status]}。`,
            kind: 'system',
            createdAt: now,
            read: false,
            link: `/resources/${before.id}`,
          });
        }
      }

      return {
        ...prev,
        resources: prev.resources.map((r) => (r.id === id ? updated : r)),
        marketEvents,
        notifications: [...notifications, ...prev.notifications],
      };
    });
    pushAudit(currentUser.id, '更新资源', target.name);
    return { ok: true };
  };

  const removeResource = (id: string): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('supplier')) {
      return { ok: false, error: '当前账户未开通供给方身份。' };
    }
    const target = state.resources.find((r) => r.id === id);
    if (!target) return { ok: false, error: '资源不存在。' };
    if (target.ownerId !== currentUser.id) return { ok: false, error: '您只能删除自己上架的资源。' };
    setState((prev) => {
      const userFavorites = Object.fromEntries(
        Object.entries(prev.userFavorites ?? {}).map(([uid, ids]) => [
          uid,
          (ids ?? []).filter((f) => f !== id),
        ]),
      );
      const favorites = (prev.favorites ?? []).filter((f) => f !== id);
      return {
        ...prev,
        resources: prev.resources.filter((r) => r.id !== id),
        requests: prev.requests.filter((r) => r.resourceId !== id),
        favorites,
        userFavorites,
      };
    });
    pushAudit(currentUser.id, '删除资源', target.name);
    return { ok: true };
  };

  const toggleFavorite = (id: string) => {
    if (!currentUser) return false;
    const userId = currentUser.id;
    setState((prev) => {
      const current = prev.userFavorites?.[userId] ?? prev.favorites ?? [];
      const nextList = current.includes(id)
        ? current.filter((item) => item !== id)
        : [id, ...current];
      return {
        ...prev,
        favorites: nextList,
        userFavorites: {
          ...(prev.userFavorites ?? {}),
          [userId]: nextList,
        },
      };
    });
    return true;
  };

  const createRequest = (input: RequestInput): Result => {
    if (!currentUser) return { ok: false, error: '请先登录后再发起合作。' };
    if (!currentUser.roles.includes('demander')) {
      return { ok: false, error: '当前账户未开通需求方身份，请先在账户设置中开通。' };
    }
    if (currentUser.wallet && !isTrc20(currentUser.wallet)) {
      return { ok: false, error: '钱包地址无效，请先在账户设置中修正。' };
    }
    if (!input.quantity.trim()) return { ok: false, error: '请填写期望数量。' };
    if (!input.contact.trim()) return { ok: false, error: '请填写联系方式。' };
    const resource = state.resources.find((r) => r.id === input.resourceId);
    if (!resource) return { ok: false, error: '资源不存在或已下架。' };
    if (resource.status === 'paused' || resource.status === 'review') {
      return { ok: false, error: '该资源当前不可发起合作，请选择其他资源。' };
    }
    if (resource.ownerId === currentUser.id) {
      return { ok: false, error: '不能对自己上架的资源发起合作。' };
    }

    const request: CooperationRequest = {
      id: uid('req'),
      resourceId: resource.id,
      resourceName: resource.name,
      resourceKind: resource.kind,
      channel: resource.channel,
      buyerId: currentUser.id,
      buyerName: currentUser.name,
      supplierId: resource.ownerId || 'platform',
      supplierName: resource.ownerName || '平台认证供给方',
      quantity: input.quantity.trim(),
      targetPrice: input.targetPrice.trim(),
      contact: input.contact.trim(),
      note: input.note.trim(),
      status: 'pending',
      createdAt: nowISO(),
    };

    const notifications: Notification[] = [
      {
        id: uid('ntf'),
        userId: currentUser.id,
        title: '合作申请已提交',
        body: `您已对「${resource.name}」发起合作，等待供给方确认。`,
        kind: 'request',
        createdAt: nowISO(),
        read: false,
        link: '/account/requests',
      },
    ];
    if (resource.ownerId) {
      notifications.push({
        id: uid('ntf'),
        userId: resource.ownerId,
        title: '收到新的合作申请',
        body: `${currentUser.name} 对「${resource.name}」发起合作，数量 ${request.quantity}，请及时确认。`,
        kind: 'request',
        createdAt: nowISO(),
        read: false,
        link: '/account/requests',
      });
    }

    setState((prev) => ({
      ...prev,
      requests: [request, ...prev.requests],
      notifications: [...notifications, ...prev.notifications],
    }));
    pushAudit(currentUser.id, '发起合作', `${resource.name} · ${request.quantity}`);
    return { ok: true, id: request.id };
  };

  const respondRequest = (id: string, status: 'confirmed' | 'rejected'): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('supplier')) {
      return { ok: false, error: '当前账户未开通供给方身份。' };
    }
    const request = state.requests.find((r) => r.id === id);
    if (!request) return { ok: false, error: '合作申请不存在。' };
    if (request.supplierId !== currentUser.id) {
      return { ok: false, error: '只有资源供给方可以处理该申请。' };
    }
    if (request.status !== 'pending') return { ok: false, error: '该申请已经处理过。' };
    const label = status === 'confirmed' ? '已确认' : '已拒绝';
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === id ? { ...r, status, updatedAt: nowISO() } : r,
      ),
      notifications: [
        {
          id: uid('ntf'),
          userId: request.buyerId,
          title: `合作申请${label}`,
          body: `${currentUser.name} ${status === 'confirmed' ? '确认了' : '拒绝了'}您对「${request.resourceName}」的合作申请。`,
          kind: 'request',
          createdAt: nowISO(),
          read: false,
          link: '/account/requests',
        },
        ...prev.notifications,
      ],
    }));
    pushAudit(
      currentUser.id,
      '处理合作申请',
      `${request.resourceName} · ${status === 'confirmed' ? '已确认' : '已婉拒'}`,
    );
    return { ok: true };
  };

  const requestWithdrawal = (input: {
    amount: number;
    type: 'earnings' | 'referral';
    wallet: string;
  }): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('supplier')) {
      return { ok: false, error: '当前账户未开通供给方身份，无法申请结算提现。' };
    }
    const amount = round(Number(input.amount));
    if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: '请输入大于 0 的提现金额。' };
    if (!isTrc20(input.wallet.trim())) {
      return { ok: false, error: '请输入有效的 USDT TRC20 钱包地址（以 T 开头，共 34 位）。' };
    }
    const earnings = getEarningsSummary(state, currentUser.id);
    const referral = getReferralSummary(state, currentUser.id);
    const available = input.type === 'earnings' ? earnings.available : referral.available;
    if (amount > available + 1e-6) {
      return {
        ok: false,
        error: `可提现金额不足，当前可提现 ${available.toFixed(2)} USDT。`,
      };
    }
    const withdrawal: Withdrawal = {
      id: uid('wd'),
      userId: currentUser.id,
      type: input.type,
      amount,
      wallet: input.wallet.trim(),
      status: 'processing',
      createdAt: nowISO(),
      reference: `WD-${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
    };
    const notifications: Notification[] = [
      {
        id: uid('ntf'),
        userId: currentUser.id,
        title: '提现申请已提交',
        body: `您申请提现 ${amount.toFixed(2)} USDT，${
          amount <= selectRules(state).settlement.autoLimitUsdt
            ? '预计自动处理'
            : `预计 ${ruleTexts(selectRules(state)).settlementManualHours} 小时内人工处理`
        }，到账后将通过通知中心告知。`,
        kind: 'settlement',
        createdAt: nowISO(),
        read: false,
        link: '/account/earnings',
      },
    ];
    if (input.type === 'referral') {
      notifications.unshift({
        id: uid('ntf'),
        userId: currentUser.id,
        title: '推荐奖励提现已提交',
        body: `推荐奖励 ${amount.toFixed(2)} USDT 已申请提现，将支付至您的 USDT TRC20 钱包。`,
        kind: 'referral',
        createdAt: nowISO(),
        read: false,
        link: '/account/referrals',
      });
    }
    setState((prev) => ({
      ...prev,
      withdrawals: [withdrawal, ...prev.withdrawals],
      notifications: [...notifications, ...prev.notifications],
    }));
    pushAudit(
      currentUser.id,
      '提交提现申请',
      `${amount.toFixed(2)} USDT · ${input.type === 'earnings' ? '收益提现' : '推荐奖励'}`,
    );
    return { ok: true, id: withdrawal.id };
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  };

  const markAllNotificationsRead = () => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.userId === currentUser.id ? { ...n, read: true } : n,
      ),
    }));
  };

  const applyAgent = (input: { siteName: string; telegram: string; note: string }): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('supplier')) {
      return { ok: false, error: '申请成为代理前，请先开通供给方身份。' };
    }
    if (!input.siteName.trim()) return { ok: false, error: '请填写希望使用的站点名称。' };
    if (!/^@?[A-Za-z0-9_]{4,32}$/.test(input.telegram.trim())) {
      return { ok: false, error: '请填写有效的 Telegram 用户名。' };
    }
    const supply = getEarningsSummary(state, currentUser.id);
    if (supply.total < selectRules(state).reseller.thresholdUsdt) {
      return {
        ok: false,
        error: `累计供货收益达到 ${ruleTexts(selectRules(state)).resellerThreshold} USDT 后才可申请，当前为 ${supply.total.toFixed(2)} USDT。`,
      };
    }
    const existing = state.agentApplications.find(
      (a) => a.userId === currentUser.id && a.status === 'pending',
    );
    if (existing) return { ok: false, error: '您已有一条待审核的代理申请。' };

    const application: AgentApplication = {
      id: uid('agent'),
      userId: currentUser.id,
      siteName: input.siteName.trim(),
      telegram: input.telegram.trim().startsWith('@')
        ? input.telegram.trim()
        : `@${input.telegram.trim()}`,
      note: input.note.trim(),
      status: 'pending',
      createdAt: nowISO(),
    };
    setState((prev) => ({
      ...prev,
      agentApplications: [application, ...prev.agentApplications],
      users: prev.users.map((u) =>
        u.id === currentUser.id ? { ...u, agentStatus: 'pending' } : u,
      ),
      notifications: [
        {
          id: uid('ntf'),
          userId: currentUser.id,
          title: '代理申请已提交',
          body: '平台将在 1 个工作日内完成审核，审核结果会通过通知中心告知。',
          kind: 'system',
          createdAt: nowISO(),
          read: false,
          link: '/account/settings',
        },
        ...prev.notifications,
      ],
    }));
    pushAudit(currentUser.id, '提交代理申请', `${input.siteName.trim()} · 等待审核`);
    return { ok: true, id: application.id };
  };

  const adminUpdateUserRoles = (userId: string, roles: UserRole[]): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以调整用户角色。' };
    }
    const target = state.users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: '用户不存在。' };
    const nextRoles = Array.from(new Set(roles)).filter(
      (role): role is UserRole =>
        role === 'supplier' || role === 'demander' || role === 'reseller' || role === 'admin',
    );
    if (nextRoles.length === 0) return { ok: false, error: '用户至少需要保留一个角色。' };
    if (target.id === currentUser.id && !nextRoles.includes('admin')) {
      return { ok: false, error: '不能移除自己的管理员身份，以免无法继续管理平台。' };
    }
    const adminCount = state.users.filter((u) => u.roles.includes('admin')).length;
    if (
      target.roles.includes('admin') &&
      !nextRoles.includes('admin') &&
      adminCount <= 1
    ) {
      return { ok: false, error: '平台至少需要保留一个管理员账户。' };
    }
    const nextAgentStatus: User['agentStatus'] = nextRoles.includes('reseller')
      ? 'approved'
      : target.agentStatus === 'approved'
        ? 'none'
        : target.agentStatus;
    const roleLabels = nextRoles.map((role) => USER_ROLE_LABEL[role]).join('、');
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === target.id
          ? {
              ...u,
              roles: nextRoles,
              agentStatus: nextAgentStatus,
              resellerMarkup: nextRoles.includes('reseller') ? u.resellerMarkup ?? 10 : undefined,
            }
          : u,
      ),
      notifications: [
        {
          id: uid('ntf'),
          userId: target.id,
          title: '账户角色已更新',
          body: `管理员已将你的账户身份调整为：${roleLabels}。可在账户设置中查看权限。`,
          kind: 'system',
          createdAt: nowISO(),
          read: false,
          link: '/account/settings',
        },
        ...prev.notifications,
      ],
    }));
    pushAudit(
      currentUser.id,
      '调整用户角色',
      `${target.name}：${roleLabels}`,
    );
    return { ok: true };
  };

  const adminSetUserStatus = (userId: string, status: User['status']): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以启用或停用账户。' };
    }
    const target = state.users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: '用户不存在。' };
    if (target.id === currentUser.id && status === 'disabled') {
      return { ok: false, error: '不能停用当前登录的管理员账户。' };
    }
    if (target.status === status) return { ok: true };
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === target.id ? { ...u, status } : u)),
      notifications: [
        {
          id: uid('ntf'),
          userId: target.id,
          title: status === 'disabled' ? '账户已被停用' : '账户已恢复使用',
          body:
            status === 'disabled'
              ? '你的账户已被平台停用，如有疑问请联系管理员。'
              : '你的账户已恢复使用，可以继续登录并管理资源与合作。',
          kind: 'system',
          createdAt: nowISO(),
          read: false,
          link: undefined,
        },
        ...prev.notifications,
      ],
    }));
    pushAudit(
      currentUser.id,
      status === 'disabled' ? '停用用户' : '启用用户',
      target.name,
    );
    return { ok: true };
  };

  const adminModerateResource = (
    resourceId: string,
    action: 'approve' | 'reject' | 'takedown' | 'restore',
  ): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以审核或下架资源。' };
    }
    const target = state.resources.find((r) => r.id === resourceId);
    if (!target) return { ok: false, error: '资源不存在。' };
    const liveStatus: Resource['status'] = target.kind === 'station' ? 'collecting' : 'open';
    let nextStatus: Resource['status'];
    let actionLabel: string;
    let notifyTitle: string;
    let notifyBody: string;
    if (action === 'approve') {
      if (target.status !== 'review') return { ok: false, error: '该资源当前不在审核中。' };
      nextStatus = liveStatus;
      actionLabel = '通过资源审核';
      notifyTitle = '资源审核已通过';
      notifyBody = `「${target.name}」已通过平台审核，现已上架展示。`;
    } else if (action === 'reject') {
      if (target.status !== 'review') return { ok: false, error: '该资源当前不在审核中。' };
      nextStatus = 'paused';
      actionLabel = '驳回资源审核';
      notifyTitle = '资源审核未通过';
      notifyBody = `「${target.name}」未通过审核，已暂停展示。请检查资料后重新提交。`;
    } else if (action === 'takedown') {
      if (target.status === 'paused') return { ok: false, error: '该资源已处于暂停状态。' };
      nextStatus = 'paused';
      actionLabel = '下架资源';
      notifyTitle = '资源已被平台下架';
      notifyBody = `「${target.name}」已被平台下架并暂停展示，如有疑问请联系管理员。`;
    } else {
      if (target.status !== 'paused') return { ok: false, error: '只有已暂停的资源可以恢复上架。' };
      nextStatus = liveStatus;
      actionLabel = '恢复资源上架';
      notifyTitle = '资源已恢复上架';
      notifyBody = `「${target.name}」已恢复上架展示。`;
    }
    const now = nowISO();
    const actorId = currentUser.id;
    setState((prev) => {
      const notifications: Notification[] = [];
      if (target.ownerId) {
        notifications.push({
          id: uid('ntf'),
          userId: target.ownerId,
          title: notifyTitle,
          body: notifyBody,
          kind: 'system',
          createdAt: now,
          read: false,
          link: '/account/resources',
        });
      }

      let marketEvents = prev.marketEvents ?? [];
      if (target.status !== nextStatus) {
        marketEvents = appendMarketEvent(prev, {
          resourceId: target.id,
          resourceName: target.name,
          kind: 'status',
          summary: `「${target.name}」状态变更为${STATUS_LABEL[nextStatus]}`,
          fromLabel: STATUS_LABEL[target.status],
          toLabel: STATUS_LABEL[nextStatus],
          actorId,
          createdAt: now,
        });
        for (const userId of collectFavoriteUserIds(prev, target.id)) {
          if (userId === actorId || userId === target.ownerId) continue;
          notifications.push({
            id: uid('ntf'),
            userId,
            title: '收藏资源状态变化',
            body: `你收藏的「${target.name}」已从${STATUS_LABEL[target.status]}变为${STATUS_LABEL[nextStatus]}。`,
            kind: 'system',
            createdAt: now,
            read: false,
            link: `/resources/${target.id}`,
          });
        }
      }

      return {
        ...prev,
        resources: prev.resources.map((r) =>
          r.id === target.id
            ? { ...r, status: nextStatus, updatedAt: now, updatedLabel: formatDate(now) }
            : r,
        ),
        marketEvents,
        notifications: [...notifications, ...prev.notifications],
      };
    });
    pushAudit(currentUser.id, actionLabel, `${target.name} · ${target.kind === 'api' ? 'API 额度' : '跑付号台'}`);
    return { ok: true };
  };

  const buildPlatformResource = (
    input: AdminPlatformResourceInput & { id?: string },
    existing?: Resource,
  ): Resource => {
    const now = nowISO();
    const kind = input.kind;
    const quotes = input.quotes.filter((q) => Number.isFinite(q.amount) && q.amount > 0);
    const sortPrice = Math.min(...quotes.map((q) => q.amount));
    const channel = input.channel.trim();
    const name = input.name.trim();
    const channelKey =
      kind === 'api'
        ? (input.channelKey || existing?.channelKey || name).trim().toLowerCase().replace(/\s+/g, '-')
        : undefined;
    const category: ResourceCategory =
      kind === 'api' ? input.category || existing?.category || 'api' : 'station';
    const referenceRate =
      kind === 'api' ? input.referenceRate ?? quotes[0]?.amount ?? existing?.referenceRate : undefined;
    return {
      id: existing?.id || input.id || uid(kind === 'api' ? 'plat_api' : 'plat_st'),
      kind,
      source: 'platform',
      sourceLabel: '平台自有',
      sourceUrl: '',
      name,
      subtitle:
        input.subtitle?.trim() ||
        (kind === 'api' ? '平台自有 · API 费率' : `${channel} 号台 · 平台自有`),
      provider: input.provider?.trim() || (kind === 'api' ? name : '平台自有号台'),
      channel,
      channelCode: channel.toLowerCase(),
      channelKey,
      category,
      quotes,
      sortPrice,
      priceUnit: kind === 'api' ? 'USDT / $1 用量' : '/ 刀',
      status: input.status,
      settle: input.settle.trim() || (kind === 'api' ? 'T+1 对账 · USDT TRC20' : '随时结算'),
      types: input.types?.length ? input.types : kind === 'api' ? ['API 额度'] : ['Coding', '蒸馏'],
      models: input.models?.length ? input.models : ['全模型'],
      packages: input.packages?.length ? input.packages : kind === 'api' ? [name] : ['全部套餐'],
      description: input.description.trim(),
      updatedAt: now,
      updatedLabel: formatDate(now),
      icon: input.icon || existing?.icon || CHANNEL_ICON[channel] || '/assets/platforms/openai.svg',
      minQuote: kind === 'api' ? input.minQuote : undefined,
      maxQuote: kind === 'api' ? input.maxQuote : undefined,
      referenceRate,
      platformUrl: kind === 'station' ? input.platformUrl?.trim() || undefined : undefined,
      officialUrl: kind === 'api' ? input.officialUrl?.trim() || undefined : undefined,
      ownerId: PLATFORM_OWNER_ID,
      ownerName: '平台',
      tags:
        kind === 'api'
          ? ['平台自有', channel, 'USDT 结算']
          : ['平台自有', channel, input.settle.trim() || '随时结算'],
      views: existing?.views ?? 0,
      favoriteCount: existing?.favoriteCount ?? 0,
      createdAt: existing?.createdAt || now,
    };
  };

  const adminUpsertPlatformResource = (
    input: AdminPlatformResourceInput & { id?: string },
  ): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以维护平台自有数据。' };
    }
    const name = input.name?.trim() || '';
    if (name.length < 2) return { ok: false, error: '名称至少需要 2 个字符。' };
    const channel = input.channel?.trim() || '';
    if (!channel) return { ok: false, error: '请选择或填写渠道。' };
    const quotes = (input.quotes || []).filter((q) => Number.isFinite(q.amount) && q.amount > 0);
    if (quotes.length === 0) return { ok: false, error: '请填写有效的报价或费率。' };
    if (!input.description?.trim()) return { ok: false, error: '请填写说明。' };
    if (!['collecting', 'open', 'review', 'paused'].includes(input.status)) {
      return { ok: false, error: '资源状态无效。' };
    }
    if (input.kind === 'api') {
      const rate = input.referenceRate ?? quotes[0]?.amount;
      if (!Number.isFinite(rate) || (rate as number) <= 0) {
        return { ok: false, error: '请填写有效的 API 参考费率。' };
      }
      if (
        input.minQuote != null &&
        input.maxQuote != null &&
        Number(input.minQuote) > Number(input.maxQuote)
      ) {
        return { ok: false, error: '最低报价不能高于最高报价。' };
      }
    }

    const existing = input.id ? state.resources.find((r) => r.id === input.id) : undefined;
    if (input.id) {
      if (!existing) return { ok: false, error: '平台自有资源不存在。' };
      if (!isAdminPlatformResource(existing)) {
        return { ok: false, error: '只能编辑平台自有数据，同步数据请走外部同步。' };
      }
    }

    const resource = buildPlatformResource({ ...input, quotes }, existing);

    if (input.kind === 'api' && resource.channelKey) {
      const dup = state.resources.find(
        (r) =>
          r.kind === 'api' &&
          r.channelKey === resource.channelKey &&
          r.id !== resource.id &&
          isAdminPlatformResource(r),
      );
      if (dup) return { ok: false, error: `已存在相同 channelKey 的平台自有 API 费率：${dup.name}` };
    }

    setState((prev) => {
      const idx = prev.resources.findIndex((r) => r.id === resource.id);
      const resources =
        idx >= 0
          ? prev.resources.map((r) => (r.id === resource.id ? resource : r))
          : [resource, ...prev.resources];
      return { ...prev, resources };
    });
    pushAudit(
      currentUser.id,
      existing ? '编辑平台自有资源' : '新增平台自有资源',
      `${resource.name} · ${resource.kind === 'api' ? 'API 费率' : '号台'}`,
    );
    return { ok: true, id: resource.id };
  };

  const adminDeletePlatformResource = (resourceId: string): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以删除平台自有数据。' };
    }
    const target = state.resources.find((r) => r.id === resourceId);
    if (!target) return { ok: false, error: '资源不存在。' };
    if (!isAdminPlatformResource(target)) {
      return { ok: false, error: '只能删除平台自有数据，不能删除同步或供给方资源。' };
    }
    setState((prev) => {
      const userFavorites = Object.fromEntries(
        Object.entries(prev.userFavorites ?? {}).map(([uid, ids]) => [
          uid,
          (ids ?? []).filter((f) => f !== resourceId),
        ]),
      );
      return {
        ...prev,
        resources: prev.resources.filter((r) => r.id !== resourceId),
        requests: prev.requests.filter((r) => r.resourceId !== resourceId),
        favorites: (prev.favorites ?? []).filter((f) => f !== resourceId),
        userFavorites,
      };
    });
    pushAudit(
      currentUser.id,
      '删除平台自有资源',
      `${target.name} · ${target.kind === 'api' ? 'API 费率' : '号台'}`,
    );
    return { ok: true };
  };

  /** 仅刷新 paofu / apikey 同步目录；保留全部平台自有与供给方上架数据 */
  const adminSyncExternalCatalog = (): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以同步外部目录。' };
    }
    const catalog = BASE_RESOURCES.filter(isExternalSyncedResource);
    const catalogIds = new Set(catalog.map((r) => r.id));
    setState((prev) => {
      const kept = prev.resources.filter((r) => !isExternalSyncedResource(r));
      const existingExt = new Map(
        prev.resources.filter(isExternalSyncedResource).map((r) => [r.id, r]),
      );
      const mergedExt = catalog.map((item) => {
        const prevItem = existingExt.get(item.id);
        if (!prevItem) return { ...item };
        // 保留运营侧可能改过的展示状态，其余字段按目录刷新
        return {
          ...item,
          status: prevItem.status,
          views: prevItem.views ?? item.views,
          favoriteCount: prevItem.favoriteCount ?? item.favoriteCount,
          ownerId: prevItem.ownerId ?? item.ownerId,
          ownerName: prevItem.ownerName ?? item.ownerName,
        };
      });
      // 丢弃目录中已不存在的同步项，但绝不碰 kept（平台自有 + 供给方）
      void catalogIds;
      return { ...prev, resources: [...kept, ...mergedExt] };
    });
    pushAudit(currentUser.id, '同步外部目录', `刷新 ${catalog.length} 条 paofu/apikey 数据，平台自有未改动`);
    return { ok: true };
  };

  const adminProcessWithdrawal = (withdrawalId: string, decision: 'approve' | 'reject'): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以处理提现申请。' };
    }
    const target = state.withdrawals.find((w) => w.id === withdrawalId);
    if (!target) return { ok: false, error: '提现记录不存在。' };
    if (target.status !== 'processing') return { ok: false, error: '该提现申请已经处理。' };
    const status: Withdrawal['status'] = decision === 'approve' ? 'completed' : 'rejected';
    const now = nowISO();
    setState((prev) => ({
      ...prev,
      withdrawals: prev.withdrawals.map((w) =>
        w.id === target.id ? { ...w, status, processedAt: now } : w,
      ),
      notifications: [
        {
          id: uid('ntf'),
          userId: target.userId,
          title: decision === 'approve' ? '提现已到账' : '提现申请已驳回',
          body:
            decision === 'approve'
              ? `你的 ${target.amount.toFixed(2)} USDT 提现已处理完成，请确认钱包到账情况。`
              : `你的 ${target.amount.toFixed(2)} USDT 提现申请被驳回，金额已退回可提现余额。`,
          kind: 'settlement',
          createdAt: now,
          read: false,
          link: target.type === 'earnings' ? '/account/earnings' : '/account/referrals',
        },
        ...prev.notifications,
      ],
    }));
    pushAudit(
      currentUser.id,
      decision === 'approve' ? '通过提现申请' : '驳回提现申请',
      `${target.amount.toFixed(2)} USDT · ${target.reference}`,
    );
    return { ok: true };
  };

  const adminProcessAgentApplication = (
    applicationId: string,
    decision: 'approve' | 'reject',
  ): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以处理代理申请。' };
    }
    const application = state.agentApplications.find((a) => a.id === applicationId);
    if (!application) return { ok: false, error: '代理申请不存在。' };
    if (application.status !== 'pending') return { ok: false, error: '该代理申请已经处理。' };
    const status: AgentApplication['status'] = decision === 'approve' ? 'approved' : 'rejected';
    const now = nowISO();
    setState((prev) => ({
      ...prev,
      agentApplications: prev.agentApplications.map((a) =>
        a.id === application.id ? { ...a, status } : a,
      ),
      users: prev.users.map((u) => {
        if (u.id !== application.userId) return u;
        if (decision === 'approve') {
          return {
            ...u,
            roles: u.roles.includes('reseller') ? u.roles : [...u.roles, 'reseller'],
            agentStatus: 'approved',
            resellerMarkup: u.resellerMarkup ?? 10,
          };
        }
        return { ...u, agentStatus: 'none' };
      }),
      notifications: [
        {
          id: uid('ntf'),
          userId: application.userId,
          title: decision === 'approve' ? '代理申请已通过' : '代理申请未通过',
          body:
            decision === 'approve'
              ? '平台已通过你的代理申请，专属站点已开通，可前往代理计划页管理费率与客户。'
              : '很遗憾，本次代理申请未通过审核，你可以完善资料后再次申请。',
          kind: 'system',
          createdAt: now,
          read: false,
          link: '/reseller',
        },
        ...prev.notifications,
      ],
    }));
    pushAudit(
      currentUser.id,
      decision === 'approve' ? '通过代理申请' : '驳回代理申请',
      `${application.siteName} · ${application.telegram}`,
    );
    return { ok: true };
  };

  const adminCreateUser = (input: AdminCreateUserInput): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以新增用户。' };
    }
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    const phone = input.phone.trim();
    const password = input.password;
    const telegram = input.telegram.trim();
    const wallet = input.wallet.trim();
    const roles = sanitizeRoles(input.roles);
    if (name.length < 2) return { ok: false, error: '昵称至少需要 2 个字符。' };
    if (!email && !phone) return { ok: false, error: '邮箱和手机号至少填写一项。' };
    if (email && !isEmail(email)) return { ok: false, error: '邮箱格式不正确。' };
    if (phone && !isPhone(phone)) return { ok: false, error: '手机号格式不正确。' };
    if (password.length < 6) return { ok: false, error: '初始密码至少需要 6 位。' };
    if (roles.length === 0) return { ok: false, error: '请至少为用户分配一个角色。' };
    if (telegram && !isValidTelegram(telegram)) {
      return { ok: false, error: 'Telegram 用户名格式不正确。' };
    }
    if (wallet && !isTrc20(wallet)) {
      return { ok: false, error: '钱包地址应为以 T 开头、共 34 位的 TRC20 地址。' };
    }
    if (
      state.users.some(
        (u) =>
          (email && u.email.toLowerCase() === email) ||
          (phone && u.phone === phone),
      )
    ) {
      return { ok: false, error: '该邮箱或手机号已被其他账户使用。' };
    }
    let inviteCode = inviteCodeFromName(name);
    let guard = 0;
    while (
      state.users.some((u) => u.inviteCode.toUpperCase() === inviteCode.toUpperCase()) &&
      guard < 20
    ) {
      inviteCode = inviteCodeFromName(name);
      guard += 1;
    }
    const now = nowISO();
    const user: User = {
      id: uid('u'),
      name,
      email,
      phone,
      password,
      telegram: telegram && !telegram.startsWith('@') ? `@${telegram}` : telegram,
      wallet,
      inviteCode,
      createdAt: now,
      roles,
      status: input.status,
      agentStatus: roles.includes('reseller') ? 'approved' : 'none',
      twoFactorEnabled: false,
      resellerMarkup: roles.includes('reseller') ? 10 : undefined,
    };
    const notification: Notification = {
      id: uid('ntf'),
      userId: user.id,
      title: '账户已创建',
      body: `管理员已为你创建 APIFLOW 账户，角色：${roles
        .map((role) => USER_ROLE_LABEL[role])
        .join('、')}。可使用邮箱或手机号登录。`,
      kind: 'system',
      createdAt: now,
      read: false,
      link: '/account/settings',
    };
    setState((prev) => ({
      ...prev,
      users: [...prev.users, user],
      notifications: [notification, ...prev.notifications],
    }));
    pushAudit(
      currentUser.id,
      '创建用户',
      `${name} · ${roles.map((role) => USER_ROLE_LABEL[role]).join('、')}`,
    );
    return { ok: true, id: user.id };
  };

  const adminUpdateUser = (userId: string, input: AdminUpdateUserInput): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以编辑用户。' };
    }
    const target = state.users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: '用户不存在。' };
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    const phone = input.phone.trim();
    const telegramRaw = input.telegram.trim();
    const telegram = telegramRaw && !telegramRaw.startsWith('@') ? `@${telegramRaw}` : telegramRaw;
    const wallet = input.wallet.trim();
    const roles = sanitizeRoles(input.roles);
    if (name.length < 2) return { ok: false, error: '昵称至少需要 2 个字符。' };
    if (!email && !phone) return { ok: false, error: '邮箱和手机号至少保留一项。' };
    if (email && !isEmail(email)) return { ok: false, error: '邮箱格式不正确。' };
    if (phone && !isPhone(phone)) return { ok: false, error: '手机号格式不正确。' };
    if (roles.length === 0) return { ok: false, error: '用户至少需要保留一个角色。' };
    if (telegram && !isValidTelegram(telegram)) {
      return { ok: false, error: 'Telegram 用户名格式不正确。' };
    }
    if (wallet && !isTrc20(wallet)) {
      return { ok: false, error: '钱包地址应为以 T 开头、共 34 位的 TRC20 地址。' };
    }
    if (
      state.users.some(
        (u) =>
          u.id !== target.id &&
          ((email && u.email.toLowerCase() === email) || (phone && u.phone === phone)),
      )
    ) {
      return { ok: false, error: '该邮箱或手机号已被其他账户使用。' };
    }
    if (target.id === currentUser.id && !roles.includes('admin')) {
      return { ok: false, error: '不能移除自己的管理员身份，以免无法继续管理平台。' };
    }
    if (target.id === currentUser.id && input.status === 'disabled') {
      return { ok: false, error: '不能停用当前登录的管理员账户。' };
    }
    const adminCount = state.users.filter((u) => u.roles.includes('admin')).length;
    if (target.roles.includes('admin') && !roles.includes('admin') && adminCount <= 1) {
      return { ok: false, error: '平台至少需要保留一个管理员账户。' };
    }
    let password = target.password;
    if (input.password !== undefined && input.password.trim() !== '') {
      if (input.password.length < 6) return { ok: false, error: '新密码至少需要 6 位。' };
      password = input.password;
    }
    let resellerMarkup: number | undefined;
    if (roles.includes('reseller')) {
      resellerMarkup = input.resellerMarkup ?? target.resellerMarkup ?? 10;
      const adminMarkupRules = selectRules(state).reseller;
      if (
        !Number.isFinite(resellerMarkup) ||
        resellerMarkup < adminMarkupRules.markupMinPct ||
        resellerMarkup > adminMarkupRules.markupMaxPct
      ) {
        const mt = ruleTexts(selectRules(state));
        return { ok: false, error: `代理加价比例需在 ${mt.resellerMarkupMin} – ${mt.resellerMarkupMax} 之间。` };
      }
      resellerMarkup = Math.round(resellerMarkup * 100) / 100;
    }
    const nextAgentStatus: User['agentStatus'] = roles.includes('reseller')
      ? 'approved'
      : target.agentStatus === 'approved'
        ? 'none'
        : target.agentStatus;
    const rolesChanged =
      roles.length !== target.roles.length ||
      roles.some((role) => !target.roles.includes(role));
    const statusChanged = input.status !== target.status;
    const nextUser: User = {
      ...target,
      name,
      email,
      phone,
      telegram,
      wallet,
      roles,
      status: input.status,
      password,
      agentStatus: nextAgentStatus,
      resellerMarkup,
    };
    const notifications: Notification[] = [];
    if (rolesChanged || statusChanged) {
      notifications.push({
        id: uid('ntf'),
        userId: target.id,
        title: '账户信息已更新',
        body: `管理员已更新你的账户${
          rolesChanged
            ? `角色为：${roles.map((role) => USER_ROLE_LABEL[role]).join('、')}`
            : input.status === 'active'
              ? '已恢复正常使用'
              : '已停用，请联系管理员'
        }。`,
        kind: 'system',
        createdAt: nowISO(),
        read: false,
        link: '/account/settings',
      });
    }
    const changeParts: string[] = [];
    if (target.name !== name) changeParts.push(`昵称：${target.name} → ${name}`);
    if (target.email !== email || target.phone !== phone) changeParts.push('联系方式已更新');
    if (rolesChanged) {
      changeParts.push(`角色：${roles.map((role) => USER_ROLE_LABEL[role]).join('、')}`);
    }
    if (statusChanged) changeParts.push(`状态：${input.status === 'active' ? '正常' : '已停用'}`);
    if (input.password !== undefined && input.password.trim() !== '') changeParts.push('重置登录密码');
    if (target.telegram !== telegram || target.wallet !== wallet) changeParts.push('绑定信息已更新');
    if (roles.includes('reseller') && target.resellerMarkup !== resellerMarkup) {
      changeParts.push(`代理加价 ${resellerMarkup}%`);
    }
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === target.id ? nextUser : u)),
      notifications: [...notifications, ...prev.notifications],
    }));
    pushAudit(
      currentUser.id,
      '编辑用户',
      `${target.name} · ${changeParts.length > 0 ? changeParts.join('；') : '资料已保存'}`,
    );
    return { ok: true };
  };

  const adminDeleteUser = (userId: string): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以删除用户。' };
    }
    const target = state.users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: '用户不存在。' };
    if (target.id === currentUser.id) {
      return { ok: false, error: '不能删除当前登录的管理员账户。' };
    }
    const adminCount = state.users.filter((u) => u.roles.includes('admin')).length;
    if (target.roles.includes('admin') && adminCount <= 1) {
      return { ok: false, error: '平台至少需要保留一个管理员账户。' };
    }
    const removedResourceIds = new Set(
      state.resources.filter((r) => r.ownerId === target.id).map((r) => r.id),
    );
    setState((prev) => ({
      ...prev,
      users: prev.users
        .filter((u) => u.id !== target.id)
        .map((u) => (u.referredBy === target.id ? { ...u, referredBy: undefined } : u)),
      resources: prev.resources.filter((r) => r.ownerId !== target.id),
      requests: prev.requests.filter(
        (r) =>
          r.buyerId !== target.id &&
          r.supplierId !== target.id &&
          !removedResourceIds.has(r.resourceId),
      ),
      usage: prev.usage.filter((u) => u.ownerId !== target.id),
      withdrawals: prev.withdrawals.filter((w) => w.userId !== target.id),
      referrals: prev.referrals.filter(
        (r) => r.referrerId !== target.id && r.inviteeId !== target.id,
      ),
      notifications: prev.notifications.filter((n) => n.userId !== target.id),
      agentApplications: prev.agentApplications.filter((a) => a.userId !== target.id),
      favorites: (prev.favorites ?? []).filter((id) => !removedResourceIds.has(id)),
      userFavorites: Object.fromEntries(
        Object.entries(prev.userFavorites ?? {})
          .filter(([uid]) => uid !== target.id)
          .map(([uid, ids]) => [uid, (ids ?? []).filter((id) => !removedResourceIds.has(id))]),
      ),
    }));
    pushAudit(
      currentUser.id,
      '删除用户',
      `${target.name} · ${target.email || target.phone || target.id}`,
    );
    return { ok: true };
  };


  const upsertRatingTag = (input: { id?: string; label: string; meaning: string }): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以维护评级标签。' };
    }
    const label = input.label.trim();
    const meaning = input.meaning.trim();
    if (label.length < 1) return { ok: false, error: '请填写标签名称。' };
    if (meaning.length < 2) return { ok: false, error: '请写明该标签的含义。' };
    const now = nowISO();
    if (input.id) {
      const existing = state.ratingTags.find((t) => t.id === input.id);
      if (!existing) return { ok: false, error: '评级标签不存在。' };
      const duplicate = state.ratingTags.some(
        (t) => t.id !== input.id && t.label.toLowerCase() === label.toLowerCase(),
      );
      if (duplicate) return { ok: false, error: '已存在同名评级标签。' };
      setState((prev) => ({
        ...prev,
        ratingTags: prev.ratingTags.map((t) =>
          t.id === input.id ? { ...t, label, meaning, updatedAt: now } : t,
        ),
      }));
      pushAudit(currentUser.id, '更新评级标签', label);
      return { ok: true, id: input.id };
    }
    const duplicate = state.ratingTags.some((t) => t.label.toLowerCase() === label.toLowerCase());
    if (duplicate) return { ok: false, error: '已存在同名评级标签。' };
    const tag: RatingTag = { id: uid('rtag'), label, meaning, createdAt: now };
    setState((prev) => ({
      ...prev,
      ratingTags: [tag, ...(prev.ratingTags ?? [])],
    }));
    pushAudit(currentUser.id, '新增评级标签', label);
    return { ok: true, id: tag.id };
  };

  const deleteRatingTag = (id: string): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以删除评级标签。' };
    }
    const target = state.ratingTags.find((t) => t.id === id);
    if (!target) return { ok: false, error: '评级标签不存在。' };
    setState((prev) => ({
      ...prev,
      ratingTags: prev.ratingTags.filter((t) => t.id !== id),
      resources: prev.resources.map((r) => ({
        ...r,
        ratingTagIds: (r.ratingTagIds ?? []).filter((tagId) => tagId !== id),
      })),
    }));
    pushAudit(currentUser.id, '删除评级标签', target.label);
    return { ok: true };
  };

  const setResourceRatingTags = (resourceId: string, ratingTagIds: string[]): Result => {
    if (!currentUser) return { ok: false, error: '请先登录。' };
    if (!currentUser.roles.includes('admin')) {
      return { ok: false, error: '只有管理员可以为资源分配评级标签。' };
    }
    const target = state.resources.find((r) => r.id === resourceId);
    if (!target) return { ok: false, error: '资源不存在。' };
    const validIds = new Set((state.ratingTags ?? []).map((t) => t.id));
    const nextIds = Array.from(new Set(ratingTagIds.filter((id) => validIds.has(id))));
    setState((prev) => ({
      ...prev,
      resources: prev.resources.map((r) =>
        r.id === resourceId ? { ...r, ratingTagIds: nextIds } : r,
      ),
    }));
    pushAudit(
      currentUser.id,
      '分配评级标签',
      `${target.name} · ${nextIds.length} 个标签`,
    );
    return { ok: true };
  };

  const resetDemo = () => {
    const fresh = normalizeAppState(createSeedState());
    setState(fresh);
  };

  const value: AppContextValue = {
    state,
    currentUser,
    login,
    loginDemo,
    register,
    logout,
    serverReady,
    authConfig,
    updateProfile,
    changePassword,
    setTwoFactorEnabled,
    activateSelfRole,
    deactivateSelfRole,
    updateResellerMarkup,
    notify,
    addResource,
    updateResource,
    removeResource,
    toggleFavorite,
    createRequest,
    respondRequest,
    requestWithdrawal,
    markNotificationRead,
    markAllNotificationsRead,
    applyAgent,
    adminUpdateUserRoles,
    adminSetUserStatus,
    adminCreateUser,
    adminUpdateUser,
    adminDeleteUser,
    adminModerateResource,
    adminUpsertPlatformResource,
    adminDeletePlatformResource,
    adminSyncExternalCatalog,
    adminProcessWithdrawal,
    adminProcessAgentApplication,
    upsertRatingTag,
    deleteRatingTag,
    setResourceRatingTags,
    resetDemo,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
