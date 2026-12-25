import { ChevronDown, Languages } from 'lucide-react';
import { cn } from '../lib/format';
import { useLanguage } from '../i18n/LanguageProvider';

export function LanguageSwitcher({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { language, setLanguage, languages } = useLanguage();
  return (
    <label className={cn('language-switcher', compact && 'language-switcher--compact', className)}>
      <Languages size={15} aria-hidden="true" />
      <span className="sr-only">切换语言</span>
      <select
        value={language}
        onChange={(event) => setLanguage(event.target.value as typeof language)}
        aria-label="选择界面语言"
      >
        {languages.map((item) => (
          <option key={item.code} value={item.code} translate="no">
            {item.label}
          </option>
        ))}
      </select>
      <ChevronDown size={14} aria-hidden="true" />
    </label>
  );
}
