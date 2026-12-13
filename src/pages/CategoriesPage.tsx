import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Power, X } from 'lucide-react';
import {
  AVAILABLE_CATEGORY_COLORS,
  AVAILABLE_CATEGORY_ICONS,
  CategoryIcon,
} from '../components/CategoryIcon';
import { resolveCategoryName } from '../i18n';
import type { TranslationDictionary } from '../i18n/types';
import type { CategoryInput } from '../services/budgetService';
import type { AppSection, Category, CategoryIconKey, Language } from '../types/budget';

interface CategoriesPageProps {
  categories: Category[];
  language: Language;
  dict: TranslationDictionary;
  onAddCategory: (input: CategoryInput) => Promise<boolean> | boolean | void;
  onUpdateCategory: (id: string, input: CategoryInput) => Promise<boolean> | boolean | void;
  onToggleActive: (category: Category) => Promise<void> | void;
  onNavigate: (section: AppSection) => void;
}

export function CategoriesPage({
  categories,
  language,
  dict,
  onAddCategory,
  onUpdateCategory,
  onToggleActive,
  onNavigate,
}: CategoriesPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [nameRu, setNameRu] = useState('');
  const [nameVi, setNameVi] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [color, setColor] = useState(AVAILABLE_CATEGORY_COLORS[0]);
  const [icon, setIcon] = useState<CategoryIconKey>('shopping-basket');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setNameRu('');
    setNameVi('');
    setNameEn('');
    setColor(AVAILABLE_CATEGORY_COLORS[0]);
    setIcon('folder');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setNameRu(cat.nameRu);
    setNameVi(cat.nameVi);
    setNameEn(cat.nameEn);
    setColor(cat.color);
    setIcon(cat.icon);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!nameRu.trim() && !nameVi.trim() && !nameEn.trim()) {
      setError(dict.categoriesPage.errors.atLeastOneName);
      return;
    }

    const input: CategoryInput = {
      nameRu: nameRu.trim(),
      nameVi: nameVi.trim(),
      nameEn: nameEn.trim(),
      color,
      icon,
    };

    setIsSubmitting(true);
    try {
      const ok = editing
        ? await onUpdateCategory(editing.id, input)
        : await onAddCategory(input);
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
          className="min-h-[40px] rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 shadow-xs"
        >
          {dict.nav.categories}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('paymentMethods')}
          className="min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600"
        >
          {dict.nav.paymentMethods}
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            {dict.categoriesPage.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{dict.categoriesPage.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Plus size={16} />
          <span>{dict.categoriesPage.addButton}</span>
        </button>
      </div>

      <p className="text-xs leading-relaxed text-slate-500">
        {dict.categoriesPage.historicalNote}
      </p>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="divide-y divide-slate-100">
          {categories.map((cat) => {
            const primaryName = resolveCategoryName(cat, language);
            const secondaryNames = [
              cat.nameRu && cat.nameRu !== primaryName ? `RU: ${cat.nameRu}` : '',
              cat.nameVi && cat.nameVi !== primaryName ? `VI: ${cat.nameVi}` : '',
              cat.nameEn && cat.nameEn !== primaryName ? `EN: ${cat.nameEn}` : '',
            ].filter(Boolean);

            return (
              <div
                key={cat.id}
                className={`flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 ${
                  cat.isActive ? '' : 'bg-slate-50/70 opacity-65'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${cat.color}18` }}
                  >
                    <CategoryIcon icon={cat.icon} color={cat.color} size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {primaryName}
                      </span>
                      <span className="text-xs text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs text-slate-500 whitespace-nowrap">
                        {cat.isActive ? dict.common.active : dict.common.disabled}
                      </span>
                    </div>
                    {secondaryNames.length > 0 && (
                      <div className="mt-0.5 truncate text-xs text-slate-500">
                        {secondaryNames.join(' · ')}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    title={dict.common.edit}
                  >
                    <Pencil size={15} />
                    <span className="ml-1.5 hidden sm:inline">{dict.common.edit}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleActive(cat)}
                    className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border px-3 text-xs font-medium transition-colors ${
                      cat.isActive
                        ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                    title={cat.isActive ? dict.common.disable : dict.common.enable}
                  >
                    <Power size={15} />
                    <span className="ml-1.5 hidden sm:inline">
                      {cat.isActive ? dict.common.disable : dict.common.enable}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add / Edit Category Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-6 shadow-xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-lg font-semibold text-slate-900">
                {editing ? dict.categoriesPage.editTitle : dict.categoriesPage.addTitle}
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
                  {dict.categoriesPage.nameRuLabel}
                </label>
                <input
                  type="text"
                  value={nameRu}
                  onChange={(e) => setNameRu(e.target.value)}
                  placeholder={dict.categoriesPage.namePlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  {dict.categoriesPage.nameViLabel}
                </label>
                <input
                  type="text"
                  value={nameVi}
                  onChange={(e) => setNameVi(e.target.value)}
                  placeholder={dict.categoriesPage.namePlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600">
                  {dict.categoriesPage.nameEnLabel}
                </label>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder={dict.categoriesPage.namePlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-600">
                  {dict.categoriesPage.colorLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  {AVAILABLE_CATEGORY_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColor(hex)}
                      className={`h-9 w-9 rounded-xl border-2 transition-transform ${
                        color === hex ? 'scale-105 border-slate-900' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={hex}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-slate-600">
                  {dict.categoriesPage.iconLabel}
                </label>
                <div className="grid grid-cols-8 gap-2">
                  {AVAILABLE_CATEGORY_ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setIcon(ic)}
                      className={`flex h-10 items-center justify-center rounded-xl border transition-colors ${
                        icon === ic
                          ? 'border-emerald-600 bg-emerald-50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <CategoryIcon icon={ic} color={color} size={18} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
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
