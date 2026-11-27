import { BaseUnit, Product, SellUnitType } from '../types/shop';

export function roundQty(value: number): number {
  return Math.round((value + Number.EPSILON) * 1000) / 1000;
}

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  return 'Rp ' + rounded.toLocaleString('id-ID');
}

export function formatNumberId(value: number, maxDecimals = 2): string {
  const rounded = roundQty(value);
  return rounded.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  });
}

export function convertToBase(quantity: number, conversionFactor: number): number {
  return roundQty(quantity * conversionFactor);
}

export function convertFromBase(stockBase: number, conversionFactor: number): number {
  if (conversionFactor <= 0) return 0;
  return roundQty(stockBase / conversionFactor);
}

export function getBaseUnitLabel(unit: BaseUnit): string {
  if (unit === 'kg') return 'Kg';
  if (unit === 'liter') return 'Liter';
  return 'Pcs';
}

/**
 * Formats stock in base unit plus the largest bulk/karung/jerigen/dus equivalent if applicable.
 */
export function formatStockBreakdown(product: Product): {
  primary: string;
  equivalent: string | null;
} {
  const baseLabel = getBaseUnitLabel(product.baseUnit);
  const primary = `${formatNumberId(product.stockBase)} ${baseLabel}`;

  const bulkUnit = [...product.sellUnits]
    .filter((u) => u.conversionFactor > 1)
    .sort((a, b) => b.conversionFactor - a.conversionFactor)[0];

  if (!bulkUnit) {
    return { primary, equivalent: null };
  }

  const bulkCount = convertFromBase(product.stockBase, bulkUnit.conversionFactor);
  const wholeUnits = Math.floor(bulkCount);
  const remainderBase = roundQty(product.stockBase - wholeUnits * bulkUnit.conversionFactor);

  if (wholeUnits <= 0) {
    return {
      primary,
      equivalent: `${formatNumberId(bulkCount, 2)} ${bulkUnit.label}`,
    };
  }

  if (remainderBase > 0.001) {
    return {
      primary,
      equivalent: `${wholeUnits} ${bulkUnit.label} + ${formatNumberId(remainderBase)} ${baseLabel}`,
    };
  }

  return {
    primary,
    equivalent: `${wholeUnits} ${bulkUnit.label}`,
  };
}

export interface UnitPreset {
  label: string;
  unitType: SellUnitType;
  conversionFactor: number;
  suggestedBase: BaseUnit;
  description: string;
}

export const CONVERSION_PRESETS: UnitPreset[] = [
  {
    label: '1 Kg',
    unitType: 'kg',
    conversionFactor: 1,
    suggestedBase: 'kg',
    description: 'Satuan dasar 1 Kilogram',
  },
  {
    label: '½ Kg (500g)',
    unitType: 'kg',
    conversionFactor: 0.5,
    suggestedBase: 'kg',
    description: 'Setengah kilogram (0.5 Kg)',
  },
  {
    label: '1 Liter (Beras)',
    unitType: 'liter',
    conversionFactor: 0.8,
    suggestedBase: 'kg',
    description: 'Takaran 1 liter beras ≈ 0.8 Kg',
  },
  {
    label: '1 Karung (25 Kg)',
    unitType: 'karung',
    conversionFactor: 25,
    suggestedBase: 'kg',
    description: 'Karung sedang = 25 Kg',
  },
  {
    label: '1 Karung (50 Kg)',
    unitType: 'karung',
    conversionFactor: 50,
    suggestedBase: 'kg',
    description: 'Karung besar = 50 Kg',
  },
  {
    label: '1 Liter',
    unitType: 'liter',
    conversionFactor: 1,
    suggestedBase: 'liter',
    description: 'Satuan dasar 1 Liter',
  },
  {
    label: '1 Kg (Minyak)',
    unitType: 'kg',
    conversionFactor: 1.1,
    suggestedBase: 'liter',
    description: 'Timbangan 1 Kg minyak ≈ 1.1 Liter',
  },
  {
    label: '1 Jerigen (18 L)',
    unitType: 'karung',
    conversionFactor: 18,
    suggestedBase: 'liter',
    description: 'Kemasan besar = 18 Liter',
  },
  {
    label: '1 Pcs',
    unitType: 'pcs',
    conversionFactor: 1,
    suggestedBase: 'pcs',
    description: 'Eceran per buah / botol / tabung',
  },
  {
    label: '1 Dus (24 Pcs)',
    unitType: 'karung',
    conversionFactor: 24,
    suggestedBase: 'pcs',
    description: '1 Dus isi 24 pcs',
  },
];

export interface SubstanceDensity {
  id: string;
  name: string;
  kgPerLiter: number;
  sackKg: number;
}

export const SUBSTANCE_DENSITIES: SubstanceDensity[] = [
  { id: 'beras', name: 'Beras (1 L ≈ 0.80 Kg)', kgPerLiter: 0.8, sackKg: 25 },
  { id: 'minyak', name: 'Minyak Goreng (1 L ≈ 0.91 Kg)', kgPerLiter: 0.91, sackKg: 18 },
  { id: 'gula', name: 'Gula Pasir (1 L ≈ 0.85 Kg)', kgPerLiter: 0.85, sackKg: 50 },
  { id: 'tepung', name: 'Tepung Terigu (1 L ≈ 0.59 Kg)', kgPerLiter: 0.59, sackKg: 25 },
  { id: 'air', name: 'Air / Cairan Murni (1 L = 1.00 Kg)', kgPerLiter: 1.0, sackKg: 19 },
];

export function calculateCommodityConversion(
  amount: number,
  fromUnit: 'kg' | 'liter' | 'karung25' | 'karung50',
  kgPerLiter: number
): { kg: number; liter: number; karung25: number; karung50: number } {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  let kg = 0;

  if (fromUnit === 'kg') {
    kg = safeAmount;
  } else if (fromUnit === 'liter') {
    kg = safeAmount * kgPerLiter;
  } else if (fromUnit === 'karung25') {
    kg = safeAmount * 25;
  } else {
    kg = safeAmount * 50;
  }

  return {
    kg: roundQty(kg),
    liter: roundQty(kgPerLiter > 0 ? kg / kgPerLiter : 0),
    karung25: roundQty(kg / 25),
    karung50: roundQty(kg / 50),
  };
}
