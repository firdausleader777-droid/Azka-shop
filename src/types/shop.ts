import { Timestamp } from 'firebase/firestore';

export const STORE_ID = 'azka-shop';
export const OWNER_EMAIL = 'firdauss34m4n@gmail.com';
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export const MAX_LEN = {
  SKU: 40,
  PRODUCT_NAME: 100,
  UNIT_LABEL: 40,
  CUSTOMER_NAME: 80,
  NOTE: 160,
  STORE_NAME: 80,
  ADDRESS: 200,
  PHONE: 30,
  FOOTER: 200,
  DEVICE_LABEL: 40,
  MAX_SELL_UNITS: 6,
} as const;

export const PRODUCT_CATEGORIES = [
  'Beras & Biji',
  'Minyak & Cairan',
  'Gula & Tepung',
  'Bumbu & Dapur',
  'Minuman & Lainnya',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const BASE_UNITS = ['kg', 'liter', 'pcs'] as const;
export type BaseUnit = (typeof BASE_UNITS)[number];

export const SELL_UNIT_TYPES = ['kg', 'liter', 'karung', 'pcs'] as const;
export type SellUnitType = (typeof SELL_UNIT_TYPES)[number];

export const PAYMENT_METHODS = ['Tunai', 'QRIS', 'Transfer'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface SellUnit {
  id: string;
  label: string;
  unitType: SellUnitType;
  conversionFactor: number;
  price: number;
}

export interface Product {
  id: string;
  storeId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  baseUnit: BaseUnit;
  stockBase: number;
  minStockBase: number;
  costPricePerBase: number;
  sellUnits: SellUnit[];
  isActive: boolean;
  createdBy: string;
  updatedBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: 'owner' | 'staff';
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StoreSettings {
  storeId: string;
  storeName: string;
  address: string;
  phone: string;
  receiptFooter: string;
  updatedBy?: string;
  updatedAt?: Timestamp;
}

export interface CartItem {
  cartKey: string;
  product: Product;
  sellUnit: SellUnit;
  quantity: number;
}

export interface Transaction {
  id: string;
  storeId: string;
  receiptNumber: string;
  cashierId: string;
  cashierName: string;
  customerName: string;
  paymentMethod: PaymentMethod;
  subtotal: number;
  discount: number;
  totalAmount: number;
  amountPaid: number;
  changeAmount: number;
  itemCount: number;
  status: 'completed' | 'voided';
  deviceLabel?: string;
  createdAt?: Timestamp;
}

export interface TransactionItem {
  id: string;
  storeId: string;
  txId: string;
  cashierId: string;
  productId: string;
  productName: string;
  unitLabel: string;
  unitType: SellUnitType;
  baseUnit: BaseUnit;
  conversionFactor: number;
  quantity: number;
  baseQuantityDeducted: number;
  unitPrice: number;
  lineTotal: number;
}

export interface StockLog {
  id: string;
  storeId: string;
  productId: string;
  productName: string;
  type: 'restock' | 'sale' | 'adjustment';
  unitLabel: string;
  quantityInput: number;
  baseDelta: number;
  stockAfterBase: number;
  note: string;
  staffId: string;
  staffName: string;
  deviceLabel?: string;
  createdAt?: Timestamp;
}

export type ThermalPaperWidth = '58mm' | '80mm';

export interface PrinterConfig {
  paperWidth: ThermalPaperWidth;
  autoPrintAfterCheckout: boolean;
  baudRate: 9600 | 19200 | 38400 | 115200;
  openCashDrawer: boolean;
}
