import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import {
  CartItem,
  MAX_LEN,
  PAYMENT_METHODS,
  PaymentMethod,
  PRODUCT_CATEGORIES,
  Product,
  SellUnit,
  Transaction,
  TransactionItem,
  UserProfile,
} from '../types/shop';
import {
  convertToBase,
  formatNumberId,
  formatRupiah,
  formatStockBreakdown,
  roundQty,
} from '../utils/conversion';
import { processCheckout } from '../services/firestoreService';
import { getCategoryTheme } from '../utils/categories';

interface PosViewProps {
  products: Product[];
  loadingProducts: boolean;
  staff: UserProfile;
  deviceLabel: string;
  onOpenSeed: () => Promise<void>;
  seeding: boolean;
  onCheckoutSuccess: (tx: Transaction, items: TransactionItem[]) => void;
}

export const PosView: React.FC<PosViewProps> = ({
  products,
  loadingProducts,
  staff,
  deviceLabel,
  onOpenSeed,
  seeding,
  onCheckoutSuccess,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountInput, setDiscountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Tunai');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [processing, setProcessing] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const activeProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.isActive) return false;
      if (categoryFilter !== 'Semua' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Semua: 0 };
    for (const cat of PRODUCT_CATEGORIES) counts[cat] = 0;
    for (const p of products) {
      if (!p.isActive) continue;
      counts.Semua += 1;
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products]);

  const addToCart = (product: Product, unit: SellUnit) => {
    setCheckoutError(null);
    const cartKey = `${product.id}__${unit.id}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.cartKey === cartKey);
      if (existing) {
        return prev.map((c) =>
          c.cartKey === cartKey ? { ...c, quantity: roundQty(c.quantity + 1) } : c
        );
      }
      return [...prev, { cartKey, product, sellUnit: unit, quantity: 1 }];
    });
  };

  const updateCartQuantity = (cartKey: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.cartKey !== cartKey));
      return;
    }
    setCart((prev) =>
      prev.map((c) =>
        c.cartKey === cartKey ? { ...c, quantity: roundQty(nextQty) } : c
      )
    );
  };

  const changeCartItemUnit = (cartKey: string, nextUnitId: string) => {
    setCart((prev) => {
      const target = prev.find((c) => c.cartKey === cartKey);
      if (!target) return prev;
      const nextUnit = target.product.sellUnits.find((u) => u.id === nextUnitId);
      if (!nextUnit) return prev;
      const newKey = `${target.product.id}__${nextUnit.id}`;
      const duplicate = prev.find((c) => c.cartKey === newKey && c.cartKey !== cartKey);
      if (duplicate) {
        return prev
          .filter((c) => c.cartKey !== cartKey)
          .map((c) =>
            c.cartKey === newKey
              ? { ...c, quantity: roundQty(c.quantity + target.quantity) }
              : c
          );
      }
      return prev.map((c) =>
        c.cartKey === cartKey
          ? { ...c, cartKey: newKey, sellUnit: nextUnit }
          : c
      );
    });
  };

  const subtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + Math.round(item.quantity * item.sellUnit.price),
        0
      ),
    [cart]
  );

  const discount = Math.max(
    0,
    Math.min(subtotal, Math.round(parseFloat(discountInput) || 0))
  );
  const totalAmount = Math.max(0, subtotal - discount);

  const amountPaid =
    paymentMethod === 'Tunai'
      ? Math.round(parseFloat(amountPaidInput) || 0)
      : totalAmount;
  const changeAmount = Math.max(0, amountPaid - totalAmount);

  const handleCheckout = async () => {
    setCheckoutError(null);
    if (cart.length === 0) {
      setCheckoutError('Keranjang belanja masih kosong.');
      return;
    }
    if (paymentMethod === 'Tunai' && amountPaid < totalAmount) {
      setCheckoutError('Uang tunai yang dibayarkan masih kurang dari total.');
      return;
    }

    setProcessing(true);
    try {
      const { transaction, items } = await processCheckout({
        cart,
        discount,
        amountPaid,
        paymentMethod,
        customerName,
        cashier: staff,
        deviceLabel,
      });
      setCart([]);
      setDiscountInput('');
      setAmountPaidInput('');
      setCustomerName('');
      setMobileCartOpen(false);
      onCheckoutSuccess(transaction, items);
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : 'Gagal memproses transaksi.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const totalItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const cartPanelContent = (
    <div className="flex flex-col h-full bg-white">
      <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Keranjang Kasir
          </h2>
          <p className="text-xs text-slate-500 font-mono">
            {cart.length} baris · {formatNumberId(totalItemsCount)} item
          </p>
        </div>
        <div className="flex items-center gap-2">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCart([]);
                setCheckoutError(null);
              }}
              className="text-xs font-medium text-red-600 hover:text-red-700 px-2 py-1 rounded hover:bg-red-50 transition-colors cursor-pointer"
            >
              Kosongkan
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileCartOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
            aria-label="Tutup keranjang"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-4">
        {cart.length === 0 ? (
          <div className="py-12 text-center">
            <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
            <p className="text-sm font-medium text-slate-700">
              Belum ada barang dipilih
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Ketuk satuan barang di sebelah kiri untuk menambahkan ke transaksi.
            </p>
          </div>
        ) : (
          cart.map((item) => {
            const baseDeducted = convertToBase(
              item.quantity,
              item.sellUnit.conversionFactor
            );
            const lineTotal = Math.round(item.quantity * item.sellUnit.price);
            const insufficient = baseDeducted > item.product.stockBase + 0.0001;

            return (
              <div key={item.cartKey} className="py-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {item.product.name}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      {formatRupiah(item.sellUnit.price)} / {item.sellUnit.label}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateCartQuantity(item.cartKey, 0)}
                    aria-label={`Hapus ${item.product.name}`}
                    className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <select
                    value={item.sellUnit.id}
                    onChange={(e) =>
                      changeCartItemUnit(item.cartKey, e.target.value)
                    }
                    className="text-xs bg-slate-50 border border-slate-200 rounded-md px-2 py-1.5 max-w-[140px] truncate"
                  >
                    {item.product.sellUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQuantity(item.cartKey, roundQty(item.quantity - 0.5))
                      }
                      aria-label="Kurangi jumlah"
                      className="w-7 h-7 flex items-center justify-center border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min="0.1"
                      step="any"
                      value={item.quantity}
                      onChange={(e) =>
                        updateCartQuantity(
                          item.cartKey,
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="w-14 text-center text-xs font-mono font-semibold border border-slate-200 rounded-md py-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQuantity(item.cartKey, roundQty(item.quantity + 1))
                      }
                      aria-label="Tambah jumlah"
                      className="w-7 h-7 flex items-center justify-center border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span
                    className={`font-mono ${
                      insufficient ? 'text-red-600 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    Stok: -{formatNumberId(baseDeducted)} {item.product.baseUnit}
                    {insufficient ? ' (Stok kurang)' : ''}
                  </span>
                  <span className="font-mono font-semibold text-slate-900">
                    {formatRupiah(lineTotal)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Payment & Summary Footer */}
      <div className="border-t border-slate-200 p-4 bg-slate-50 space-y-3">
        {checkoutError && (
          <div className="p-2.5 rounded-lg border border-red-200 bg-red-50 text-xs font-medium text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{checkoutError}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Pelanggan (opsional)
            </label>
            <input
              type="text"
              maxLength={MAX_LEN.CUSTOMER_NAME}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Umum"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Diskon (Rp)
            </label>
            <input
              type="number"
              min="0"
              step="500"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
              placeholder="0"
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
            />
          </div>
        </div>

        {/* Payment Method Segmented */}
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Metode Pembayaran
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-lg">
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setPaymentMethod(method)}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  paymentMethod === method
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {method}
              </button>
            ))}
          </div>
        </div>

        {paymentMethod === 'Tunai' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700">
                Uang Diterima
              </label>
              <input
                type="number"
                min="0"
                step="500"
                value={amountPaidInput}
                onChange={(e) => setAmountPaidInput(e.target.value)}
                placeholder={String(totalAmount)}
                className="w-36 text-right px-2.5 py-1.5 text-sm font-mono font-semibold bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setAmountPaidInput(String(totalAmount))}
                className="px-2 py-1 text-[11px] font-medium bg-white border border-slate-300 hover:bg-slate-100 rounded text-slate-700 cursor-pointer"
              >
                Uang Pas
              </button>
              {[20000, 50000, 100000, 200000, 500000].map((denom) => (
                <button
                  key={denom}
                  type="button"
                  onClick={() => setAmountPaidInput(String(denom))}
                  className="px-2 py-1 text-[11px] font-mono font-medium bg-white border border-slate-300 hover:bg-slate-100 rounded text-slate-700 cursor-pointer"
                >
                  {denom / 1000}rb
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-slate-200 pt-2.5 space-y-1 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-mono">{formatRupiah(subtotal)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Diskon</span>
              <span className="font-mono text-red-600">-{formatRupiah(discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-bold text-slate-900 pt-0.5">
            <span>Total</span>
            <span className="font-mono">{formatRupiah(totalAmount)}</span>
          </div>
          {paymentMethod === 'Tunai' && amountPaid > 0 && (
            <div className="flex justify-between text-xs font-semibold text-emerald-700">
              <span>Kembalian</span>
              <span className="font-mono">{formatRupiah(changeAmount)}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleCheckout}
          disabled={processing || cart.length === 0}
          className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          {processing ? 'Memproses Transaksi...' : 'Bayar & Cetak Struk'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-0">
      {/* Main Catalog Area */}
      <div className="flex-1 min-w-0 p-4 sm:p-6 overflow-y-auto pb-24 lg:pb-6">
        {/* Search & Category Filter */}
        <div className="space-y-3 mb-5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama barang atau kode SKU..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('Semua')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === 'Semua'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>Semua</span>
              <span className="font-mono opacity-80">({categoryCounts.Semua})</span>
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
                  <span className="font-mono opacity-80">
                    ({categoryCounts[cat] ?? 0})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Product Grid */}
        {loadingProducts ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 bg-white border border-slate-200 rounded-xl p-4 animate-pulse"
              >
                <div className="h-4 w-2/3 bg-slate-200 rounded mb-2" />
                <div className="h-3 w-1/3 bg-slate-100 rounded mb-6" />
                <div className="h-8 w-full bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-lg mx-auto my-8">
            <h3 className="text-base font-semibold text-slate-900 mb-2">
              Katalog Barang Masih Kosong
            </h3>
            <p className="text-sm text-slate-600 mb-5">
              Muat contoh barang toko kelontong (beras karungan, minyak literan, gula, telur, LPG) atau tambahkan barang sendiri melalui menu Stok Barang.
            </p>
            <button
              type="button"
              onClick={onOpenSeed}
              disabled={seeding}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {seeding ? 'Memuat Barang...' : 'Muat 8 Barang Kelontong Contoh'}
            </button>
          </div>
        ) : activeProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-sm text-slate-600">
              Tidak ada barang yang cocok dengan pencarian "{search}".
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {activeProducts.map((product) => {
              const stockInfo = formatStockBreakdown(product);
              const isOut = product.stockBase <= 0;
              const isLow =
                !isOut && product.stockBase <= product.minStockBase;
              const catTheme = getCategoryTheme(product.category);
              const CatIcon = catTheme.icon;

              return (
                <div
                  key={product.id}
                  className={`bg-white border border-slate-200 ${catTheme.cardTopBorder} rounded-xl p-4 flex flex-col justify-between gap-3`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                        {product.name}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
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
                        {isOut ? 'Habis' : isLow ? 'Menipis' : 'Tersedia'}
                      </span>
                    </div>

                    <div className="text-xs flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-slate-500">{product.sku}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className={`inline-flex items-center gap-1 font-semibold ${catTheme.textAccent}`}>
                        <CatIcon className="w-3.5 h-3.5 shrink-0" />
                        {catTheme.label}
                      </span>
                    </div>

                    <div className="mt-2.5 text-xs text-slate-700 font-mono">
                      Stok: <span className="font-semibold">{stockInfo.primary}</span>
                      {stockInfo.equivalent && (
                        <span className="text-slate-500">
                          {' '}
                          · {stockInfo.equivalent}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick Unit Add Buttons */}
                  <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
                    {product.sellUnits.map((unit) => {
                      const canSell =
                        product.stockBase + 0.0001 >= unit.conversionFactor;
                      return (
                        <button
                          key={unit.id}
                          type="button"
                          disabled={!canSell}
                          onClick={() => addToCart(product, unit)}
                          className={`text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer ${
                            canSell
                              ? 'bg-slate-50 hover:bg-emerald-50 border-slate-200 hover:border-emerald-300 text-slate-900'
                              : 'bg-slate-50 border-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <div className="text-[11px] font-semibold truncate">
                            {unit.label}
                          </div>
                          <div className="text-xs font-mono font-bold text-emerald-700 mt-0.5">
                            {formatRupiah(unit.price)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop Right Cart Panel */}
      <aside className="hidden lg:block w-[380px] xl:w-[400px] border-l border-slate-200 shrink-0 h-full">
        {cartPanelContent}
      </aside>

      {/* Mobile Floating Cart Trigger Bar (<= 15% viewport height) */}
      <div className="lg:hidden fixed bottom-16 left-0 right-0 z-30 px-4 pb-2 pointer-events-none">
        <button
          type="button"
          onClick={() => setMobileCartOpen(true)}
          className="pointer-events-auto w-full flex items-center justify-between px-4 py-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl shadow-lg cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-4 h-4" />
            <span className="text-sm font-semibold">
              Keranjang ({cart.length})
            </span>
          </div>
          <span className="text-sm font-mono font-bold">
            {formatRupiah(totalAmount)}
          </span>
        </button>
      </div>

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-900/50 flex items-end">
          <div className="w-full h-[85vh] bg-white rounded-t-2xl overflow-hidden">
            {cartPanelContent}
          </div>
        </div>
      )}
    </div>
  );
};
