import React, { useState } from 'react';
import { Calculator, X } from 'lucide-react';
import {
  calculateCommodityConversion,
  formatNumberId,
  SUBSTANCE_DENSITIES,
} from '../utils/conversion';

interface UnitConverterModalProps {
  onClose: () => void;
}

export const UnitConverterModal: React.FC<UnitConverterModalProps> = ({ onClose }) => {
  const [selectedSubstanceId, setSelectedSubstanceId] = useState(SUBSTANCE_DENSITIES[0].id);
  const [amount, setAmount] = useState<string>('1');
  const [fromUnit, setFromUnit] = useState<'kg' | 'liter' | 'karung25' | 'karung50'>('karung25');

  const substance =
    SUBSTANCE_DENSITIES.find((s) => s.id === selectedSubstanceId) ?? SUBSTANCE_DENSITIES[0];

  const numericAmount = parseFloat(amount) || 0;
  const result = calculateCommodityConversion(numericAmount, fromUnit, substance.kgPerLiter);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Kalkulator Konversi Satuan
              </h2>
              <p className="text-xs text-slate-500">
                Liter · Kilogram · Karung 25 Kg · Karung 50 Kg
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kalkulator"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Jenis Bahan / Komoditas
            </label>
            <select
              value={selectedSubstanceId}
              onChange={(e) => setSelectedSubstanceId(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {SUBSTANCE_DENSITIES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jumlah
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                placeholder="1"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Dari Satuan
              </label>
              <select
                value={fromUnit}
                onChange={(e) =>
                  setFromUnit(e.target.value as 'kg' | 'liter' | 'karung25' | 'karung50')
                }
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                <option value="karung25">Karung (25 Kg)</option>
                <option value="karung50">Karung (50 Kg)</option>
                <option value="kg">Kilogram (Kg)</option>
                <option value="liter">Liter (Takaran)</option>
              </select>
            </div>
          </div>

          {/* Conversion Grid */}
          <div className="border-t border-slate-200 pt-4">
            <p className="text-xs font-semibold text-slate-700 mb-3">
              Hasil Setara Konversi
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Berat (Kilogram)</div>
                <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">
                  {formatNumberId(result.kg, 2)} Kg
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Volume / Takaran</div>
                <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">
                  {formatNumberId(result.liter, 2)} Liter
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Karung Sedang (25 Kg)</div>
                <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">
                  {formatNumberId(result.karung25, 2)} Karung
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="text-xs text-slate-500">Karung Besar (50 Kg)</div>
                <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">
                  {formatNumberId(result.karung50, 2)} Karung
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
