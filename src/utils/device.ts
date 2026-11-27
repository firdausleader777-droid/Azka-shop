import { MAX_LEN } from '../types/shop';

const DEVICE_LABEL_STORAGE_KEY = 'azka_shop_device_label';
export const DEFAULT_DEVICE_LABEL = 'Kasir Web';

export const DEVICE_LABEL_PRESETS = [
  'Kasir Depan',
  'Kasir 2',
  'Tablet Gudang',
  'HP Pemilik',
] as const;

export function sanitizeDeviceLabel(raw: string): string {
  const trimmed = raw.trim().slice(0, MAX_LEN.DEVICE_LABEL);
  return trimmed || DEFAULT_DEVICE_LABEL;
}

export function getStoredDeviceLabel(): string {
  try {
    const saved = localStorage.getItem(DEVICE_LABEL_STORAGE_KEY);
    if (saved && saved.trim()) {
      return saved.trim().slice(0, MAX_LEN.DEVICE_LABEL);
    }
  } catch {
    // Ignore localStorage access failures
  }
  return DEFAULT_DEVICE_LABEL;
}

export function saveDeviceLabel(label: string): string {
  const clean = sanitizeDeviceLabel(label);
  try {
    localStorage.setItem(DEVICE_LABEL_STORAGE_KEY, clean);
  } catch {
    // Ignore storage quota issues
  }
  return clean;
}
