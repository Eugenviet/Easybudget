import {
  Banknote,
  Bike,
  Briefcase,
  Coffee,
  Film,
  Folder,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Plane,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  TrendingUp,
  Utensils,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import type { CategoryIconKey } from '../types/budget';

const ICON_MAP: Record<CategoryIconKey, typeof ShoppingBasket> = {
  'shopping-basket': ShoppingBasket,
  utensils: Utensils,
  sparkles: Sparkles,
  home: Home,
  zap: Zap,
  bike: Bike,
  'graduation-cap': GraduationCap,
  shirt: Shirt,
  'heart-pulse': HeartPulse,
  film: Film,
  plane: Plane,
  folder: Folder,
  coffee: Coffee,
  smartphone: Smartphone,
  gift: Gift,
  wrench: Wrench,
  banknote: Banknote,
  briefcase: Briefcase,
  'trending-up': TrendingUp,
  wallet: Wallet,
};

export const AVAILABLE_CATEGORY_ICONS: CategoryIconKey[] = [
  'shopping-basket',
  'utensils',
  'sparkles',
  'home',
  'zap',
  'bike',
  'graduation-cap',
  'shirt',
  'heart-pulse',
  'film',
  'plane',
  'coffee',
  'smartphone',
  'gift',
  'wrench',
  'banknote',
  'briefcase',
  'trending-up',
  'wallet',
  'folder',
];

export const AVAILABLE_CATEGORY_COLORS: string[] = [
  '#059669',
  '#0D9488',
  '#0284C7',
  '#2563EB',
  '#4F46E5',
  '#7C3AED',
  '#DB2777',
  '#DC2626',
  '#EA580C',
  '#D97706',
  '#64748B',
  '#0F172A',
];

interface CategoryIconProps {
  icon: CategoryIconKey;
  color?: string;
  size?: number;
  className?: string;
}

export function CategoryIcon({
  icon,
  color,
  size = 18,
  className = '',
}: CategoryIconProps) {
  const IconComponent = ICON_MAP[icon] ?? Folder;
  return <IconComponent size={size} style={color ? { color } : undefined} className={className} />;
}
