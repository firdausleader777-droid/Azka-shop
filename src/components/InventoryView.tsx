import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Edit3,
  PackagePlus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  PRODUCT_CATEGORIES,
  Product,
  StockLog,
  UserProfile,
} from '../types/shop';
import {
  formatNumberId,
  formatRupiah,
  formatStockBreakdown,
} from '../utils/conversion';
import { removeProduct } from '../services/firestoreService';
import { getCategoryTheme } from '../utils/categories';

interface InventoryViewProps {
  products: Product[];
  stockLogs: StockLog[];
  loading: boolean;
  staff: UserProfile;
  isAdmin: boolean;
  onAddProduct: () => void;
  onEditProduct: (product: Product) => void;
  onRestockProduct: (product: Product) => void;
  onOpenConverter: () => void;
  onSeedStarter: () => Promise<void>;
  seeding: boolean;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  products,
  stockLogs,
  loading,
  isAdmin,
  onAddProduct,
  onEditProduct,
  onRestockProduct,
  onOpenConverter,
  onSeedStarter,
  seeding,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [stockFilter, setStockFilter] = useState<'all' | 'low'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const stats = useMemo(() => {
    const totalSku = products.length;
    const lowStockCount = products.filter(
      (p) => p.stockBase <= p.minStockBase
    ).length;
    const inventoryValue = products.reduce(
      (sum, p) => sum + p.stockBase * p.costPricePerBase,
      0
    );
    return {
      totalSku,
      lowStockCount,
      inventoryValue,
      recentLogsCount: stockLogs.length,
    };
  }, [products, stockLogs]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'Semua' && p.category !== categoryFilter) {
        return false;
      }
      if (stockFilter === 'low' && p.stockBase > p.minStockBase) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter, stockFilter]);

  const handleConfirmDelete = async (id: string) => {
    setDeleting(true);
    try {
      await removeProduct(id);
      setConfirmDeleteId(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 pb-24 lg:pb-8">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Jenis Barang</div>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
            {stats.totalSku}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Perlu Restok</div>
          <div
            className={`text-2xl font-bold font-mono mt-1 ${
              stats.lowStockCount > 0 ? 'text-amber-600' : 'text-emerald-700'
            }`}
          >
            {stats.lowStockCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Estimasi Nilai Modal</div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1 truncate">
            {formatRupiah(stats.inventoryValue)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Mutasi Tercatat</div>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
            {stats.recentLogsCount}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama barang atau SKU..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setStockFilter('all')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                stockFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setStockFilter('low')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                stockFilter === 'low'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Stok Menipis
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenConverter}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calculator className="w-4 h-4 text-emerald-700" />
            Kalkulator Konversi
          </button>
          <button
            type="button"
            onClick={onAddProduct}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Barang
          </button>
        </div>
      </div>

      {/* Color-coded Category Sight Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setCategoryFilter('Semua')}
          className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            categoryFilter === 'Semua'
              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
          }`}
        >
          Semua Kategori
        </button>
        {PRODUCT_CATEGORIES.map((cat) => {
          const theme = getCategoryTheme(cat);
          const CatIcon = theme.icon;
          const isSelected = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSelected ? theme.activeButton : theme.inactiveButton
              }`}
            >
              <CatIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{theme.label}</span>
            </button>
          );
        })}
      </div>

      {/* Product Table / Empty State */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <h3 className="text-base font-semibold text-slate-900 mb-2">
            Belum Ada Data Barang
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto mb-5">
            Tambahkan barang kelontong pertama Anda atau muat contoh katalog dengan konversi liter, kg, dan karungan.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onSeedStarter}
              disabled={seeding}
              className="px-4 py-2.5 text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg cursor-pointer"
            >
              {seeding ? 'Memuat...' : 'Muat 8 Barang Contoh'}
            </button>
            <button
              type="button"
              onClick={onAddProduct}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
            >
              + Tambah Barang Baru
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Barang</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4 text-right">Stok Dasar</th>
                  <th className="py-3 px-4">Konversi &amp; Harga Jual</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredProducts.map((product) => {
                  const stockInfo = formatStockBreakdown(product);
                  const isOut = product.stockBase <= 0;
                  const isLow =
                    !isOut && product.stockBase <= product.minStockBase;
                  const catTheme = getCategoryTheme(product.category);
                  const CatIcon = catTheme.icon;

                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {product.name}
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          {product.sku} · Modal {formatRupiah(product.costPricePerBase)}/{product.baseUnit}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 font-semibold ${catTheme.textAccent}`}>
                          <CatIcon className="w-3.5 h-3.5 shrink-0" />
                          {catTheme.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="font-mono font-semibold text-slate-900">
                          {stockInfo.primary}
                        </div>
                        {stockInfo.equivalent && (
                          <div className="text-xs font-mono text-slate-500">
                            {stockInfo.equivalent}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="space-y-0.5 text-xs">
                          {product.sellUnits.map((u) => (
                            <div
                              key={u.id}
                              className="flex items-center gap-1.5 text-slate-700"
                            >
                              <span className="font-medium">{u.label}</span>
                              <span className="text-slate-400">·</span>
                              <span className="font-mono text-emerald-700 font-semibold">
                                {formatRupiah(u.price)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            isOut
                              ? 'text-red-600'
                              : isLow
                              ? 'text-amber-600'
                              : 'text-emerald-700'
                          }`}
                        >
                          {isOut ? (
                            <AlertCircle className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {isOut ? 'Habis' : isLow ? 'Stok Menipis' : 'Aman'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === product.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(product.id)}
                              disabled={deleting}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onRestockProduct(product)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer"
                              title="Tambah atau koreksi stok"
                            >
                              <PackagePlus className="w-3.5 h-3.5" />
                              Restok
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProduct(product)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
                              aria-label={`Ubah ${product.name}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(product.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                                aria-label={`Hapus ${product.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stock Mutation Audit Feed */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Riwayat Mutasi Stok Terbaru
            </h3>
            <p className="text-xs text-slate-500">
              Pencatatan otomatis restok karungan/literan dan pengurangan kasir
            </p>
          </div>
        </div>

        {stockLogs.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Belum ada catatan mutasi stok.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {stockLogs.slice(0, 12).map((log) => (
              <div
                key={log.id}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">
                    {log.productName}
                  </div>
                  <div className="text-slate-500">
                    {log.type === 'restock'
                      ? 'Barang Masuk'
                      : log.type === 'sale'
                      ? 'Penjualan'
                      : 'Koreksi'}{' '}
                    · {log.note} · Staf: {log.staffName}
                    {log.deviceLabel ? ` (${log.deviceLabel})` : ''}
                  </div>
                </div>
                <div className="text-right font-mono shrink-0">
                  <div
                    className={`font-semibold ${
                      log.baseDelta >= 0 ? 'text-emerald-700' : 'text-slate-900'
                    }`}
                  >
                    {log.baseDelta >= 0 ? '+' : ''}
                    {formatNumberId(log.baseDelta)} (via {formatNumberId(log.quantityInput)} {log.unitLabel})
                  </div>
                  <div className="text-slate-500">
                    Stok akhir: {formatNumberId(log.stockAfterBase)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
