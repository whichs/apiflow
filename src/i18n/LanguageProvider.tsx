import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  Fragment,
  type ReactNode,
} from 'react';
import {
  LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  isLanguageCode,
  type LanguageOption,
} from './languages';
import {
  setRuntimeLanguage,
  translateText,
  type LanguageCode,
} from './translate';

interface LanguageContextValue {
  language: LanguageCode;
  setLanguage: (language: LanguageCode) => void;
  languages: LanguageOption[];
}

const LanguageContext = createContext<LanguageContextValue | null>(null);
const TITLE_KEY = 'APIFLOW · 统一 AI 资源交易前台';

const readInitialLanguage = (): LanguageCode => {
  if (typeof window !== 'undefined') {
    try {
      const fromQuery = new URLSearchParams(window.location.search).get('lang');
      if (isLanguageCode(fromQuery)) return fromQuery;
      const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isLanguageCode(stored)) return stored;
    } catch {
      // Ignore storage / URL access failures and use the default language.
    }
  }
  return 'zh-CN';
};

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const initial = readInitialLanguage();
    setRuntimeLanguage(initial);
    return initial;
  });

  useEffect(() => {
    setRuntimeLanguage(language);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage failures.
    }
    const option = LANGUAGES.find((item) => item.code === language);
    document.documentElement.lang = option?.htmlLang ?? language;
    document.title =
      language === 'zh-CN' ? TITLE_KEY : translateText(TITLE_KEY, language);
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      languages: LANGUAGES,
      setLanguage: (next) => {
        setRuntimeLanguage(next);
        setLanguageState(next);
        try {
          window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
          const url = new URL(window.location.href);
          if (url.searchParams.has('lang')) {
            url.searchParams.set('lang', next);
            window.history.replaceState(null, '', url.toString());
          }
        } catch {
          // Ignore storage failures.
        }
      },
    }),
    [language],
  );

  return (
    <LanguageContext.Provider value={value}>
      <Fragment key={language}>{children}</Fragment>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
}
