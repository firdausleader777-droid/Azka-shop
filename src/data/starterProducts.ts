import { ProductCategory, BaseUnit, SellUnit } from '../types/shop';

export interface StarterProductTemplate {
  sku: string;
  name: string;
  category: ProductCategory;
  baseUnit: BaseUnit;
  stockBase: number;
  minStockBase: number;
  costPricePerBase: number;
  sellUnits: SellUnit[];
}

export const STARTER_PRODUCTS: StarterProductTemplate[] = [
  {
    sku: 'BRS-PANDAN',
    name: 'Beras Pandan Wangi Premium',
    category: 'Beras & Biji',
    baseUnit: 'kg',
    stockBase: 150,
    minStockBase: 25,
    costPricePerBase: 13800,
    sellUnits: [
      { id: 'u_kg', label: '1 Kg', unitType: 'kg', conversionFactor: 1, price: 15500 },
      { id: 'u_liter', label: '1 Liter (Takaran)', unitType: 'liter', conversionFactor: 0.8, price: 12500 },
      { id: 'u_5kg', label: 'Pack 5 Kg', unitType: 'kg', conversionFactor: 5, price: 76000 },
      { id: 'u_krg25', label: '1 Karung (25 Kg)', unitType: 'karung', conversionFactor: 25, price: 372500 },
      { id: 'u_krg50', label: '1 Karung (50 Kg)', unitType: 'karung', conversionFactor: 50, price: 735000 },
    ],
  },
  {
    sku: 'BRS-IR64',
    name: 'Beras Medium IR 64 Ramos',
    category: 'Beras & Biji',
    baseUnit: 'kg',
    stockBase: 200,
    minStockBase: 50,
    costPricePerBase: 11800,
    sellUnits: [
      { id: 'u_kg', label: '1 Kg', unitType: 'kg', conversionFactor: 1, price: 13500 },
      { id: 'u_liter', label: '1 Liter (Takaran)', unitType: 'liter', conversionFactor: 0.8, price: 11000 },
      { id: 'u_krg25', label: '1 Karung (25 Kg)', unitType: 'karung', conversionFactor: 25, price: 325000 },
      { id: 'u_krg50', label: '1 Karung (50 Kg)', unitType: 'karung', conversionFactor: 50, price: 640000 },
    ],
  },
  {
    sku: 'MYK-KITA',
    name: 'Minyak Goreng Minyakita / Curah',
    category: 'Minyak & Cairan',
    baseUnit: 'liter',
    stockBase: 72,
    minStockBase: 18,
    costPricePerBase: 14500,
    sellUnits: [
      { id: 'u_liter', label: '1 Liter', unitType: 'liter', conversionFactor: 1, price: 16500 },
      { id: 'u_half', label: '½ Liter', unitType: 'liter', conversionFactor: 0.5, price: 8500 },
      { id: 'u_kg', label: '1 Kg (Timbang)', unitType: 'kg', conversionFactor: 1.1, price: 18000 },
      { id: 'u_jerigen', label: '1 Jerigen (18 L)', unitType: 'karung', conversionFactor: 18, price: 288000 },
    ],
  },
  {
    sku: 'GUL-PASIR',
    name: 'Gula Pasir Putih Kristal',
    category: 'Gula & Tepung',
    baseUnit: 'kg',
    stockBase: 100,
    minStockBase: 20,
    costPricePerBase: 15200,
    sellUnits: [
      { id: 'u_kg', label: '1 Kg', unitType: 'kg', conversionFactor: 1, price: 17500 },
      { id: 'u_half', label: '½ Kg (500g)', unitType: 'kg', conversionFactor: 0.5, price: 9000 },
      { id: 'u_quarter', label: '¼ Kg (250g)', unitType: 'kg', conversionFactor: 0.25, price: 4500 },
      { id: 'u_krg50', label: '1 Karung (50 Kg)', unitType: 'karung', conversionFactor: 50, price: 840000 },
    ],
  },
  {
    sku: 'TPG-SEGITIGA',
    name: 'Tepung Terigu Serbaguna',
    category: 'Gula & Tepung',
    baseUnit: 'kg',
    stockBase: 75,
    minStockBase: 15,
    costPricePerBase: 10500,
    sellUnits: [
      { id: 'u_kg', label: '1 Kg', unitType: 'kg', conversionFactor: 1, price: 12500 },
      { id: 'u_half', label: '½ Kg', unitType: 'kg', conversionFactor: 0.5, price: 6500 },
      { id: 'u_krg25', label: '1 Karung (25 Kg)', unitType: 'karung', conversionFactor: 25, price: 295000 },
    ],
  },
  {
    sku: 'TLR-NEGERI',
    name: 'Telur Ayam Negeri Segar',
    category: 'Bumbu & Dapur',
    baseUnit: 'kg',
    stockBase: 45,
    minStockBase: 10,
    costPricePerBase: 25500,
    sellUnits: [
      { id: 'u_kg', label: '1 Kg', unitType: 'kg', conversionFactor: 1, price: 28500 },
      { id: 'u_half', label: '½ Kg', unitType: 'kg', conversionFactor: 0.5, price: 14500 },
      { id: 'u_peti', label: '1 Peti (15 Kg)', unitType: 'karung', conversionFactor: 15, price: 415000 },
    ],
  },
  {
    sku: 'GAS-LPG3',
    name: 'Gas LPG 3 Kg (Refill)',
    category: 'Bumbu & Dapur',
    baseUnit: 'pcs',
    stockBase: 24,
    minStockBase: 5,
    costPricePerBase: 18000,
    sellUnits: [
      { id: 'u_pcs', label: '1 Tabung', unitType: 'pcs', conversionFactor: 1, price: 21000 },
    ],
  },
  {
    sku: 'MIE-GORENG',
    name: 'Mie Instan Goreng Original',
    category: 'Minuman & Lainnya',
    baseUnit: 'pcs',
    stockBase: 120,
    minStockBase: 40,
    costPricePerBase: 2700,
    sellUnits: [
      { id: 'u_pcs', label: '1 Bungkus', unitType: 'pcs', conversionFactor: 1, price: 3200 },
      { id: 'u_5pcs', label: 'Paket 5 Bungkus', unitType: 'pcs', conversionFactor: 5, price: 15500 },
      { id: 'u_dus', label: '1 Dus (40 Pcs)', unitType: 'karung', conversionFactor: 40, price: 120000 },
    ],
  },
];
