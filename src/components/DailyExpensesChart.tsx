import { useEffect, useState } from 'react';
import type { TranslationDictionary } from '../i18n/types';
import type { Currency, Language } from '../types/budget';
import type { DailyChartPoint } from '../utils/analytics';
import { formatDisplayDate, formatShortDayLabel } from '../utils/dates';
import { formatCompactMoney, formatMoney } from '../utils/money';

interface DailyExpensesChartProps {
  series: DailyChartPoint[];
  currency: Currency;
  language: Language;
  dict: TranslationDictionary;
  onSelectDate?: (date: string) => void;
}

export function DailyExpensesChart({
  series,
  currency,
  language,
  dict,
  onSelectDate,
}: DailyExpensesChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    setActiveIndex(null);
  }, [series.length]);

  const maxAmount = series.reduce((max, pt) => Math.max(max, pt.amount), 0);
  const hasAnySpend = maxAmount > 0;

  const activePoint =
    activeIndex !== null && series[activeIndex] ? series[activeIndex] : null;

  // Determine label step so X-axis stays uncluttered on 30+ day ranges
  const labelStep =
    series.length <= 8 ? 1 : series.length <= 16 ? 2 : series.length <= 32 ? 5 : 7;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {dict.dashboard.dailyChartTitle}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {dict.dashboard.dailyChartSubtitle}
          </p>
        </div>

        {/* Interactive readout for hovered/tapped bar */}
        <div className="min-h-[24px] text-left sm:text-right">
          {activePoint ? (
            <div className="inline-flex items-center gap-2 text-xs">
              <span className="text-slate-500">
                {formatDisplayDate(activePoint.date, language)}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {formatMoney(activePoint.amount, currency, language)}
              </span>
              <span className="text-slate-400 tabular-nums">
                ({activePoint.count} {dict.common.operationsCount})
              </span>
            </div>
          ) : (
            <span className="text-xs text-slate-400 tabular-nums">
              {series.length > 0 &&
                `${formatShortDayLabel(series[0].date, language)} – ${formatShortDayLabel(
                  series[series.length - 1].date,
                  language
                )}`}
            </span>
          )}
        </div>
      </div>

      {!hasAnySpend ? (
        <div className="mt-6 flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 text-center text-sm text-slate-500">
          {dict.dashboard.noExpensesPeriod}
        </div>
      ) : (
        <div className="mt-6">
          <div className="relative flex h-52 items-end gap-1 sm:gap-1.5">
            {/* Horizontal grid lines */}
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {[1, 0.5, 0].map((ratio) => (
                <div
                  key={ratio}
                  className="flex w-full items-center border-b border-slate-100 last:border-slate-200"
                >
                  <span className="font-mono-tabular -translate-y-2 pr-2 text-[10px] text-slate-400">
                    {ratio === 0
                      ? '0'
                      : formatCompactMoney(maxAmount * ratio, currency, language)}
                  </span>
                </div>
              ))}
            </div>

            {/* Bars */}
            <div className="relative z-10 flex h-full w-full items-end gap-1 pl-10 sm:gap-1.5 sm:pl-12">
              {series.map((point, index) => {
                const heightPct =
                  maxAmount > 0 ? Math.max((point.amount / maxAmount) * 100, point.amount > 0 ? 4 : 0) : 0;
                const isSelected = activeIndex === index;

                return (
                  <button
                    key={point.date}
                    type="button"
                    onMouseEnter={() => setActiveIndex(index)}
                    onFocus={() => setActiveIndex(index)}
                    onClick={() => {
                      setActiveIndex(index);
                      if (onSelectDate && point.amount > 0) {
                        onSelectDate(point.date);
                      }
                    }}
                    className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end focus:outline-none"
                    aria-label={`${formatDisplayDate(point.date, language)}: ${formatMoney(
                      point.amount,
                      currency,
                      language
                    )}`}
                  >
                    <div
                      className={`w-full max-w-[32px] rounded-t-md transition-all duration-150 ${
                        point.amount === 0
                          ? 'h-[2px] bg-slate-200'
                          : isSelected
                            ? 'bg-slate-900'
                            : 'bg-emerald-600/85 group-hover:bg-emerald-600'
                      }`}
                      style={point.amount > 0 ? { height: `${heightPct}%` } : undefined}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* X-axis day labels */}
          <div className="mt-2 flex items-center gap-1 pl-10 sm:gap-1.5 sm:pl-12">
            {series.map((point, idx) => {
              const showLabel =
                idx === 0 || idx === series.length - 1 || idx % labelStep === 0;
              return (
                <div
                  key={point.date}
                  className="min-w-0 flex-1 text-center text-[10px] text-slate-400 tabular-nums"
                >
                  {showLabel ? formatShortDayLabel(point.date, language) : ''}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
