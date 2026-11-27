import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  BASE_UNITS,
  BaseUnit,
  MAX_LEN,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
  SELL_UNIT_TYPES,
  SellUnit,
  SellUnitType,
  UserProfile,
} from '../types/shop';
import { CONVERSION_PRESETS } from '../utils/conversion';
import { getCategoryTheme } from '../utils/categories';
import { saveProduct } from '../services/firestoreService';

interface ProductFormModalProps {
  product: Product | null;
  staff: UserProfile;
  onClose: () => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  product,
  staff,
  onClose,
}) => {
  const [sku, setSku] = useState(
    product?.sku || `AZK-${Math.floor(1000 + Math.random() * 9000)}`
  );
  const [name, setName] = useState(product?.name || '');
  const [category, setCategory] = useState<ProductCategory>(
    product?.category || 'Beras & Biji'
  );
  const [baseUnit, setBaseUnit] = useState<BaseUnit>(product?.baseUnit || 'kg');
  const [stockBase, setStockBase] = useState(
    product ? String(product.stockBase) : '0'
  );
  const [minStockBase, setMinStockBase] = useState(
    product ? String(product.minStockBase) : '10'
  );
  const [costPricePerBase, setCostPricePerBase] = useState(
    product ? String(product.costPricePerBase) : '0'
  );
  const [isActive, setIsActive] = useState(product ? product.isActive : true);

  const [sellUnits, setSellUnits] = useState<SellUnit[]>(
    product?.sellUnits.length
      ? product.sellUnits
      : [
          {
            id: 'u_default',
            label: '1 Kg',
            unitType: 'kg',
            conversionFactor: 1,
            price: 15000,
          },
        ]
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleBaseUnitChange = (nextBase: BaseUnit) => {
    setBaseUnit(nextBase);
    if (!product && sellUnits.length === 1 && sellUnits[0].id === 'u_default') {
      const label = nextBase === 'kg' ? '1 Kg' : nextBase === 'liter' ? '1 Liter' : '1 Pcs';
      setSellUnits([
        {
          id: 'u_default',
          label,
          unitType: nextBase,
          conversionFactor: 1,
          price: sellUnits[0].price,
        },
      ]);
    }
  };

  const addSellUnitRow = () => {
    if (sellUnits.length >= MAX_LEN.MAX_SELL_UNITS) return;
    const baseLabel = baseUnit === 'kg' ? 'Kg' : baseUnit === 'liter' ? 'Liter' : 'Pcs';
    setSellUnits([
      ...sellUnits,
      {
        id: `u_${Date.now().toString(36)}`,
        label: `1 ${baseLabel}`,
        unitType: baseUnit,
        conversionFactor: 1,
        price: 0,
      },
    ]);
  };

  const applyPreset = (presetIdx: number) => {
    if (sellUnits.length >= MAX_LEN.MAX_SELL_UNITS) return;
    const preset = CONVERSION_PRESETS[presetIdx];
    const basePrice = parseFloat(costPricePerBase) || 0;
    const estimatedPrice =
      basePrice > 0 ? Math.round((basePrice * preset.conversionFactor * 1.12) / 500) * 500 : 0;
    setSellUnits([
      ...sellUnits,
      {
        id: `u_${Date.now().toString(36)}_${presetIdx}`,
        label: preset.label,
        unitType: preset.unitType,
        conversionFactor: preset.conversionFactor,
        price: estimatedPrice,
      },
    ]);
  };

  const updateSellUnit = (index: number, patch: Partial<SellUnit>) => {
    setSellUnits((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const removeSellUnit = (index: number) => {
    if (sellUnits.length <= 1) return;
    setSellUnits((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Nama barang wajib diisi.');
      return;
    }
    if (!sku.trim()) {
      setError('Kode SKU wajib diisi.');
      return;
    }
    if (sellUnits.some((u) => !u.label.trim() || u.conversionFactor <= 0 || u.price < 0)) {
      setError('Pastikan semua satuan jual memiliki label, konversi > 0, dan harga valid.');
      return;
    }

    setSaving(true);
    try {
      await saveProduct(
        {
          id: product?.id,
          sku: sku.trim(),
          name: name.trim(),
          category,
          baseUnit,
          stockBase: Math.max(0, parseFloat(stockBase) || 0),
          minStockBase: Math.max(0, parseFloat(minStockBase) || 0),
          costPricePerBase: Math.max(0, parseFloat(costPricePerBase) || 0),
          sellUnits,
          isActive,
        },
        staff
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan barang.');
    } finally {
      setSaving(false);
    }
  };

  const relevantPresets = CONVERSION_PRESETS.filter((p) => p.suggestedBase === baseUnit);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {product ? 'Ubah Data Barang' : 'Tambah Barang Baru'}
            </h2>
            <p className="text-xs text-slate-500">
              Atur stok dasar dan daftar konversi satuan jual (liter, kg, karung, pcs)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Barang
              </label>
              <input
                type="text"
                required
                maxLength={MAX_LEN.PRODUCT_NAME}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Beras Pandan Wangi"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kode SKU / Barcode
              </label>
              <input
                type="text"
                required
                maxLength={MAX_LEN.SKU}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="BRS-001"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {getCategoryTheme(cat).label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Satuan Dasar Penyimpanan Stok
              </label>
              <select
                value={baseUnit}
                onChange={(e) => handleBaseUnitChange(e.target.value as BaseUnit)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {BASE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u === 'kg' ? 'Kilogram (Kg)' : u === 'liter' ? 'Liter (L)' : 'Satuan (Pcs)'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Stok Saat Ini ({baseUnit})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={stockBase}
                onChange={(e) => setStockBase(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Batas Peringatan ({baseUnit})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={minStockBase}
                onChange={(e) => setMinStockBase(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Harga Modal / {baseUnit} (Rp)
              </label>
              <input
                type="number"
                min="0"
                step="100"
                value={costPricePerBase}
                onChange={(e) => setCostPricePerBase(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          {/* Multi-unit conversion section */}
          <div className="border-t border-slate-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Satuan Jual &amp; Konversi ({sellUnits.length}/{MAX_LEN.MAX_SELL_UNITS})
                </h3>
                <p className="text-xs text-slate-500">
                  Faktor konversi adalah jumlah satuan dasar ({baseUnit}) yang berkurang setiap 1 unit terjual.
                </p>
              </div>
              <button
                type="button"
                onClick={addSellUnitRow}
                disabled={sellUnits.length >= MAX_LEN.MAX_SELL_UNITS}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Satuan
              </button>
            </div>

            {sellUnits.length < MAX_LEN.MAX_SELL_UNITS && relevantPresets.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mb-3">
                <span className="text-xs text-slate-500 mr-1">Tambah cepat:</span>
                {relevantPresets.map((preset) => {
                  const globalIdx = CONVERSION_PRESETS.indexOf(preset);
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyPreset(globalIdx)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      + {preset.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-2.5">
              {sellUnits.map((unit, idx) => (
                <div
                  key={unit.id}
                  className="grid grid-cols-12 gap-2 items-end p-3 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <div className="col-span-12 sm:col-span-4">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Label Satuan
                    </label>
                    <input
                      type="text"
                      maxLength={MAX_LEN.UNIT_LABEL}
                      value={unit.label}
                      onChange={(e) => updateSellUnit(idx, { label: e.target.value })}
                      placeholder="1 Karung (25 Kg)"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Tipe
                    </label>
                    <select
                      value={unit.unitType}
                      onChange={(e) =>
                        updateSellUnit(idx, { unitType: e.target.value as SellUnitType })
                      }
                      className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      {SELL_UNIT_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      = {baseUnit}
                    </label>
                    <input
                      type="number"
                      min="0.001"
                      step="any"
                      value={unit.conversionFactor}
                      onChange={(e) =>
                        updateSellUnit(idx, {
                          conversionFactor: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Harga Jual (Rp)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={unit.price}
                      onChange={(e) =>
                        updateSellUnit(idx, { price: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeSellUnit(idx)}
                      disabled={sellUnits.length <= 1}
                      aria-label="Hapus satuan"
                      className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              Tampilkan barang ini di halaman Kasir
            </label>
          </div>
        </form>

        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="px-5 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {saving ? 'Menyimpan...' : product ? 'Simpan Perubahan' : 'Simpan Barang'}
          </button>
        </div>
      </div>
    </div>
  );
};
