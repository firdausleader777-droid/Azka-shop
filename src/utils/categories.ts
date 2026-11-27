import React from 'react';
import { CupSoda, Droplets, Egg, Package2, Wheat } from 'lucide-react';
import { ProductCategory } from '../types/shop';

export interface CategoryTheme {
  id: ProductCategory;
  label: string;
  shortHint: string;
  icon: React.ComponentType<{ className?: string }>;
  activeButton: string;
  inactiveButton: string;
  cardTopBorder: string;
  textAccent: string;
  dotColor: string;
}

export const CATEGORY_THEMES: Record<ProductCategory, CategoryTheme> = {
  'Beras & Biji': {
    id: 'Beras & Biji',
    label: 'Beras & Biji-bijian',
    shortHint: 'Beras, kacang, biji',
    icon: Wheat,
    activeButton: 'bg-amber-600 text-white border-amber-600 shadow-sm',
    inactiveButton:
      'bg-amber-50/80 text-amber-900 border-amber-200 hover:bg-amber-100 hover:border-amber-300',
    cardTopBorder: 'border-t-2 border-t-amber-500',
    textAccent: 'text-amber-700',
    dotColor: 'bg-amber-500',
  },
  'Minyak & Cairan': {
    id: 'Minyak & Cairan',
    label: 'Minyak & Cairan',
    shortHint: 'Minyak goreng, kecap',
    icon: Droplets,
    activeButton: 'bg-orange-600 text-white border-orange-600 shadow-sm',
    inactiveButton:
      'bg-orange-50/80 text-orange-900 border-orange-200 hover:bg-orange-100 hover:border-orange-300',
    cardTopBorder: 'border-t-2 border-t-orange-500',
    textAccent: 'text-orange-700',
    dotColor: 'bg-orange-500',
  },
  'Gula & Tepung': {
    id: 'Gula & Tepung',
    label: 'Gula & Tepung',
    shortHint: 'Gula pasir, terigu',
    icon: Package2,
    activeButton: 'bg-sky-600 text-white border-sky-600 shadow-sm',
    inactiveButton:
      'bg-sky-50/80 text-sky-900 border-sky-200 hover:bg-sky-100 hover:border-sky-300',
    cardTopBorder: 'border-t-2 border-t-sky-500',
    textAccent: 'text-sky-700',
    dotColor: 'bg-sky-500',
  },
  'Bumbu & Dapur': {
    id: 'Bumbu & Dapur',
    label: 'Telur, Bumbu & Gas',
    shortHint: 'Telur, LPG, bumbu',
    icon: Egg,
    activeButton: 'bg-rose-600 text-white border-rose-600 shadow-sm',
    inactiveButton:
      'bg-rose-50/80 text-rose-900 border-rose-200 hover:bg-rose-100 hover:border-rose-300',
    cardTopBorder: 'border-t-2 border-t-rose-500',
    textAccent: 'text-rose-700',
    dotColor: 'bg-rose-500',
  },
  'Minuman & Lainnya': {
    id: 'Minuman & Lainnya',
    label: 'Minuman & Lainnya',
    shortHint: 'Mie, air mineral, snack',
    icon: CupSoda,
    activeButton: 'bg-teal-600 text-white border-teal-600 shadow-sm',
    inactiveButton:
      'bg-teal-50/80 text-teal-900 border-teal-200 hover:bg-teal-100 hover:border-teal-300',
    cardTopBorder: 'border-t-2 border-t-teal-500',
    textAccent: 'text-teal-700',
    dotColor: 'bg-teal-500',
  },
};

export function getCategoryTheme(category: ProductCategory): CategoryTheme {
  return CATEGORY_THEMES[category] ?? CATEGORY_THEMES['Beras & Biji'];
}
