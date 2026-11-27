import React, { useState } from 'react';
import { PackagePlus, X } from 'lucide-react';
import { MAX_LEN, Product, UserProfile } from '../types/shop';
import { convertToBase, formatNumberId } from '../utils/conversion';
import { adjustProductStock } from '../services/firestoreService';

interface RestockModalProps {
  product: Product;
  staff: UserProfile;
  deviceLabel: string;
  onClose: () => void;
}

export const RestockModal: React.FC<RestockModalProps> = ({
  product,
  staff,
  deviceLabel,
  onClose,
}) => {
  const [mode, setMode] = useState<'restock' | 'adjustment'>('restock');
  const [selectedUnitId, setSelectedUnitId] = useState(
    product.sellUnits.find((u) => u.conversionFactor > 1)?.id ||
      product.sellUnits[0]?.id ||
      ''
  );
  const [quantity, setQuantity] = useState('1');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedUnit =
    product.sellUnits.find((u) => u.id === selectedUnitId) ||
    product.sellUnits[0] || {
      id: 'base',
      label: product.baseUnit,
      unitType: product.baseUnit,
      conversionFactor: 1,
      price: 0,
    };

  const numQty = parseFloat(quantity) || 0;
  const baseDelta =
    mode === 'restock'
      ? convertToBase(Math.abs(numQty), selectedUnit.conversionFactor)
      : convertToBase(numQty, selectedUnit.conversionFactor);
  const projectedStock = Math.max(0, product.stockBase + baseDelta);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (numQty === 0) {
      setError('Masukkan jumlah stok yang valid.');
      return;
    }

    setSaving(true);
    try {
      await adjustProductStock({
        product,
        mode,
        unitLabel: selectedUnit.label,
        conversionFactor: selectedUnit.conversionFactor,
        quantityInput: numQty,
        note: note.trim(),
        staff,
        deviceLabel,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui stok.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <PackagePlus className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Tambah / Koreksi Stok
              </h2>
              <p className="text-xs text-slate-500 truncate max-w-[260px]">
                {product.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal stok"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('restock')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'restock'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Barang Masuk (Restok)
            </button>
            <button
              type="button"
              onClick={() => setMode('adjustment')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'adjustment'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Koreksi / Susut (+/-)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Satuan Input
              </label>
              <select
                value={selectedUnitId}
                onChange={(e) => setSelectedUnitId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              >
                {product.sellUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label} ({u.conversionFactor} {product.baseUnit})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jumlah {mode === 'adjustment' ? '(bisa minus)' : ''}
              </label>
              <input
                type="number"
                step="any"
                min={mode === 'restock' ? '0.01' : undefined}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Stok saat ini</span>
              <span className="font-mono font-medium">
                {formatNumberId(product.stockBase)} {product.baseUnit}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Konversi perubahan</span>
              <span
                className={`font-mono font-semibold ${
                  baseDelta >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {baseDelta >= 0 ? '+' : ''}
                {formatNumberId(baseDelta)} {product.baseUnit}
              </span>
            </div>
            <div className="flex justify-between text-slate-900 font-semibold border-t border-slate-200 pt-1.5">
              <span>Perkiraan stok akhir</span>
              <span className="font-mono">
                {formatNumberId(projectedStock)} {product.baseUnit}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catatan (opsional)
            </label>
            <input
              type="text"
              maxLength={MAX_LEN.NOTE}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Kiriman agen beras pagi"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Stok'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
