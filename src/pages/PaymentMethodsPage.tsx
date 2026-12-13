import { useState, type FormEvent } from 'react';
import { Banknote, CreditCard, Landmark, Pencil, Plus, Power, Smartphone, Wallet, X } from 'lucide-react';
import { resolvePaymentMethodName } from '../i18n';
import type { TranslationDictionary } from '../i18n/types';
import type { PaymentMethodInput } from '../services/budgetService';
import type { AppSection, Language, PaymentMethod, PaymentMethodType } from '../types/budget';

interface PaymentMethodsPageProps {
  paymentMethods: PaymentMethod[];
  language: Language;
  dict: TranslationDictionary;
  onAdd: (input: PaymentMethodInput) => Promise<boolean> | boolean | void;
  onUpdate: (id: string, input: PaymentMethodInput) => Promise<boolean> | boolean | void;
  onToggleActive: (pm: PaymentMethod) => Promise<void> | void;
  onNavigate: (section: AppSection) => void;
}

const PM_TYPES: PaymentMethodType[] = ['bank', 'card', 'cash', 'ewallet', 'other'];

function PaymentTypeIcon({ type }: { type: PaymentMethodType }) {
  switch (type) {
    case 'bank':
      return <Landmark size={18} />;
    case 'card':
      return <CreditCard size={18} />;
    case 'cash':
      return <Banknote size={18} />;
    case 'ewallet':
      return <Smartphone size={18} />;
    default:
      return <Wallet size={18} />;
  }
}

export function PaymentMethodsPage({
  paymentMethods,
  language,
  dict,
  onAdd,
  onUpdate,
  onToggleActive,
  onNavigate,
}: PaymentMethodsPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<PaymentMethodType>('bank');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setType('bank');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (pm: PaymentMethod) => {
    setEditing(pm);
    setName(resolvePaymentMethodName(pm, language));
    setType(pm.type);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!name.trim()) {
      setError(dict.paymentMethodsPage.errors.requiredName);
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = editing
        ? await onUpdate(editing.id, { name: name.trim(), type })
        : await onAdd({ name: name.trim(), type });
      if (ok !== false) {
        setModalOpen(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mobile Sub-nav between Categories and Payment Methods */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 md:hidden">
        <button
          type="button"
          onClick={() => onNavigate('categories')}
          className="min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600"
        >
          {dict.nav.categories}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('paymentMethods')}
          className="min-h-[40px] rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-xs"
        >
          {dict.nav.paymentMethods}
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {dict.paymentMethodsPage.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{dict.paymentMethodsPage.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Plus size={16} />
          <span>{dict.paymentMethodsPage.addButton}</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="divide-y divide-slate-100">
          {paymentMethods.map((pm) => (
            <div
              key={pm.id}
              className={`flex items-center justify-between gap-4 px-4 py-4 sm:px-6 ${
                pm.isActive ? '' : 'bg-slate-50/70 opacity-65'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <PaymentTypeIcon type={pm.type} />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">
                    {resolvePaymentMethodName(pm, language)}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                    <span>{dict.paymentMethodTypes[pm.type]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{pm.isActive ? dict.common.active : dict.common.disabled}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(pm)}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <Pencil size={15} />
                  <span className="ml-1.5 hidden sm:inline">{dict.common.edit}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleActive(pm)}
                  className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border px-3 text-xs font-medium transition-colors ${
                    pm.isActive
                      ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  }`}
                >
                  <Power size={15} />
                  <span className="ml-1.5 hidden sm:inline">
                    {pm.isActive ? dict.common.disable : dict.common.enable}
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 shadow-xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editing ? dict.paymentMethodsPage.editTitle : dict.paymentMethodsPage.addTitle}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  {dict.paymentMethodsPage.nameLabel} *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={dict.paymentMethodsPage.namePlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  {dict.paymentMethodsPage.typeLabel}
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as PaymentMethodType)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-emerald-600"
                >
                  {PM_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {dict.paymentMethodTypes[t]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {dict.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[44px] rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {isSubmitting ? dict.common.saving : dict.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
