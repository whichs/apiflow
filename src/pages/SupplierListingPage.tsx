import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Info,
  KeyRound,
  Layers3,
  LockKeyhole,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  API_CHANNELS,
  CATEGORY_LABEL,
  CHANNEL_ICON,
  type Resource,
  type ResourceStatus,
} from '../data/resources';
import {
  cn,
  formatDate,
  formatRate,
  isTrc20,
  nowISO,
  uid,
} from '../lib/format';
import { useApp } from '../lib/store';
import { PlatformIcon } from '../components/PlatformIcon';
import { useToast } from '../components/Toast';

type Kind = 'station' | 'api';

const STATION_CHANNELS = ['Claude', 'Gemini', 'OpenAI', 'Grok', 'Kimi', 'GLM'];
const STATION_SETTLE_OPTIONS = ['随时结算', 'T+1 结算', '每周结算'];
const API_SETTLE_OPTIONS = ['T+1 对账 · USDT TRC20', 'T+3 对账 · USDT TRC20', '随时结算 · USDT TRC20'];

const STEP_ITEMS = [
  { number: 1, title: '选择类型与渠道', hint: '号台 / API 额度' },
  { number: 2, title: '填写报价与规则', hint: '实时校验' },
  { number: 3, title: '提交凭证并确认', hint: '加密校验' },
];

const splitTags = (input: string) =>
  input
    .split(/[,，/、\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

const isHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
};

async function fingerprintCredential(raw: string) {
  const saltBytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(saltBytes);
  const salt = Array.from(saltBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const payload = `${salt}:${raw}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(payload);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `sha256:${salt.slice(0, 6)}:${hex.slice(0, 32)}`;
  }
  let hash = 0;
  for (let i = 0; i < payload.length; i += 1) {
    hash = (hash * 31 + payload.charCodeAt(i)) >>> 0;
  }
  return `local:${salt.slice(0, 6)}:${hash.toString(16).padStart(8, '0')}`;
}

const initialForm = {
  name: 'Gemini-新号台',
  stationLabel: '全模型',
  stationPrice: '2.3',
  tierLabelA: '保量 5W 额度',
  tierPriceA: '2.4',
  tierLabelB: '不保量',
  tierPriceB: '2.3',
  apiPrice: '0.3',
  settle: '随时结算',
  types: ['Coding', '蒸馏'] as string[],
  models: '全模型',
  packages: 'pro, ultra',
  description: '支持 Coding 与蒸馏业务，接受 Gemini pro / ultra 套餐，可长期稳定供应。',
  platformUrl: '',
  credentialName: '号台凭证',
  credential: '',
  agree: false,
};

export function SupplierListingPage() {
  const { currentUser, addResource, notify } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState<Kind>('station');
  const [stationChannel, setStationChannel] = useState('Gemini');
  const [apiCode, setApiCode] = useState('gpt-openai');
  const [apiSearch, setApiSearch] = useState('');
  const [quoteMode, setQuoteMode] = useState<'single' | 'tier'>('single');
  const [form, setForm] = useState(initialForm);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [step2Attempted, setStep2Attempted] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedApi = useMemo(
    () => API_CHANNELS.find((r) => r.channelKey === apiCode) ?? API_CHANNELS[0],
    [apiCode],
  );

  const filteredApis = useMemo(() => {
    const q = apiSearch.trim().toLowerCase();
    if (!q) return API_CHANNELS;
    return API_CHANNELS.filter((r) =>
      [r.name, r.provider, r.channelKey ?? '', r.channel]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [apiSearch]);

  function selectApi(resource: (typeof API_CHANNELS)[number]) {
    setApiCode(resource.channelKey ?? 'gpt-openai');
    setForm((prev) => ({
      ...prev,
      name: `${resource.name} · 我的额度`,
      apiPrice: String(Number(resource.referenceRate ?? resource.sortPrice)),
      settle: 'T+1 对账 · USDT TRC20',
      models: resource.models.join(', '),
      packages: resource.packages.join(', '),
      description: `提供 ${resource.name} 渠道 API 额度，按平台要求合规供应，支持长期稳定合作。`,
      credentialName: 'API Key 凭证',
    }));
    setTouched({});
  }

  function selectStation(channel: string) {
    setStationChannel(channel);
    setForm((prev) => ({
      ...prev,
      name: `${channel}-新号台`,
      settle: '随时结算',
      models: '全模型',
      packages: channel === 'Claude' ? 'team, 5x, 20x' : 'pro, ultra',
      description: `支持 Coding 与蒸馏业务，接受 ${channel} ${
        channel === 'Claude' ? 'team / 5x / 20x' : 'pro / ultra'
      } 套餐，可长期稳定供应。`,
      credentialName: '号台凭证',
    }));
    setTouched({});
  }

  function selectKind(nextKind: Kind) {
    setKind(nextKind);
    if (nextKind === 'api') selectApi(selectedApi);
    else selectStation(stationChannel);
  }

  useEffect(() => {
    const type = searchParams.get('type');
    const channel = searchParams.get('channel');
    if (type === 'api') {
      setKind('api');
      const found =
        API_CHANNELS.find((r) => r.channelKey === channel) ??
        API_CHANNELS.find((r) => r.channel === channel) ??
        API_CHANNELS[0];
      selectApi(found);
    } else if (type === 'station' || (channel && STATION_CHANNELS.includes(channel))) {
      setKind('station');
      const nextChannel =
        channel && STATION_CHANNELS.includes(channel) ? channel : 'Gemini';
      selectStation(nextChannel);
    }
    // Initialize from query params only once; later changes are controlled by the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const fieldError = (key: string) => {
    const errors = computeStep2Errors();
    return errors[key] && (step2Attempted || touched[key]) ? errors[key] : '';
  };

  function computeStep2Errors() {
    const errors: Record<string, string> = {};
    if (form.name.trim().length < 2) errors.name = '资源名称至少需要 2 个字符。';
    if (form.description.trim().length < 10) errors.description = '请至少填写 10 个字的资源说明。';
    if (!form.models.trim()) errors.models = '请填写至少一个模型。';
    if (!form.packages.trim()) errors.packages = '请填写至少一个套餐或覆盖范围。';
    if (kind === 'station') {
      if (form.types.length === 0) errors.types = '请至少选择一种业务类型。';
      if (quoteMode === 'single') {
        if (!form.stationLabel.trim()) errors.stationLabel = '请填写报价档位名称。';
        const price = Number(form.stationPrice);
        if (!form.stationPrice.trim() || !Number.isFinite(price) || price <= 0) {
          errors.stationPrice = '请输入大于 0 的报价。';
        }
      } else {
        if (!form.tierLabelA.trim()) errors.tierLabelA = '请填写第一档名称。';
        if (!form.tierLabelB.trim()) errors.tierLabelB = '请填写第二档名称。';
        const a = Number(form.tierPriceA);
        const b = Number(form.tierPriceB);
        if (!form.tierPriceA.trim() || !Number.isFinite(a) || a <= 0) {
          errors.tierPriceA = '请输入大于 0 的报价。';
        }
        if (!form.tierPriceB.trim() || !Number.isFinite(b) || b <= 0) {
          errors.tierPriceB = '请输入大于 0 的报价。';
        }
      }
      if (form.platformUrl.trim() && !isHttpUrl(form.platformUrl.trim())) {
        errors.platformUrl = '请输入以 http:// 或 https:// 开头的有效网址。';
      }
    } else {
      const price = Number(form.apiPrice);
      if (!form.apiPrice.trim() || !Number.isFinite(price) || price <= 0) {
        errors.apiPrice = '请输入大于 0 的供应报价。';
      } else if (
        price < (selectedApi.minQuote ?? 0) - 1e-9 ||
        price > (selectedApi.maxQuote ?? Infinity) + 1e-9
      ) {
        errors.apiPrice = `报价需在允许区间 ${formatRate(
          selectedApi.minQuote ?? 0,
        )} – ${formatRate(selectedApi.maxQuote ?? 0)} 之间。`;
      }
    }
    return errors;
  }

  const currentErrors = computeStep2Errors();
  const missingProfile = !currentUser?.wallet || !currentUser?.telegram;

  const previewQuotes = useMemo(() => {
    if (kind === 'api') {
      const amount = Number(form.apiPrice);
      return [
        {
          label: '供应报价',
          amount: Number.isFinite(amount) && amount > 0 ? amount : selectedApi.referenceRate ?? selectedApi.sortPrice,
          unit: 'USDT / $1 用量',
        },
      ];
    }
    if (quoteMode === 'single') {
      const amount = Number(form.stationPrice);
      return [
        {
          label: form.stationLabel || '公开报价',
          amount: Number.isFinite(amount) && amount > 0 ? amount : 0,
          unit: '/ 刀',
        },
      ];
    }
    const a = Number(form.tierPriceA);
    const b = Number(form.tierPriceB);
    return [
      { label: form.tierLabelA || '第一档', amount: Number.isFinite(a) ? a : 0, unit: '/ 刀' },
      { label: form.tierLabelB || '第二档', amount: Number.isFinite(b) ? b : 0, unit: '/ 刀' },
    ];
  }, [kind, form, quoteMode, selectedApi]);

  const expectedStatus: ResourceStatus = kind === 'api' ? 'open' : form.platformUrl.trim() ? 'collecting' : 'review';
  const expectedStatusLabel =
    expectedStatus === 'open' ? '开放报价' : expectedStatus === 'collecting' ? '收量中' : '审核中';

  const goNext = () => {
    setSubmitError('');
    if (step === 1) {
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (step === 2) {
      setStep2Attempted(true);
      if (Object.keys(currentErrors).length > 0) {
        toast.error('请先修正报价与规则中的提示');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const goBack = () => {
    setSubmitError('');
    setStep((value) => Math.max(1, value - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const saveCredential = (event: FormEvent) => {
    event.preventDefault();
    setSubmitError('');
    if (!currentUser) return;
    const errs = computeStep2Errors();
    if (Object.keys(errs).length > 0) {
      setSubmitError('报价与规则仍有未通过校验的字段，请返回上一步检查。');
      return;
    }
    if (missingProfile || !isTrc20(currentUser.wallet)) {
      setSubmitError('请先在账户设置中完成 Telegram 与 USDT TRC20 钱包绑定。');
      return;
    }
    if (form.credential.trim().length < 12) {
      setSubmitError('请填写有效的资源凭证（至少 12 个字符）。凭证仅用于生成不可逆指纹。');
      return;
    }
    if (!form.agree) {
      setSubmitError('请先勾选确认：你拥有或已获授权提供该资源，并同意风险与合规声明。');
      return;
    }

    setSubmitting(true);
    (async () => {
      try {
        const fp = await fingerprintCredential(form.credential.trim());
        const now = nowISO();
        const quotes =
          kind === 'api'
            ? [
                {
                  label: '供应报价',
                  amount: Number(form.apiPrice),
                  unit: 'USDT / $1 用量',
                },
              ]
            : quoteMode === 'single'
              ? [
                  {
                    label: form.stationLabel.trim(),
                    amount: Number(form.stationPrice),
                    unit: '/ 刀',
                  },
                ]
              : [
                  {
                    label: form.tierLabelA.trim(),
                    amount: Number(form.tierPriceA),
                    unit: '/ 刀',
                  },
                  {
                    label: form.tierLabelB.trim(),
                    amount: Number(form.tierPriceB),
                    unit: '/ 刀',
                  },
                ];
        const models = splitTags(form.models);
        const packages = splitTags(form.packages);
        const status: ResourceStatus = kind === 'api' ? 'open' : form.platformUrl.trim() ? 'collecting' : 'review';
        const resource: Resource = {
          id: uid('res'),
          kind,
          source: 'platform',
          sourceLabel: '平台自营 · 供给方上架',
          sourceUrl: '',
          name: form.name.trim(),
          subtitle: kind === 'api' ? '供应方报价 · API 额度' : `${stationChannel} 号台 · 自有资源`,
          provider: kind === 'api' ? selectedApi.provider : `${currentUser.name} 的号台`,
          channel: kind === 'api' ? selectedApi.channel : stationChannel,
          channelCode: kind === 'api' ? selectedApi.channelCode : stationChannel.toLowerCase(),
          channelKey: kind === 'api' ? selectedApi.channelKey : undefined,
          category: kind === 'api' ? selectedApi.category : 'station',
          quotes,
          sortPrice: Math.min(...quotes.map((q) => q.amount)),
          priceUnit: kind === 'api' ? 'USDT / $1 用量' : '/ 刀',
          status,
          settle: form.settle,
          types: kind === 'api' ? ['API 额度'] : form.types,
          models: models.length > 0 ? models : ['全模型'],
          packages: packages.length > 0 ? packages : ['全部套餐'],
          description: form.description.trim(),
          updatedAt: now,
          updatedLabel: formatDate(now),
          icon:
            kind === 'api'
              ? selectedApi.icon
              : CHANNEL_ICON[stationChannel] ?? '/assets/platforms/openai.svg',
          minQuote: kind === 'api' ? selectedApi.minQuote : undefined,
          maxQuote: kind === 'api' ? selectedApi.maxQuote : undefined,
          platformUrl: kind === 'station' ? form.platformUrl.trim() || undefined : undefined,
          officialUrl: kind === 'api' ? selectedApi.officialUrl : undefined,
          ownerId: currentUser.id,
          ownerName: currentUser.name,
          tags:
            kind === 'api'
              ? [CATEGORY_LABEL[selectedApi.category], models[0] ?? 'API 额度', 'USDT 结算']
              : [stationChannel, ...packages.slice(0, 2), status === 'review' ? '待审核' : form.settle],
          views: 0,
          favoriteCount: 0,
          credentialFingerprint: fp,
          createdAt: now,
        };

        addResource(resource);
        notify({
          userId: currentUser.id,
          title: status === 'review' ? '资源已提交审核' : '资源已上架',
          body:
            status === 'review'
              ? `「${resource.name}」已进入人工审核，审核结果会通过通知中心告知。`
              : `「${resource.name}」已成功上架，可在号台市场与我的资源中查看。`,
          kind: 'system',
          link: '/account/resources',
        });
        toast.success(status === 'review' ? '资源已提交，等待人工审核' : '资源已上架成功');
        navigate('/account/resources');
      } catch {
        setSubmitError('凭证校验失败，请重试或更换凭证内容。');
      } finally {
        setSubmitting(false);
      }
    })();
  };

  return (
    <section className="listing-page">
      <div className="container">
        <nav className="breadcrumbs" aria-label="面包屑">
          <Link to="/account">个人中心</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">上架资源</span>
        </nav>

        <div className="listing-head">
          <div>
            <p className="section-kicker">供给方门户</p>
            <h1>上架资源</h1>
            <p>
              选择号台或 API 额度渠道，填写报价与规则，提交经校验的凭证。资料完整且自动校验通过后将上架或进入人工审核。
            </p>
          </div>
          <Link to="/account/resources" className="btn btn-ghost">
            <ArrowLeft size={16} aria-hidden="true" />
            返回我的资源
          </Link>
        </div>

        {missingProfile && (
          <div className="setup-callout" role="note">
            <span className="setup-callout-icon" aria-hidden="true">
              <CircleAlert size={20} />
            </span>
            <div>
              <strong>上架前需要完成基础资料与绑定</strong>
              <p>
                当前尚未绑定：
                {!currentUser?.telegram && <span>Telegram</span>}
                {!currentUser?.telegram && !currentUser?.wallet && '、'}
                {!currentUser?.wallet && <span>USDT TRC20 钱包</span>}
                。完成绑定后才能提交上架申请。
              </p>
            </div>
            <Link to="/account/settings" className="btn btn-primary btn-small">
              去账户设置
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        )}

        <ol className="listing-stepper" aria-label="上架步骤">
          {STEP_ITEMS.map((item, index) => (
            <li
              key={item.number}
              className={cn(
                'listing-step',
                step === item.number && 'is-active',
                step > item.number && 'is-done',
              )}
              aria-current={step === item.number ? 'step' : undefined}
            >
              <span className="listing-step-number">
                {step > item.number ? <Check size={16} aria-hidden="true" /> : item.number}
              </span>
              <div>
                <strong>{item.title}</strong>
                <span>{item.hint}</span>
              </div>
              {index < STEP_ITEMS.length - 1 && <span className="listing-step-line" aria-hidden="true" />}
            </li>
          ))}
        </ol>

        <div className="listing-grid">
          <div className="listing-main">
            {step === 1 && (
              <article className="panel-card">
                <div className="panel-card-head">
                  <span className="panel-step-label">STEP 01</span>
                  <h2>选择类型与渠道</h2>
                  <p>跑付号台适合 Coding / 蒸馏等订阅额度；API 额度按 $1 已接受用量计价。</p>
                </div>

                <div className="kind-select-grid">
                  <button
                    type="button"
                    className={cn('kind-card', kind === 'station' && 'is-active')}
                    onClick={() => selectKind('station')}
                    aria-pressed={kind === 'station'}
                  >
                    <span className="kind-icon" aria-hidden="true">
                      <Layers3 size={23} />
                    </span>
                    <div>
                      <strong>跑付号台</strong>
                      <p>填写多档 / 单档报价、业务类型、模型与套餐，提交号台凭证。</p>
                      <small>报价单位：/ 刀 · 当前公开 8 个号台</small>
                    </div>
                    <span className="kind-check" aria-hidden="true">
                      {kind === 'station' && <Check size={15} />}
                    </span>
                  </button>
                  <button
                    type="button"
                    className={cn('kind-card kind-card--api', kind === 'api' && 'is-active')}
                    onClick={() => selectKind('api')}
                    aria-pressed={kind === 'api'}
                  >
                    <span className="kind-icon kind-icon--teal" aria-hidden="true">
                      <Sparkles size={23} />
                    </span>
                    <div>
                      <strong>API 额度</strong>
                      <p>选择已开放渠道，在允许区间内自定义报价，按有效用量结算。</p>
                      <small>报价单位：USDT / $1 用量 · 当前 26 个渠道</small>
                    </div>
                    <span className="kind-check" aria-hidden="true">
                      {kind === 'api' && <Check size={15} />}
                    </span>
                  </button>
                </div>

                {kind === 'station' ? (
                  <div className="channel-picker">
                    <div className="picker-head">
                      <h3>选择号台渠道</h3>
                      <span>公开号台目前以 Claude、Gemini 为主</span>
                    </div>
                    <div className="station-channel-grid">
                      {STATION_CHANNELS.map((channel) => (
                        <button
                          key={channel}
                          type="button"
                          className={cn(
                            'channel-option',
                            stationChannel === channel && 'is-active',
                          )}
                          onClick={() => selectStation(channel)}
                          aria-pressed={stationChannel === channel}
                        >
                          <PlatformIcon
                            src={CHANNEL_ICON[channel]}
                            alt={channel}
                            size={26}
                          />
                          <span>
                            <strong>{channel}</strong>
                            <small>{channel === 'Claude' ? 'OP / F5 号台' : channel === 'Gemini' ? 'pro / ultra 号台' : '订阅号台'}</small>
                          </span>
                          {stationChannel === channel && (
                            <CheckCircle2 size={17} aria-hidden="true" />
                          )}
                        </button>
                      ))}
                    </div>
                    <div className="picker-note">
                      <Info size={15} aria-hidden="true" />
                      号台报价可按保量 / 不保量设置双档。填写访问网址有助于自动校验，未填写时将进入人工审核。
                    </div>
                  </div>
                ) : (
                  <div className="channel-picker">
                    <div className="picker-head">
                      <h3>选择 API 渠道</h3>
                      <span>参考费率与允许区间来自公开 API 费率</span>
                    </div>
                    <label className="search-field search-field--compact">
                      <span className="sr-only">搜索 API 渠道</span>
                      <input
                        type="search"
                        value={apiSearch}
                        onChange={(event) => setApiSearch(event.target.value)}
                        placeholder="搜索服务商或渠道，例如 OpenAI、Kimi、Bedrock"
                      />
                    </label>
                    <div className="api-channel-grid">
                      {filteredApis.map((resource) => (
                        <button
                          key={resource.id}
                          type="button"
                          className={cn(
                            'channel-option channel-option--api',
                            apiCode === resource.channelKey && 'is-active',
                          )}
                          onClick={() => selectApi(resource)}
                          aria-pressed={apiCode === resource.channelKey}
                        >
                          <PlatformIcon src={resource.icon} alt={resource.channel} size={24} />
                          <span>
                            <strong>{resource.name}</strong>
                            <small>{resource.channelKey}</small>
                          </span>
                          <em>{formatRate(resource.referenceRate ?? resource.sortPrice)}</em>
                        </button>
                      ))}
                      {filteredApis.length === 0 && (
                        <p className="picker-empty">没有匹配的渠道，请调整关键词。</p>
                      )}
                    </div>
                    <div className="picker-note picker-note--teal">
                      <Info size={15} aria-hidden="true" />
                      已选择 <strong>{selectedApi.name}</strong>：参考费率{' '}
                      {formatRate(selectedApi.referenceRate ?? selectedApi.sortPrice)}，允许报价区间{' '}
                      {formatRate(selectedApi.minQuote ?? 0)} – {formatRate(selectedApi.maxQuote ?? 0)}。
                    </div>
                  </div>
                )}

                <div className="panel-actions">
                  <Link to="/account/resources" className="btn btn-ghost">
                    取消
                  </Link>
                  <button type="button" className="btn btn-primary" onClick={goNext}>
                    下一步：填写报价与规则
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </article>
            )}

            {step === 2 && (
              <article className="panel-card">
                <div className="panel-card-head">
                  <span className="panel-step-label">STEP 02</span>
                  <h2>填写报价与规则</h2>
                  <p>
                    {kind === 'api'
                      ? '报价必须在渠道允许区间内；调价立即生效，但仅对之后提交的新资源生效。'
                      : '设置号台报价、结算方式、业务类型、模型与套餐，说明越清晰，匹配越高效。'}
                  </p>
                </div>

                {kind === 'api' && (
                  <div className="selected-channel-banner">
                    <PlatformIcon src={selectedApi.icon} alt={selectedApi.channel} size={28} />
                    <div>
                      <strong>{selectedApi.name}</strong>
                      <span>
                        {CATEGORY_LABEL[selectedApi.category]} · 渠道代码 <code>{selectedApi.channelKey}</code>
                      </span>
                    </div>
                    <div className="selected-channel-rates">
                      <span>
                        平台参考费率
                        <strong>{formatRate(selectedApi.referenceRate ?? selectedApi.sortPrice)}</strong>
                      </span>
                      <span>
                        可报区间
                        <strong>
                          {formatRate(selectedApi.minQuote ?? 0)} – {formatRate(selectedApi.maxQuote ?? 0)}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}

                <div className="form-grid">
                  <label className="field">
                    <span className="field-label">
                      资源名称 <em>*</em>
                    </span>
                    <input
                      className={cn('input', fieldError('name') && 'has-error')}
                      value={form.name}
                      onChange={(event) => update('name', event.target.value)}
                      onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                      placeholder={kind === 'api' ? '例如：OpenAI 企业额度' : '例如：Claude-team-新号台'}
                    />
                    {fieldError('name') && <span className="field-error">{fieldError('name')}</span>}
                  </label>

                  {kind === 'api' ? (
                    <label className="field">
                      <span className="field-label">
                        我的供应报价 <em>*</em> <span className="field-hint">USDT / $1 用量</span>
                      </span>
                      <input
                        className={cn('input', fieldError('apiPrice') && 'has-error')}
                        inputMode="decimal"
                        value={form.apiPrice}
                        onChange={(event) => update('apiPrice', event.target.value)}
                        onBlur={() => setTouched((prev) => ({ ...prev, apiPrice: true }))}
                        placeholder={`${formatRate(selectedApi.minQuote ?? 0)} – ${formatRate(selectedApi.maxQuote ?? 0)}`}
                      />
                      {fieldError('apiPrice') ? (
                        <span className="field-error">{fieldError('apiPrice')}</span>
                      ) : (
                        <span className="field-hint">
                          允许区间：{formatRate(selectedApi.minQuote ?? 0)} –{' '}
                          {formatRate(selectedApi.maxQuote ?? 0)}。推荐使用平台参考费率。
                        </span>
                      )}
                    </label>
                  ) : (
                    <div className="quote-editor">
                      <span className="field-label">
                        号台报价 <em>*</em>
                      </span>
                      <div className="segmented-control segmented-control--inline">
                        <button
                          type="button"
                          className={quoteMode === 'single' ? 'is-active' : ''}
                          onClick={() => setQuoteMode('single')}
                        >
                          单一报价
                        </button>
                        <button
                          type="button"
                          className={quoteMode === 'tier' ? 'is-active' : ''}
                          onClick={() => setQuoteMode('tier')}
                        >
                          双档报价（保量 / 不保量）
                        </button>
                      </div>
                      {quoteMode === 'single' ? (
                        <div className="form-row form-row--two">
                          <label className="field">
                            <span className="field-label">
                              报价档位 <em>*</em>
                            </span>
                            <input
                              className={cn('input', fieldError('stationLabel') && 'has-error')}
                              value={form.stationLabel}
                              onChange={(event) => update('stationLabel', event.target.value)}
                              onBlur={() => setTouched((prev) => ({ ...prev, stationLabel: true }))}
                              placeholder="例如：全模型 / OP"
                            />
                            {fieldError('stationLabel') && (
                              <span className="field-error">{fieldError('stationLabel')}</span>
                            )}
                          </label>
                          <label className="field">
                            <span className="field-label">
                              报价 <em>*</em> <span className="field-hint">/ 刀</span>
                            </span>
                            <input
                              className={cn('input', fieldError('stationPrice') && 'has-error')}
                              inputMode="decimal"
                              value={form.stationPrice}
                              onChange={(event) => update('stationPrice', event.target.value)}
                              onBlur={() => setTouched((prev) => ({ ...prev, stationPrice: true }))}
                              placeholder="例如：2.3"
                            />
                            {fieldError('stationPrice') && (
                              <span className="field-error">{fieldError('stationPrice')}</span>
                            )}
                          </label>
                        </div>
                      ) : (
                        <div className="tier-fields">
                          <div className="form-row form-row--two">
                            <label className="field">
                              <span className="field-label">
                                第一档名称 <em>*</em>
                              </span>
                              <input
                                className={cn('input', fieldError('tierLabelA') && 'has-error')}
                                value={form.tierLabelA}
                                onChange={(event) => update('tierLabelA', event.target.value)}
                                onBlur={() => setTouched((prev) => ({ ...prev, tierLabelA: true }))}
                              />
                              {fieldError('tierLabelA') && (
                                <span className="field-error">{fieldError('tierLabelA')}</span>
                              )}
                            </label>
                            <label className="field">
                              <span className="field-label">
                                第一档报价 <em>*</em> <span className="field-hint">/ 刀</span>
                              </span>
                              <input
                                className={cn('input', fieldError('tierPriceA') && 'has-error')}
                                inputMode="decimal"
                                value={form.tierPriceA}
                                onChange={(event) => update('tierPriceA', event.target.value)}
                                onBlur={() => setTouched((prev) => ({ ...prev, tierPriceA: true }))}
                              />
                              {fieldError('tierPriceA') && (
                                <span className="field-error">{fieldError('tierPriceA')}</span>
                              )}
                            </label>
                          </div>
                          <div className="form-row form-row--two">
                            <label className="field">
                              <span className="field-label">
                                第二档名称 <em>*</em>
                              </span>
                              <input
                                className={cn('input', fieldError('tierLabelB') && 'has-error')}
                                value={form.tierLabelB}
                                onChange={(event) => update('tierLabelB', event.target.value)}
                                onBlur={() => setTouched((prev) => ({ ...prev, tierLabelB: true }))}
                              />
                              {fieldError('tierLabelB') && (
                                <span className="field-error">{fieldError('tierLabelB')}</span>
                              )}
                            </label>
                            <label className="field">
                              <span className="field-label">
                                第二档报价 <em>*</em> <span className="field-hint">/ 刀</span>
                              </span>
                              <input
                                className={cn('input', fieldError('tierPriceB') && 'has-error')}
                                inputMode="decimal"
                                value={form.tierPriceB}
                                onChange={(event) => update('tierPriceB', event.target.value)}
                                onBlur={() => setTouched((prev) => ({ ...prev, tierPriceB: true }))}
                              />
                              {fieldError('tierPriceB') && (
                                <span className="field-error">{fieldError('tierPriceB')}</span>
                              )}
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="form-row form-row--two">
                    <label className="field">
                      <span className="field-label">
                        结算方式 <em>*</em>
                      </span>
                      <span className="select-field">
                        <select
                          value={form.settle}
                          onChange={(event) => update('settle', event.target.value)}
                        >
                          {(kind === 'api' ? API_SETTLE_OPTIONS : STATION_SETTLE_OPTIONS).map(
                            (option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ),
                          )}
                        </select>
                        <ChevronDown size={16} aria-hidden="true" />
                      </span>
                    </label>

                    {kind === 'station' ? (
                      <div className="field">
                        <span className="field-label">
                          业务类型 <em>*</em>
                        </span>
                        <div className="checkbox-group">
                          {['Coding', '蒸馏'].map((type) => (
                            <label className="checkbox-pill" key={type}>
                              <input
                                type="checkbox"
                                checked={form.types.includes(type)}
                                onChange={(event) => {
                                  const next = event.target.checked
                                    ? [...form.types, type]
                                    : form.types.filter((value) => value !== type);
                                  update('types', next);
                                  setTouched((prev) => ({ ...prev, types: true }));
                                }}
                              />
                              <span>{type}</span>
                            </label>
                          ))}
                        </div>
                        {fieldError('types') && (
                          <span className="field-error">{fieldError('types')}</span>
                        )}
                      </div>
                    ) : (
                      <div className="field">
                        <span className="field-label">业务类型</span>
                        <div className="readonly-chip-row">
                          <span className="chip">API 额度</span>
                          <span className="chip chip--subtle">按有效用量结算</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="form-row form-row--two">
                    <label className="field">
                      <span className="field-label">
                        模型 <em>*</em>
                        <span className="field-hint">多个用逗号分隔</span>
                      </span>
                      <input
                        className={cn('input', fieldError('models') && 'has-error')}
                        value={form.models}
                        onChange={(event) => update('models', event.target.value)}
                        onBlur={() => setTouched((prev) => ({ ...prev, models: true }))}
                        placeholder="例如：全模型 / OP, F5"
                      />
                      {fieldError('models') && (
                        <span className="field-error">{fieldError('models')}</span>
                      )}
                    </label>
                    <label className="field">
                      <span className="field-label">
                        套餐 / 覆盖范围 <em>*</em>
                        <span className="field-hint">多个用逗号分隔</span>
                      </span>
                      <input
                        className={cn('input', fieldError('packages') && 'has-error')}
                        value={form.packages}
                        onChange={(event) => update('packages', event.target.value)}
                        onBlur={() => setTouched((prev) => ({ ...prev, packages: true }))}
                        placeholder="例如：pro, ultra / team, 5x"
                      />
                      {fieldError('packages') && (
                        <span className="field-error">{fieldError('packages')}</span>
                      )}
                    </label>
                  </div>

                  <label className="field">
                    <span className="field-label">
                      资源说明 <em>*</em>
                      <span className="field-hint">至少 10 个字，说明适配号型、交付方式或使用限制</span>
                    </span>
                    <textarea
                      className={cn('textarea', fieldError('description') && 'has-error')}
                      rows={4}
                      value={form.description}
                      onChange={(event) => update('description', event.target.value)}
                      onBlur={() => setTouched((prev) => ({ ...prev, description: true }))}
                      placeholder="例如：支持 Coding 与蒸馏，接受 team / 5x 套餐，可长期稳定供应。"
                    />
                    {fieldError('description') && (
                      <span className="field-error">{fieldError('description')}</span>
                    )}
                  </label>

                  {kind === 'station' && (
                    <label className="field">
                      <span className="field-label">
                        号台访问网址 <span className="field-hint">选填；填写后有助于自动校验</span>
                      </span>
                      <input
                        className={cn('input', fieldError('platformUrl') && 'has-error')}
                        value={form.platformUrl}
                        onChange={(event) => update('platformUrl', event.target.value)}
                        onBlur={() => setTouched((prev) => ({ ...prev, platformUrl: true }))}
                        placeholder="https://example.com/supplier"
                        inputMode="url"
                      />
                      {fieldError('platformUrl') && (
                        <span className="field-error">{fieldError('platformUrl')}</span>
                      )}
                      <span className="field-hint">
                        未填写访问网址时将进入人工审核；填写有效网址并通过自动校验后可直接收量。
                      </span>
                    </label>
                  )}
                </div>

                <div className="panel-actions">
                  <button type="button" className="btn btn-ghost" onClick={goBack}>
                    <ArrowLeft size={16} aria-hidden="true" />
                    上一步
                  </button>
                  <button type="button" className="btn btn-primary" onClick={goNext}>
                    下一步：提交凭证
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </article>
            )}

            {step === 3 && (
              <form className="panel-card" onSubmit={saveCredential} noValidate>
                <div className="panel-card-head">
                  <span className="panel-step-label">STEP 03</span>
                  <h2>提交凭证并确认</h2>
                  <p>凭证仅在浏览器内生成 SHA-256 指纹，不会保存或上传原文；请勿在演示环境中使用真实长期凭证。</p>
                </div>

                <div className="submit-summary">
                  <div>
                    <span>资源类型</span>
                    <strong>{kind === 'api' ? 'API 额度' : '跑付号台'}</strong>
                  </div>
                  <div>
                    <span>渠道</span>
                    <strong>{kind === 'api' ? selectedApi.name : stationChannel}</strong>
                  </div>
                  <div>
                    <span>资源名称</span>
                    <strong>{form.name}</strong>
                  </div>
                  <div>
                    <span>报价</span>
                    <strong>
                      {previewQuotes
                        .map(
                          (q) =>
                            `${q.label} ${
                              q.unit === '/ 刀' ? q.amount : formatRate(q.amount)
                            } ${q.unit}`,
                        )
                        .join(' / ')}
                    </strong>
                  </div>
                  <div>
                    <span>结算方式</span>
                    <strong>{form.settle}</strong>
                  </div>
                  <div>
                    <span>预计状态</span>
                    <strong>{expectedStatusLabel}</strong>
                  </div>
                </div>

                {kind === 'station' && !form.platformUrl.trim() && (
                  <div className="form-alert form-alert--info">
                    <Info size={16} aria-hidden="true" />
                    未填写号台访问网址，提交后将进入人工审核；审核通过后才能开始收量。
                  </div>
                )}

                {submitError && (
                  <div className="form-alert form-alert--error" role="alert">
                    <CircleAlert size={16} aria-hidden="true" />
                    {submitError}
                  </div>
                )}

                <div className="form-grid">
                  <label className="field">
                    <span className="field-label">
                      凭证名称 <span className="field-hint">选填，仅用于你识别</span>
                    </span>
                    <input
                      className="input"
                      value={form.credentialName}
                      onChange={(event) => update('credentialName', event.target.value)}
                      placeholder={kind === 'api' ? '例如：生产 Key 01' : '例如：号台账号 A'}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">
                      {kind === 'api' ? 'API Key / 额度凭证' : '号台账号 / 会话凭证'} <em>*</em>
                    </span>
                    <span className="credential-input-wrap">
                      <KeyRound size={17} aria-hidden="true" />
                      <textarea
                        className="textarea credential-textarea"
                        rows={4}
                        value={form.credential}
                        onChange={(event) => update('credential', event.target.value)}
                        placeholder={
                          kind === 'api'
                            ? '粘贴 API Key（仅用于生成不可逆指纹，提交后原文不会保留）'
                            : '填写账号、会话或授权信息（仅用于生成不可逆指纹，原文不会保存）'
                        }
                        spellCheck={false}
                        autoComplete="off"
                      />
                    </span>
                    <span className="field-hint">
                      <LockKeyhole size={13} aria-hidden="true" /> 建议至少 12 个字符。生产环境需对接独立的密钥托管与加密传输服务。
                    </span>
                  </label>

                  <label className="checkbox-label checkbox-label--block">
                    <input
                      type="checkbox"
                      checked={form.agree}
                      onChange={(event) => update('agree', event.target.checked)}
                    />
                    <span>
                      我确认：我拥有或已获授权提供该资源，信息填写真实准确，并已阅读
                      <Link to="/help#faq-risk" target="_blank" rel="noreferrer">
                        风险提示与合规声明
                      </Link>
                      。
                    </span>
                  </label>
                </div>

                <div className="panel-actions">
                  <button type="button" className="btn btn-ghost" onClick={goBack}>
                    <ArrowLeft size={16} aria-hidden="true" />
                    上一步
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? (
                      '正在校验凭证…'
                    ) : (
                      <>
                        <Upload size={16} aria-hidden="true" />
                        提交并{expectedStatus === 'review' ? '进入审核' : '上架'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          <aside className="listing-sidebar">
            <div className="listing-preview-card">
              <span className="panel-step-label">PREVIEW</span>
              <h3>上架预览</h3>
              <div className="listing-preview-resource">
                <span className="listing-preview-icon">
                  <PlatformIcon
                    src={
                      kind === 'api'
                        ? selectedApi.icon
                        : CHANNEL_ICON[stationChannel] ?? '/assets/platforms/openai.svg'
                    }
                    alt={kind === 'api' ? selectedApi.channel : stationChannel}
                    size={28}
                  />
                </span>
                <div>
                  <span className="listing-preview-channel">
                    {kind === 'api' ? CATEGORY_LABEL[selectedApi.category] : '跑付号台'} ·{' '}
                    {kind === 'api' ? selectedApi.channel : stationChannel}
                  </span>
                  <strong>{form.name || '未命名资源'}</strong>
                </div>
              </div>
              <div className="listing-preview-quotes">
                {previewQuotes.map((quote) => (
                  <div key={`${quote.label}-${quote.amount}`}>
                    <span>{quote.label}</span>
                    <strong>
                      {kind === 'api'
                        ? formatRate(Number.isFinite(quote.amount) ? quote.amount : 0)
                        : quote.amount}
                      <small>{quote.unit}</small>
                    </strong>
                  </div>
                ))}
              </div>
              <dl className="listing-preview-meta">
                <div>
                  <dt>结算方式</dt>
                  <dd>{form.settle}</dd>
                </div>
                <div>
                  <dt>预计状态</dt>
                  <dd>{expectedStatusLabel}</dd>
                </div>
                <div>
                  <dt>凭证校验</dt>
                  <dd>仅保存 SHA-256 指纹</dd>
                </div>
              </dl>
              <div className="listing-preview-tip">
                <ShieldCheck size={16} aria-hidden="true" />
                资料完整并通过自动校验后上架；无法自动确认的资源会进入人工审核。
              </div>
            </div>

            <div className="listing-rules-card">
              <h3>上架须知</h3>
              <ul>
                <li>
                  <BadgeCheck size={15} aria-hidden="true" />
                  仅提交本人拥有或获授权提供的资源。
                </li>
                <li>
                  <BadgeCheck size={15} aria-hidden="true" />
                  API 报价需在渠道允许区间内，调价仅对新提交资源生效。
                </li>
                <li>
                  <BadgeCheck size={15} aria-hidden="true" />
                  号台报价按 / 刀展示，可选择保量 / 不保量双档。
                </li>
                <li>
                  <BadgeCheck size={15} aria-hidden="true" />
                  结算资产为 USDT，通过 TRON（TRC20）网络支付。
                </li>
              </ul>
              <div className="listing-rules-links">
                <Link to="/rates" className="text-link">
                  查看公开 API 费率
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link to="/help#faq-submit" className="text-link">
                  上架规则说明
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="listing-support-card">
              <span className="listing-support-icon" aria-hidden="true">
                <Send size={18} />
              </span>
              <div>
                <strong>需要协助？</strong>
                <p>通过 Telegram 联系官方支持，获取渠道与凭证填写说明。</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
