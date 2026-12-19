import type { Category, Language, PaymentMethod, Transaction, TransactionType } from '../types/budget';
import { formatDisplayDate } from './dates';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface CsvExportHeaders {
  date: string;
  type: string;
  amount: string;
  currency: string;
  category: string;
  paymentMethod: string;
  description: string;
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  categories: Category[],
  paymentMethods: PaymentMethod[],
  language: Language,
  headers: CsvExportHeaders,
  typeLabels: Record<TransactionType, string>,
  resolveCategoryName: (cat: Category | undefined, lang: Language) => string,
  resolvePaymentName: (pm: PaymentMethod | undefined, lang: Language) => string
): void {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const pmMap = new Map(paymentMethods.map((p) => [p.id, p]));

  const headerRow = [
    headers.date,
    headers.type,
    headers.amount,
    headers.currency,
    headers.category,
    headers.paymentMethod,
    headers.description,
  ]
    .map(escapeCsvCell)
    .join(',');

  const rows = transactions.map((tx) => {
    const isTransfer = tx.type === 'transfer';
    const categoryName = isTransfer
      ? '—'
      : resolveCategoryName(catMap.get(tx.categoryId), language);
    const fromPaymentName = resolvePaymentName(pmMap.get(tx.paymentMethodId), language);
    const paymentName =
      isTransfer && tx.toPaymentMethodId
        ? `${fromPaymentName} → ${resolvePaymentName(pmMap.get(tx.toPaymentMethodId), language)}`
        : fromPaymentName;
    const typeLabel = typeLabels[tx.type] ?? tx.type;

    return [
      formatDisplayDate(tx.transactionDate, language),
      typeLabel,
      tx.amount,
      tx.currency,
      categoryName,
      paymentName,
      tx.description,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // UTF-8 BOM ensures Microsoft Excel opens Cyrillic and Vietnamese diacritics cleanly
  const csvContent = '\uFEFF' + [headerRow, ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `easybudget_transactions_${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
