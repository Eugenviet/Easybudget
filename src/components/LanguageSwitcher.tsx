import type { Language } from '../types/budget';

interface LanguageSwitcherProps {
  language: Language;
  onChange: (lang: Language) => void;
  compact?: boolean;
}

const LANGUAGES: Array<{ code: Language; label: string }> = [
  { code: 'ru', label: 'RU' },
  { code: 'vi', label: 'VI' },
  { code: 'en', label: 'EN' },
];

export function LanguageSwitcher({
  language,
  onChange,
  compact = false,
}: LanguageSwitcherProps) {
  return (
    <div
      className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5"
      role="group"
      aria-label="Language"
    >
      {LANGUAGES.map((item) => {
        const isActive = item.code === language;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => onChange(item.code)}
            className={`rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
              compact ? 'px-2.5 py-1.5 text-xs' : 'min-h-[36px] px-3 py-1.5 text-xs'
            } ${
              isActive
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
