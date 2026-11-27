import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  PackagePlus,
  Printer,
  Users,
} from 'lucide-react';
import {
  Product,
  StockLog,
  Transaction,
  TransactionItem,
  UserProfile,
} from '../types/shop';
import {
  formatNumberId,
  formatRupiah,
  formatStockBreakdown,
} from '../utils/conversion';
import { getCategoryTheme } from '../utils/categories';
import { fetchTransactionItems } from '../services/firestoreService';

interface MonitorViewProps {
  products: Product[];
  transactions: Transaction[];
  stockLogs: StockLog[];
  staffList: UserProfile[];
  loadingProducts: boolean;
  loadingTransactions: boolean;
  onViewReceipt: (tx: Transaction, items: TransactionItem[]) => void;
  onRestockProduct: (product: Product) => void;
  onOpenStaffSettings: () => void;
}

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const MonitorView: React.FC<MonitorViewProps> = ({
  products,
  transactions,
  stockLogs,
  staffList,
  loadingProducts,
  loadingTransactions,
  onViewReceipt,
  onRestockProduct,
  onOpenStaffSettings,
}) => {
  const [txScope, setTxScope] = useState<'today' | 'all'>('today');
  const [stockFilter, setStockFilter] = useState<'critical' | 'out' | 'low'>(
    'critical'
  );
  const [loadingTxId, setLoadingTxId] = useState<string | null>(null);

  const todayKey = getLocalDateKey(new Date());

  const {
    todayCompleted,
    todayTxsAllStatuses,
    todayRevenue,
    avgTicketToday,
    cashierBreakdownToday,
  } = useMemo(() => {
    const todayAll = transactions.filter((t) => {
      const dt = t.createdAt ? t.createdAt.toDate() : new Date();
      return getLocalDateKey(dt) === todayKey;
    });
    const completed = todayAll.filter((t) => t.status === 'completed');
    const revenue = completed.reduce((sum, t) => sum + t.totalAmount, 0);
    const avg = completed.length > 0 ? Math.round(revenue / completed.length) : 0;

    const byCashier = new Map<
      string,
      {
        cashierId: string;
        cashierName: string;
        deviceLabel: string;
        txCount: number;
        revenue: number;
      }
    >();

    for (const tx of completed) {
      const existing = byCashier.get(tx.cashierId) || {
        cashierId: tx.cashierId,
        cashierName: tx.cashierName,
        deviceLabel: tx.deviceLabel || 'Kasir Web',
        txCount: 0,
        revenue: 0,
      };
      existing.txCount += 1;
      existing.revenue += tx.totalAmount;
      if (tx.deviceLabel) {
        existing.deviceLabel = tx.deviceLabel;
      }
      byCashier.set(tx.cashierId, existing);
    }

    const breakdown = Array.from(byCashier.values()).sort(
      (a, b) => b.revenue - a.revenue
    );

    return {
      todayCompleted: completed,
      todayTxsAllStatuses: todayAll,
      todayRevenue: revenue,
      avgTicketToday: avg,
      cashierBreakdownToday: breakdown,
    };
  }, [transactions, todayKey]);

  const { outOfStockProducts, lowStockProducts, filteredCriticalProducts } =
    useMemo(() => {
      const activeItems = products.filter((p) => p.isActive);
      const out = activeItems.filter((p) => p.stockBase <= 0);
      const low = activeItems.filter(
        (p) => p.stockBase > 0 && p.stockBase <= p.minStockBase
      );

      const combined = [...out, ...low].sort((a, b) => {
        if (a.stockBase <= 0 && b.stockBase > 0) return -1;
        if (b.stockBase <= 0 && a.stockBase > 0) return 1;
        const ratioA = a.stockBase / Math.max(a.minStockBase, 1);
        const ratioB = b.stockBase / Math.max(b.minStockBase, 1);
        return ratioA - ratioB;
      });

      const list =
        stockFilter === 'out' ? out : stockFilter === 'low' ? low : combined;

      return {
        outOfStockProducts: out,
        lowStockProducts: low,
        filteredCriticalProducts: list,
      };
    }, [products, stockFilter]);

  const activeStaffCount = useMemo(
    () => staffList.filter((s) => s.isActive).length,
    [staffList]
  );

  const visibleTransactions = useMemo(() => {
    const source = txScope === 'today' ? todayTxsAllStatuses : transactions;
    return source.slice(0, 25);
  }, [txScope, todayTxsAllStatuses, transactions]);

  const handleOpenReceipt = async (tx: Transaction) => {
    setLoadingTxId(tx.id);
    try {
      const items = await fetchTransactionItems(tx.id, true);
      onViewReceipt(tx, items);
    } finally {
      setLoadingTxId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 pb-24 lg:pb-8">
      {/* Remote Owner KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Omzet Hari Ini (Semua Kasir)
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1 truncate">
            {formatRupiah(todayRevenue)}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
            {cashierBreakdownToday.length} kasir bertransaksi · {activeStaffCount} staf aktif
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Transaksi Masuk Hari Ini
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {todayCompleted.length}
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-1">
            Rata-rata {formatRupiah(avgTicketToday)}/struk
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Barang Stok Menipis
          </div>
          <div
            className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 ${
              lowStockProducts.length > 0 ? 'text-amber-600' : 'text-emerald-700'
            }`}
          >
            {lowStockProducts.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Perlu restok segera
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Barang Stok Habis
          </div>
          <div
            className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 ${
              outOfStockProducts.length > 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {outOfStockProducts.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Tidak dapat dijual di kasir
          </div>
        </div>
      </div>

      {/* Main Two-Column Remote Monitoring Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Live Transaction Feed Across All Cashiers & Devices */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Activity className="w-4 h-4 text-emerald-700 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Arus Transaksi Masuk Real-Time
                </h2>
                <p className="text-xs text-slate-500">
                  Pembaruan otomatis dari seluruh kasir dan perangkat toko
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setTxScope('today')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  txScope === 'today'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Hari Ini ({todayTxsAllStatuses.length})
              </button>
              <button
                type="button"
                onClick={() => setTxScope('all')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  txScope === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Terbaru
              </button>
            </div>
          </div>

          {/* Per-Cashier Breakdown Today */}
          {cashierBreakdownToday.length > 0 && (
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-700">
                  Setoran Kasir Hari Ini
                </span>
                <button
                  type="button"
                  onClick={onOpenStaffSettings}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  Kelola Staf
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                {cashierBreakdownToday.map((c) => (
                  <div
                    key={c.cashierId}
                    className="flex items-center justify-between gap-2 py-0.5"
                  >
                    <span className="text-slate-700 truncate">
                      <span className="font-semibold text-slate-900">
                        {c.cashierName}
                      </span>{' '}
                      <span className="text-slate-400">·</span>{' '}
                      <span className="text-slate-500">{c.deviceLabel}</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap shrink-0">
                      {formatRupiah(c.revenue)} ({c.txCount})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Live Feed List */}
          {loadingTransactions ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : visibleTransactions.length === 0 ? (
            <div className="p-10 text-center flex-1 flex flex-col items-center justify-center">
              <p className="text-sm font-medium text-slate-700">
                {txScope === 'today'
                  ? 'Belum ada transaksi masuk hari ini.'
                  : 'Belum ada transaksi tercatat di toko.'}
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Setiap pembayaran yang diselesaikan petugas kasir di perangkat mana pun akan langsung muncul di sini.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {visibleTransactions.map((tx) => {
                const timeStr = tx.createdAt
                  ? tx.createdAt.toDate().toLocaleString('id-ID', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Baru saja';

                return (
                  <div
                    key={tx.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {tx.receiptNumber}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-xs text-slate-500">
                          {timeStr}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 truncate">
                        <span>{tx.cashierName}</span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span>{tx.deviceLabel || 'Kasir Web'}</span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span>{tx.paymentMethod}</span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">
                          {tx.itemCount} item
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <div className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                          {formatRupiah(tx.totalAmount)}
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            tx.status === 'voided'
                              ? 'text-red-600'
                              : 'text-emerald-700'
                          }`}
                        >
                          {tx.status === 'voided' ? 'Dibatalkan' : 'Selesai'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenReceipt(tx)}
                        disabled={loadingTxId === tx.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        {loadingTxId === tx.id ? '...' : 'Struk'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Critical Stock Alerts + Latest Stock Logs */}
        <div className="xl:col-span-5 space-y-5">
          {/* Critical Stock Alerts */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 space-y-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Peringatan Stok Kritis
                  </h2>
                  <p className="text-xs text-slate-500">
                    Barang habis dan di bawah batas minimum toko
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setStockFilter('critical')}
                  className={`flex-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    stockFilter === 'critical'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua ({outOfStockProducts.length + lowStockProducts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter('out')}
                  className={`flex-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    stockFilter === 'out'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Habis ({outOfStockProducts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter('low')}
                  className={`flex-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    stockFilter === 'low'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Menipis ({lowStockProducts.length})
                </button>
              </div>
            </div>

            {loadingProducts ? (
              <div className="p-5 space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : filteredCriticalProducts.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-800">
                  Semua Stok Aman
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Tidak ada barang yang habis atau di bawah stok minimum pada filter ini.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
                {filteredCriticalProducts.map((product) => {
                  const isOut = product.stockBase <= 0;
                  const catTheme = getCategoryTheme(product.category);
                  const CatIcon = catTheme.icon;
                  const stockInfo = formatStockBreakdown(product);

                  return (
                    <div
                      key={product.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <CatIcon
                            className={`w-3.5 h-3.5 shrink-0 ${catTheme.textAccent}`}
                          />
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {product.name}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs mt-0.5">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              isOut ? 'text-red-600' : 'text-amber-600'
                            }`}
                          >
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            {isOut ? 'Habis' : 'Menipis'}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-slate-700 font-medium">
                            Sisa {stockInfo.primary}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">
                            Min {formatNumberId(product.minStockBase)}{' '}
                            {product.baseUnit}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRestockProduct(product)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <PackagePlus className="w-3.5 h-3.5" />
                        Restok
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Latest Stock Movements Feed */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Aktivitas Mutasi Stok Terkini
              </h2>
              <p className="text-xs text-slate-500">
                Restok gudang &amp; pengurangan kasir terbaru
              </p>
            </div>

            {stockLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Belum ada catatan mutasi stok.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[280px] overflow-y-auto">
                {stockLogs.slice(0, 10).map((log) => (
                  <div
                    key={log.id}
                    className="px-5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {log.productName}
                      </div>
                      <div className="text-slate-500 truncate">
                        {log.type === 'restock'
                          ? 'Masuk'
                          : log.type === 'sale'
                          ? 'Terjual'
                          : 'Koreksi'}{' '}
                        · {log.staffName}
                        {log.deviceLabel ? ` (${log.deviceLabel})` : ''}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div
                        className={`font-semibold ${
                          log.baseDelta >= 0
                            ? 'text-emerald-700'
                            : 'text-slate-800'
                        }`}
                      >
                        {log.baseDelta >= 0 ? '+' : ''}
                        {formatNumberId(log.baseDelta)}
                      </div>
                      <div className="text-slate-500">
                        Sisa {formatNumberId(log.stockAfterBase)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
