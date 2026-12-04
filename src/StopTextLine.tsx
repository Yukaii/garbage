import type { StopText } from './i18n/stopTranslations';

/**
 * A piece of stop data: the translation, and the Chinese original underneath in smaller text
 * (street signs and locals use the Chinese). Untranslated values show just the Chinese.
 */
export function StopTextLine({
  value,
  className = '',
  originalClassName = 'text-[11px] text-neutral-500 dark:text-neutral-400',
  as: Tag = 'span',
}: {
  value: StopText;
  className?: string;
  originalClassName?: string;
  as?: 'span' | 'p' | 'h3';
}) {
  return (
    <Tag className={className} lang={value.lang}>
      {value.text}
      {value.original && (
        <span className={`block font-normal ${originalClassName}`} lang="zh-Hant-TW">
          {value.original}
        </span>
      )}
    </Tag>
  );
}
