import translations from './translations.json';
import { GLOSSARY } from './glossary';

export type LanguageCode =
  | 'zh-CN'
  | 'en'
  | 'ja'
  | 'ko'
  | 'es'
  | 'fr'
  | 'ru'
  | 'vi'
  | 'id';

const dictionaries = translations as Record<string, Record<string, string>>;
const glossary = GLOSSARY as Record<string, Record<string, string>>;

const lookup = (key: string, language: LanguageCode): string | undefined => {
  const languageGlossary = glossary[language];
  if (languageGlossary && Object.prototype.hasOwnProperty.call(languageGlossary, key)) {
    return languageGlossary[key];
  }
  const languageDictionary = dictionaries[language];
  if (languageDictionary && Object.prototype.hasOwnProperty.call(languageDictionary, key)) {
    return languageDictionary[key];
  }
  return undefined;
};
const CJK = /[\u3400-\u9fff]/;
const NO_TRANSLATE = new Set(['APIFLOW', 'APIKEY', 'paofu.one']);
const LATIN_PUNCTUATION: Record<string, string> = {
  '。': '.',
  '，': ', ',
  '、': ', ',
  '：': ': ',
  '；': '; ',
  '！': '!',
  '？': '?',
  '（': ' (',
  '）': ') ',
  '「': '"',
  '」': '"',
  '《': '"',
  '》': '"',
};
const LATIN_PUNCTUATION_RE = /[。，、：；！？（）「」《》]/g;

const normalizePunctuation = (text: string, language: LanguageCode) => {
  if (language === 'zh-CN' || language === 'ja') return text;
  return text.replace(
    LATIN_PUNCTUATION_RE,
    (char) => LATIN_PUNCTUATION[char] ?? char,
  );
};

let currentLanguage: LanguageCode = 'zh-CN';

export const setRuntimeLanguage = (language: LanguageCode) => {
  currentLanguage = language;
};

export const getRuntimeLanguage = () => currentLanguage;

export const normalizeMessage = (text: string) =>
  text.replace(/\s+/g, ' ').trim();

export const translateText = (
  text: string,
  language: LanguageCode = currentLanguage,
): string => {
  if (!text || language === 'zh-CN') return text;
  if (!CJK.test(text)) return normalizePunctuation(text, language);
  const key = normalizeMessage(text);
  if (!key || NO_TRANSLATE.has(key)) return text;
  const translated = lookup(key, language);
  if (translated !== undefined) return normalizePunctuation(translated, language);
  const fallback = lookup(key, 'en');
  return normalizePunctuation(fallback ?? text, language);
};

export const translateTextPreserveWhitespace = (
  text: string,
  language: LanguageCode = currentLanguage,
): string => {
  if (language === 'zh-CN' || !text) return text;
  const match = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match) return translateText(text, language);
  const [, leading, core, trailing] = match;
  if (!CJK.test(core)) {
    return `${leading}${normalizePunctuation(core, language)}${trailing}`;
  }
  const key = normalizeMessage(core);
  if (!key || NO_TRANSLATE.has(key)) return text;
  const translated = lookup(key, language) ?? lookup(key, 'en');
  if (translated === undefined) {
    return `${leading}${normalizePunctuation(core, language)}${trailing}`;
  }
  return `${leading}${normalizePunctuation(translated, language)}${trailing}`;
};
