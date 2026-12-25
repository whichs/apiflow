import * as runtime from 'react-jsx-runtime-original';
import * as devRuntime from 'react-jsx-dev-runtime-original';
import type { ReactNode } from 'react';
import {
  getRuntimeLanguage,
  translateTextPreserveWhitespace,
} from './translate';

export const Fragment = runtime.Fragment;

const ATTR_NAMES = ['placeholder', 'title', 'aria-label', 'alt'];

const translateChildren = (children: ReactNode): ReactNode => {
  if (typeof children === 'string') {
    return translateTextPreserveWhitespace(children, getRuntimeLanguage());
  }
  if (Array.isArray(children)) {
    let changed = false;
    const next = children.map((child) => {
      const translated = translateChildren(child);
      if (translated !== child) changed = true;
      return translated;
    });
    return changed ? next : children;
  }
  return children;
};

const translateProps = (props: Record<string, unknown> | null | undefined) => {
  if (!props) return props;
  const shouldSkip = props.translate === 'no' || props['data-no-translate'] === true;
  let next: Record<string, unknown> | null = null;
  if (!shouldSkip) {
    for (const name of ATTR_NAMES) {
      const value = props[name];
      if (typeof value === 'string') {
        const translated = translateTextPreserveWhitespace(value, getRuntimeLanguage());
        if (translated !== value) {
          next = next ?? { ...props };
          next[name] = translated;
        }
      }
    }
    if ('children' in props) {
      const children = translateChildren(props.children as ReactNode);
      if (children !== props.children) {
        next = next ?? { ...props };
        next.children = children;
      }
    }
  }
  return next ?? props;
};

export function jsx(type: any, props: any, key?: any) {
  return runtime.jsx(type, translateProps(props), key);
}

export function jsxs(type: any, props: any, key?: any) {
  return runtime.jsxs(type, translateProps(props), key);
}

export function jsxDEV(
  type: any,
  props: any,
  key?: any,
  isStaticChildren?: boolean,
  source?: any,
  self?: any,
) {
  return devRuntime.jsxDEV(
    type,
    translateProps(props),
    key,
    isStaticChildren,
    source,
    self,
  );
}
