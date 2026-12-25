import type { LanguageCode } from './translate';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  englishLabel: string;
  htmlLang: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'zh-CN', label: '简体中文', englishLabel: 'Chinese (Simplified)', htmlLang: 'zh-CN' },
  { code: 'en', label: 'English', englishLabel: 'English', htmlLang: 'en' },
  { code: 'ja', label: '日本語', englishLabel: 'Japanese', htmlLang: 'ja' },
  { code: 'ko', label: '한국어', englishLabel: 'Korean', htmlLang: 'ko' },
  { code: 'es', label: 'Español', englishLabel: 'Spanish', htmlLang: 'es' },
  { code: 'fr', label: 'Français', englishLabel: 'French', htmlLang: 'fr' },
  { code: 'ru', label: 'Русский', englishLabel: 'Russian', htmlLang: 'ru' },
  { code: 'vi', label: 'Tiếng Việt', englishLabel: 'Vietnamese', htmlLang: 'vi' },
  { code: 'id', label: 'Bahasa Indonesia', englishLabel: 'Indonesian', htmlLang: 'id' },
];

export const LANGUAGE_STORAGE_KEY = 'aiflow_language';
export const LANGUAGE_CODES = LANGUAGES.map((item) => item.code);

export const isLanguageCode = (value: string | null | undefined): value is LanguageCode =>
  !!value && LANGUAGE_CODES.includes(value as LanguageCode);
