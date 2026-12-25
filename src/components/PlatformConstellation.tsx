import { useState, type CSSProperties } from 'react';
import { LogoMark } from './Logo';
import { PlatformIcon } from './PlatformIcon';
import { cn } from '../lib/format';

interface NodeDef {
  id: string;
  name: string;
  short: string;
  x: number;
  y: number;
  icon: string;
  rotate: number;
  scale?: number;
  delay: string;
}

const NODES: NodeDef[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    short: 'OpenAI',
    x: 53,
    y: 13,
    icon: '/assets/platforms/openai.svg',
    rotate: 3,
    delay: '0s',
  },
  {
    id: 'claude',
    name: 'Anthropic',
    short: 'Claude',
    x: 17,
    y: 39,
    icon: '/assets/platforms/claude.svg',
    rotate: -4,
    delay: '0.7s',
  },
  {
    id: 'grok',
    name: 'xAI',
    short: 'Grok',
    x: 85,
    y: 25,
    icon: '/assets/platforms/xai.svg',
    rotate: 5,
    delay: '1.2s',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    short: 'Gemini',
    x: 86,
    y: 57,
    icon: '/assets/platforms/gemini.png',
    rotate: -3,
    delay: '0.2s',
    scale: 0.88,
  },
  {
    id: 'aws',
    name: 'AWS Bedrock',
    short: 'AWS',
    x: 70,
    y: 86,
    icon: '/assets/platforms/aws-color.svg',
    rotate: 4,
    delay: '1.5s',
    scale: 0.95,
  },
  {
    id: 'kimi',
    name: 'Kimi',
    short: 'Kimi',
    x: 37,
    y: 88,
    icon: '/assets/platforms/kimi.svg',
    rotate: -5,
    delay: '0.45s',
    scale: 0.86,
  },
  {
    id: 'azure',
    name: 'Microsoft Azure',
    short: 'Azure',
    x: 15,
    y: 68,
    icon: '/assets/platforms/azure.svg',
    rotate: 4,
    delay: '1s',
    scale: 0.9,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    short: 'OpenRouter',
    x: 35,
    y: 16,
    icon: '/assets/platforms/openrouter.svg',
    rotate: -2,
    delay: '1.7s',
    scale: 0.84,
  },
];

const NODE_BY_ID = Object.fromEntries(NODES.map((node) => [node.id, node]));

const LINES: [string, string][] = [
  ['openrouter', 'openai'],
  ['openai', 'claude'],
  ['openai', 'grok'],
  ['grok', 'gemini'],
  ['claude', 'azure'],
  ['azure', 'kimi'],
  ['kimi', 'aws'],
  ['aws', 'gemini'],
  ['azure', 'grok'],
  ['claude', 'openai'],
  ['openai', 'gemini'],
  ['kimi', 'gemini'],
  ['openrouter', 'claude'],
];

export function PlatformConstellation() {
  const [active, setActive] = useState<string | null>(null);
  const activeLines = new Set(
    active
      ? LINES.filter(([a, b]) => a === active || b === active).map(([a, b]) => `${a}-${b}`)
      : [],
  );

  return (
    <figure className="constellation" aria-label="聚合的 AI 资源生态">
      <div className="constellation-stage">
        <div className="constellation-glow" aria-hidden="true" />
        <svg
          className="constellation-lines"
          viewBox="0 0 100 100"
          aria-hidden="true"
          preserveAspectRatio="none"
        >
          {LINES.map(([a, b]) => {
            const from = NODE_BY_ID[a];
            const to = NODE_BY_ID[b];
            const key = `${a}-${b}`;
            return (
              <line
                key={key}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                className={cn('constellation-line', activeLines.has(key) && 'is-active')}
              />
            );
          })}
          {NODES.map((node) => (
            <line
              key={`hub-${node.id}`}
              x1={node.x}
              y1={node.y}
              x2="50"
              y2="50"
              className={cn('constellation-line', active === node.id && 'is-active')}
            />
          ))}
        </svg>

        <div className={cn('constellation-ring', 'ring-one')} aria-hidden="true" />
        <div className={cn('constellation-ring', 'ring-two')} aria-hidden="true" />

        <div className="constellation-hub">
          <div className="hub-tile">
            <div className="hub-content">
              <LogoMark size={38} />
              <strong>APIFLOW</strong>
              <span>统一资源前台</span>
            </div>
          </div>
        </div>

        {NODES.map((node) => (
          <div
            key={node.id}
            className={cn('constellation-node', active === node.id && 'is-active')}
            style={
              {
                left: `${node.x}%`,
                top: `${node.y}%`,
                '--delay': node.delay,
                '--rotate': `${node.rotate}deg`,
                '--scale': node.scale ?? 1,
              } as CSSProperties
            }
          >
            <button
              type="button"
              className="node-tile"
              aria-label={`${node.name} 资源节点`}
              aria-pressed={active === node.id}
              onMouseEnter={() => setActive(node.id)}
              onMouseLeave={() => setActive((current) => (current === node.id ? null : current))}
              onFocus={() => setActive(node.id)}
              onBlur={() => setActive((current) => (current === node.id ? null : current))}
              onClick={() => setActive((current) => (current === node.id ? null : node.id))}
            >
              <PlatformIcon src={node.icon} alt={node.name} size={28} />
            </button>
            <span className="node-label">{node.short}</span>
          </div>
        ))}

        <div className="orbit-tag orbit-tag--one">
          <span className="orbit-dot" aria-hidden="true" />
          号台收量中
        </div>
        <div className="orbit-tag orbit-tag--two">
          <span className="orbit-dot orbit-dot--teal" aria-hidden="true" />
          API 开放报价
        </div>
        <div className="orbit-tag orbit-tag--three">
          <span className="orbit-dot orbit-dot--amber" aria-hidden="true" />
          USDT · TRC20
        </div>
        <div className="constellation-note">
          <span className="constellation-note-mark">08</span>
          <span>
            <strong>8</strong> 个公开号台
          </span>
        </div>
      </div>
      <figcaption className="sr-only">
        APIFLOW 连接 Claude、Gemini、OpenAI、AWS、Azure 等 AI 资源渠道，聚合跑付号台与 API 额度供应商市场。
      </figcaption>
    </figure>
  );
}
