import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Ban, Printer, Search, TrendingUp } from 'lucide-react';
import { Product, Transaction, TransactionItem } from '../types/shop';
import { formatNumberId, formatRupiah, roundQty } from '../utils/conversion';
import { getCategoryTheme } from '../utils/categories';
import { fetchTransactionItems, voidTransaction } from '../services/firestoreService';

interface HistoryViewProps {
  transactions: Transaction[];
  products: Product[];
  loading: boolean;
  isAdmin: boolean;
  onViewReceipt: (tx: Transaction, items: TransactionItem[]) => void;
}

interface SevenDayPoint {
  dateKey: string;
  shortLabel: string;
  fullDate: string;
  revenue: number;
  txCount: number;
}

interface TopProductStat {
  productId: string;
  productName: string;
  baseUnit: string;
  totalBaseQty: number;
  totalRevenue: number;
  txCount: number;
}

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatCompactRupiah(val: number): string {
  if (val >= 1_000_000) {
    const jt = val / 1_000_000;
    return `${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1)}jt`;
  }
  if (val >= 1_000) {
    return `${Math.round(val / 1_000)}rb`;
  }
  return String(val);
}

const RevenueTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ payload?: SevenDayPoint }>;
}> = ({ active, payload }) => {
  if (!active || !payload || !payload[0]?.payload) return null;
  const point = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 shadow-sm text-xs">
      <div className="font-semibold text-slate-900 mb-1">{point.fullDate}</div>
      <div className="font-mono font-bold text-emerald-700 text-sm">
        {formatRupiah(point.revenue)}
      </div>
      <div className="text-slate-500 mt-0.5 font-mono">
        {point.txCount} transaksi selesai
      </div>
    </div>
  );
};

export const HistoryView: React.FC<HistoryViewProps> = ({
  transactions,
  products,
  loading,
  isAdmin,
  onViewReceipt,
}) => {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('Semua');
  const [loadingTxId, setLoadingTxId] = useState<string | null>(null);
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);
  const [voiding, setVoiding] = useState(false);

  // Cache transaction line items for top-selling products analytics
  const itemsCacheRef = useRef<Map<string, TransactionItem[]>>(new Map());
  const [itemsVersion, setItemsVersion] = useState(0);
  const [loadingTopProducts, setLoadingTopProducts] = useState(false);

  const productById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const sevenDayBounds = useMemo(() => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date();
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return { start, end };
  }, []);

  const recentCompletedTxs = useMemo(() => {
    return transactions.filter((t) => {
      if (t.status !== 'completed') return false;
      const dt = t.createdAt ? t.createdAt.toDate() : new Date();
      return dt >= sevenDayBounds.start && dt <= sevenDayBounds.end;
    });
  }, [transactions, sevenDayBounds]);

  // Fetch line items for completed transactions in the last 7 days (cached per tx.id)
  useEffect(() => {
    let cancelled = false;
    const missing = recentCompletedTxs
      .slice(0, 60)
      .filter((tx) => !itemsCacheRef.current.has(tx.id));

    if (missing.length === 0) return;

    setLoadingTopProducts(true);
    Promise.all(
      missing.map(async (tx) => {
        try {
          const items = await fetchTransactionItems(tx.id, isAdmin);
          return { txId: tx.id, items };
        } catch {
          return { txId: tx.id, items: [] as TransactionItem[] };
        }
      })
    )
      .then((results) => {
        if (cancelled) return;
        for (const r of results) {
          itemsCacheRef.current.set(r.txId, r.items);
        }
        setItemsVersion((v) => v + 1);
      })
      .finally(() => {
        if (!cancelled) setLoadingTopProducts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [recentCompletedTxs, isAdmin]);

  const summary = useMemo(() => {
    const valid = transactions.filter((t) => t.status === 'completed');
    const todayKey = getLocalDateKey(new Date());

    const todayTxs = valid.filter((t) => {
      const dt = t.createdAt ? t.createdAt.toDate() : new Date();
      return getLocalDateKey(dt) === todayKey;
    });

    const todayRevenue = todayTxs.reduce((sum, t) => sum + t.totalAmount, 0);
    const sevenDayRevenue = recentCompletedTxs.reduce(
      (sum, t) => sum + t.totalAmount,
      0
    );
    const totalRevenue = valid.reduce((sum, t) => sum + t.totalAmount, 0);

    return {
      todayRevenue,
      todayCount: todayTxs.length,
      sevenDayRevenue,
      sevenDayAvg: Math.round(sevenDayRevenue / 7),
      totalRevenue,
      totalCount: valid.length,
    };
  }, [transactions, recentCompletedTxs]);

  const sevenDayChartData = useMemo<SevenDayPoint[]>(() => {
    const buckets = new Map<string, SevenDayPoint>();
    const baseDate = new Date();
    baseDate.setHours(0, 0, 0, 0);

    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() - offset);
      const key = getLocalDateKey(d);
      buckets.set(key, {
        dateKey: key,
        shortLabel: d.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
        }),
        fullDate: d.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }),
        revenue: 0,
        txCount: 0,
      });
    }

    for (const tx of recentCompletedTxs) {
      const dt = tx.createdAt ? tx.createdAt.toDate() : new Date();
      const key = getLocalDateKey(dt);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.revenue += tx.totalAmount;
        bucket.txCount += 1;
      }
    }

    return Array.from(buckets.values());
  }, [recentCompletedTxs]);

  const topProducts = useMemo<TopProductStat[]>(() => {
    // Depend on itemsVersion so cache updates recompute ranking
    void itemsVersion;
    const agg = new Map<string, TopProductStat>();

    for (const tx of recentCompletedTxs) {
      const items = itemsCacheRef.current.get(tx.id);
      if (!items) continue;
      for (const item of items) {
        const current = agg.get(item.productId) || {
          productId: item.productId,
          productName: item.productName,
          baseUnit: item.baseUnit,
          totalBaseQty: 0,
          totalRevenue: 0,
          txCount: 0,
        };
        current.totalBaseQty = roundQty(
          current.totalBaseQty + item.baseQuantityDeducted
        );
        current.totalRevenue += item.lineTotal;
        current.txCount += 1;
        agg.set(item.productId, current);
      }
    }

    return Array.from(agg.values())
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 5);
  }, [recentCompletedTxs, itemsVersion]);

  const maxTopRevenue = topProducts[0]?.totalRevenue || 1;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (methodFilter !== 'Semua' && t.paymentMethod !== methodFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.receiptNumber.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.cashierName.toLowerCase().includes(q)
      );
    });
  }, [transactions, search, methodFilter]);

  const handleOpenReceipt = async (tx: Transaction) => {
    setLoadingTxId(tx.id);
    try {
      const cached = itemsCacheRef.current.get(tx.id);
      const items = cached ?? (await fetchTransactionItems(tx.id, isAdmin));
      itemsCacheRef.current.set(tx.id, items);
      onViewReceipt(tx, items);
    } finally {
      setLoadingTxId(null);
    }
  };

  const handleVoid = async (txId: string) => {
    setVoiding(true);
    try {
      await voidTransaction(txId);
      setConfirmVoidId(null);
    } finally {
      setVoiding(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 pb-24 lg:pb-8">
      {/* Daily & 7-Day Revenue KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Total Pendapatan Harian
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-700 mt-1 truncate">
            {formatRupiah(summary.todayRevenue)}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            {summary.todayCount} transaksi hari ini
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Pendapatan 7 Hari Terakhir
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1 truncate">
            {formatRupiah(summary.sevenDayRevenue)}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            Rata-rata {formatRupiah(summary.sevenDayAvg)}/hari
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Total Transaksi Selesai
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1">
            {summary.totalCount}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1">
            {recentCompletedTxs.length} dalam 7 hari
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            Akumulasi Penjualan
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 mt-1 truncate">
            {formatRupiah(summary.totalRevenue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Seluruh transaksi tercatat
          </div>
        </div>
      </div>

      {/* Dashboard Analytics: 7-Day Wave Chart & Top Selling Products */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* 7-Day Revenue Wave Chart */}
        <section className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-700 shrink-0" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Grafik Pendapatan 7 Hari Terakhir
                </h2>
                <p className="text-xs text-slate-500">
                  Pergerakan total omzet harian dari transaksi selesai
                </p>
              </div>
            </div>
            <div className="text-xs font-mono text-slate-600">
              {sevenDayChartData[0]?.shortLabel} – {sevenDayChartData[6]?.shortLabel}
            </div>
          </div>

          {loading ? (
            <div className="h-[260px] w-full bg-slate-100 rounded-lg animate-pulse" />
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={sevenDayChartData}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="azkaRevenueWave" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E2E8F0"
                  />
                  <XAxis
                    dataKey="shortLabel"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    dy={6}
                  />
                  <YAxis
                    tickFormatter={formatCompactRupiah}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip content={<RevenueTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#047857"
                    strokeWidth={2.5}
                    fill="url(#azkaRevenueWave)"
                    activeDot={{ r: 5, fill: '#047857', stroke: '#ffffff', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Top Selling Products */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <Award className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Produk Terlaris (7 Hari)
              </h2>
              <p className="text-xs text-slate-500">
                Berdasarkan nilai penjualan tertinggi
              </p>
            </div>
          </div>

          {loading || loadingTopProducts ? (
            <div className="space-y-3 flex-1">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : topProducts.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center py-8">
              <p className="text-xs text-slate-500 max-w-[220px]">
                Belum ada penjualan dalam 7 hari terakhir untuk diranking.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 flex-1">
              {topProducts.map((item, idx) => {
                const matchedProd = productById.get(item.productId);
                const catTheme = matchedProd
                  ? getCategoryTheme(matchedProd.category)
                  : null;
                const pct = Math.max(
                  8,
                  Math.round((item.totalRevenue / maxTopRevenue) * 100)
                );

                return (
                  <div key={item.productId} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          <span className="font-mono text-slate-400 mr-1.5">
                            0{idx + 1}.
                          </span>
                          {item.productName}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          Terjual {formatNumberId(item.totalBaseQty)} {item.baseUnit} ·{' '}
                          {item.txCount}x transaksi
                        </div>
                      </div>
                      <div className="font-mono font-semibold text-slate-900 whitespace-nowrap shrink-0">
                        {formatRupiah(item.totalRevenue)}
                      </div>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          catTheme ? catTheme.dotColor : 'bg-emerald-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. struk, pelanggan, atau kasir..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {['Semua', 'Tunai', 'QRIS', 'Transfer'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                methodFilter === m
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Transactions Table */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            Belum ada transaksi yang sesuai.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">No. Struk &amp; Waktu</th>
                  <th className="py-3 px-4">Kasir / Pelanggan</th>
                  <th className="py-3 px-4">Metode</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Struk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((tx) => {
                  const dt = tx.createdAt
                    ? tx.createdAt.toDate().toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Baru saja';

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-slate-900">
                          {tx.receiptNumber}
                        </div>
                        <div className="text-xs text-slate-500">{dt}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-sm text-slate-900">
                          {tx.cashierName}
                          {tx.deviceLabel ? (
                            <span className="text-xs text-slate-500"> · {tx.deviceLabel}</span>
                          ) : null}
                        </div>
                        <div className="text-xs text-slate-500">
                          Pelanggan: {tx.customerName || 'Umum'} · {tx.itemCount} baris
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                        {tx.paymentMethod}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                        {formatRupiah(tx.totalAmount)}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                        {tx.status === 'voided' ? (
                          <span className="text-red-600">Dibatalkan</span>
                        ) : (
                          <span className="text-emerald-700">Selesai</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenReceipt(tx)}
                            disabled={loadingTxId === tx.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            {loadingTxId === tx.id ? 'Memuat...' : 'Struk'}
                          </button>

                          {isAdmin && tx.status === 'completed' && (
                            confirmVoidId === tx.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleVoid(tx.id)}
                                  disabled={voiding}
                                  className="px-2 py-1 text-xs font-semibold text-white bg-red-600 rounded cursor-pointer"
                                >
                                  Ya, Batalkan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmVoidId(null)}
                                  className="px-2 py-1 text-xs text-slate-600 cursor-pointer"
                                >
                                  Tutup
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmVoidId(tx.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 cursor-pointer"
                                aria-label="Batalkan transaksi"
                                title="Batalkan transaksi"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
