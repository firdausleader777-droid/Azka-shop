import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Activity,
  Calculator,
  History,
  LogOut,
  Package,
  Printer,
  ShieldAlert,
  ShoppingCart,
  Store,
} from 'lucide-react';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  OWNER_EMAIL,
  PrinterConfig,
  Product,
  STORE_ID,
  StockLog,
  StoreSettings,
  Transaction,
  TransactionItem,
  UserProfile,
} from './types/shop';
import {
  ensureUserProfile,
  seedStarterProducts,
  subscribeCurrentUserProfile,
  subscribeProducts,
  subscribeStaffUsers,
  subscribeStockLogs,
  subscribeStoreSettings,
  subscribeTransactions,
} from './services/firestoreService';
import {
  ActivePrinterState,
  buildEscPosReceipt,
  getActivePrinterState,
  getStoredPrinterConfig,
  savePrinterConfig,
  sendBytesToThermalPrinter,
} from './utils/thermalPrinter';
import { getStoredDeviceLabel, saveDeviceLabel } from './utils/device';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { MonitorView } from './components/MonitorView';
import { PosView } from './components/PosView';
import { InventoryView } from './components/InventoryView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { ProductFormModal } from './components/ProductFormModal';
import { RestockModal } from './components/RestockModal';
import { UnitConverterModal } from './components/UnitConverterModal';
import { ThermalReceiptModal } from './components/ThermalReceiptModal';

type NavTab = 'monitor' | 'pos' | 'inventory' | 'history' | 'settings';

function AzkaShopWorkspace() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [staffProfile, setStaffProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('pos');

  // Real-time Firestore state
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [stockLogs, setStockLogs] = useState<StockLog[]>([]);
  const [staffList, setStaffList] = useState<UserProfile[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>({
    storeId: STORE_ID,
    storeName: 'Azka Shop',
    address: 'Toko Kelontong & Sembako Lengkap',
    phone: '',
    receiptFooter: 'Terima kasih telah berbelanja di Azka Shop!',
  });

  // Printer & Device Label state (local per device)
  const [printerConfig, setPrinterConfig] = useState<PrinterConfig>(() =>
    getStoredPrinterConfig()
  );
  const [activePrinter, setActivePrinter] = useState<ActivePrinterState>(() =>
    getActivePrinterState()
  );
  const [deviceLabel, setDeviceLabel] = useState<string>(() =>
    getStoredDeviceLabel()
  );

  // Modals
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [restockProduct, setRestockProduct] = useState<Product | null>(null);
  const [converterOpen, setConverterOpen] = useState(false);
  const [receiptData, setReceiptData] = useState<{
    tx: Transaction;
    items: TransactionItem[];
  } | null>(null);
  const [seeding, setSeeding] = useState(false);

  const isAdmin =
    Boolean(firebaseUser?.email === OWNER_EMAIL && firebaseUser?.emailVerified) ||
    staffProfile?.role === 'owner';

  // Startup Auth listener & Firestore connection check
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await testConnection();
          const profile = await ensureUserProfile(user);
          setStaffProfile(profile);
          setAuthError(null);
        } catch (err) {
          let message =
            err instanceof Error ? err.message : 'Gagal memuat profil staf.';
          try {
            const parsed = JSON.parse(message);
            if (parsed?.error) {
              message = `Gagal menghubungkan profil (${parsed.error})`;
            }
          } catch {
            // Keep message as-is
          }
          setAuthError(message);
        }
      } else {
        setStaffProfile(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Live current-user profile listener so owner deactivation applies immediately
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const unsubProfile = subscribeCurrentUserProfile(firebaseUser.uid, (live) => {
      if (live) {
        setStaffProfile(live);
      }
    });
    return () => unsubProfile();
  }, [authReady, firebaseUser]);

  const isStaffActive = isAdmin || Boolean(staffProfile?.isActive);

  // Real-time Firestore listeners (only after auth ready, user signed in, and staff active)
  useEffect(() => {
    if (!authReady || !firebaseUser || !staffProfile || !isStaffActive) return;

    setLoadingProducts(true);
    setLoadingTransactions(true);

    const unsubProducts = subscribeProducts((list) => {
      setProducts(list);
      setLoadingProducts(false);
    });

    const unsubTx = subscribeTransactions(firebaseUser, isAdmin, (list) => {
      setTransactions(list);
      setLoadingTransactions(false);
    });

    const unsubLogs = subscribeStockLogs(firebaseUser, isAdmin, (list) => {
      setStockLogs(list);
    });

    const unsubSettings = subscribeStoreSettings((settings) => {
      setStoreSettings(settings);
    });

    let unsubStaff: (() => void) | undefined;
    if (isAdmin) {
      unsubStaff = subscribeStaffUsers((list) => setStaffList(list));
    }

    return () => {
      unsubProducts();
      unsubTx();
      unsubLogs();
      unsubSettings();
      if (unsubStaff) unsubStaff();
    };
  }, [authReady, firebaseUser, staffProfile?.uid, isAdmin, isStaffActive]);

  const handleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Gagal masuk dengan Google.'
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveTab('pos');
  };

  const handleUpdatePrinterConfig = (next: PrinterConfig) => {
    setPrinterConfig(next);
    savePrinterConfig(next);
  };

  const handleUpdateDeviceLabel = (next: string) => {
    const saved = saveDeviceLabel(next);
    setDeviceLabel(saved);
  };

  const handleSeedStarter = async () => {
    if (!staffProfile) return;
    setSeeding(true);
    try {
      await seedStarterProducts(staffProfile);
    } finally {
      setSeeding(false);
    }
  };

  const handleCheckoutSuccess = async (
    tx: Transaction,
    items: TransactionItem[]
  ) => {
    setReceiptData({ tx, items });
    if (
      printerConfig.autoPrintAfterCheckout &&
      activePrinter.mode !== 'none'
    ) {
      try {
        const bytes = buildEscPosReceipt(
          tx,
          items,
          storeSettings,
          printerConfig.paperWidth,
          printerConfig.openCashDrawer
        );
        await sendBytesToThermalPrinter(bytes);
      } catch {
        // User can still print manually from ThermalReceiptModal
      }
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-lg bg-emerald-700 text-white flex items-center justify-center mx-auto">
            <Store className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-900">Azka Shop</p>
          <p className="text-xs text-slate-500">Menyiapkan ruang kerja...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !staffProfile) {
    return (
      <AuthScreen
        onSignIn={handleSignIn}
        loading={authLoading}
        error={authError}
      />
    );
  }

  if (!isAdmin && !staffProfile.isActive) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 max-w-md w-full text-center space-y-4">
          <div className="w-11 h-11 rounded-lg bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-base font-bold text-slate-900">
              Akses Akun Dinonaktifkan
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Akun petugas <span className="font-semibold">{staffProfile.displayName}</span> sedang dinonaktifkan sementara oleh pemilik toko. Hubungi pemilik Azka Shop jika Anda memerlukan akses kembali.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Keluar Akun
          </button>
        </div>
      </div>
    );
  }

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = isAdmin
    ? [
        { id: 'monitor', label: 'Pantau Toko', icon: Activity },
        { id: 'pos', label: 'Kasir', icon: ShoppingCart },
        { id: 'inventory', label: 'Stok Barang', icon: Package },
        { id: 'history', label: 'Riwayat', icon: History },
        { id: 'settings', label: 'Printer & Toko', icon: Printer },
      ]
    : [
        { id: 'pos', label: 'Kasir', icon: ShoppingCart },
        { id: 'inventory', label: 'Stok Barang', icon: Package },
        { id: 'history', label: 'Riwayat', icon: History },
        { id: 'settings', label: 'Printer & Toko', icon: Printer },
      ];

  const effectiveTab: NavTab =
    activeTab === 'monitor' && !isAdmin ? 'pos' : activeTab;

  const currentTabTitle =
    navItems.find((n) => n.id === effectiveTab)?.label || 'Kasir';

  return (
    <div className="h-screen flex flex-col lg:flex-row bg-slate-50 overflow-hidden">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-60 xl:w-64 flex-col justify-between bg-white border-r border-slate-200 shrink-0">
        <div>
          <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
              {storeSettings.storeName || 'Azka Shop'}
            </span>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    effectiveTab === item.id
                      ? 'bg-emerald-50 text-emerald-800 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="px-3 pt-2">
            <button
              type="button"
              onClick={() => setConverterOpen(true)}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Calculator className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Kalkulator Konversi</span>
            </button>
          </div>
        </div>

        {/* Staff Account Footer */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {staffProfile.displayName}
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {isAdmin ? 'Pemilik Toko' : 'Staf Kasir'} · {deviceLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top Header */}
        <header className="h-14 lg:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden w-7 h-7 rounded-md bg-emerald-700 text-white flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              <span className="lg:hidden">{storeSettings.storeName || 'Azka Shop'} · </span>
              {currentTabTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setConverterOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calculator className="w-3.5 h-3.5 text-emerald-700" />
              Konversi
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-700" />
              <span className="hidden sm:inline">
                {activePrinter.mode !== 'none'
                  ? activePrinter.deviceName
                  : `Thermal ${printerConfig.paperWidth}`}
              </span>
              <span className="sm:hidden">{printerConfig.paperWidth}</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Keluar akun"
              className="lg:hidden p-2 text-slate-500 hover:text-slate-900 rounded-lg"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 min-h-0 overflow-y-auto">
          {effectiveTab === 'monitor' && isAdmin && (
            <MonitorView
              products={products}
              transactions={transactions}
              stockLogs={stockLogs}
              staffList={staffList}
              loadingProducts={loadingProducts}
              loadingTransactions={loadingTransactions}
              onViewReceipt={(tx, items) => setReceiptData({ tx, items })}
              onRestockProduct={(prod) => setRestockProduct(prod)}
              onOpenStaffSettings={() => setActiveTab('settings')}
            />
          )}

          {effectiveTab === 'pos' && (
            <PosView
              products={products}
              loadingProducts={loadingProducts}
              staff={staffProfile}
              deviceLabel={deviceLabel}
              onOpenSeed={handleSeedStarter}
              seeding={seeding}
              onCheckoutSuccess={handleCheckoutSuccess}
            />
          )}

          {effectiveTab === 'inventory' && (
            <InventoryView
              products={products}
              stockLogs={stockLogs}
              loading={loadingProducts}
              staff={staffProfile}
              isAdmin={isAdmin}
              onAddProduct={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              onEditProduct={(prod) => {
                setEditingProduct(prod);
                setProductModalOpen(true);
              }}
              onRestockProduct={(prod) => setRestockProduct(prod)}
              onOpenConverter={() => setConverterOpen(true)}
              onSeedStarter={handleSeedStarter}
              seeding={seeding}
            />
          )}

          {effectiveTab === 'history' && (
            <HistoryView
              transactions={transactions}
              products={products}
              loading={loadingTransactions}
              isAdmin={isAdmin}
              onViewReceipt={(tx, items) => setReceiptData({ tx, items })}
            />
          )}

          {effectiveTab === 'settings' && (
            <SettingsView
              storeSettings={storeSettings}
              printerConfig={printerConfig}
              onUpdatePrinterConfig={handleUpdatePrinterConfig}
              activePrinter={activePrinter}
              onPrinterStateChange={setActivePrinter}
              deviceLabel={deviceLabel}
              onUpdateDeviceLabel={handleUpdateDeviceLabel}
              staff={staffProfile}
              isAdmin={isAdmin}
              staffList={staffList}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className={`lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white border-t border-slate-200 grid ${
          isAdmin ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = effectiveTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                isActive ? 'text-emerald-700 font-semibold' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {productModalOpen && (
        <ProductFormModal
          product={editingProduct}
          staff={staffProfile}
          onClose={() => {
            setProductModalOpen(false);
            setEditingProduct(null);
          }}
        />
      )}

      {restockProduct && (
        <RestockModal
          product={restockProduct}
          staff={staffProfile}
          deviceLabel={deviceLabel}
          onClose={() => setRestockProduct(null)}
        />
      )}

      {converterOpen && (
        <UnitConverterModal onClose={() => setConverterOpen(false)} />
      )}

      {receiptData && (
        <ThermalReceiptModal
          transaction={receiptData.tx}
          items={receiptData.items}
          storeSettings={storeSettings}
          printerConfig={printerConfig}
          activePrinter={activePrinter}
          onClose={() => setReceiptData(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AzkaShopWorkspace />
    </ErrorBoundary>
  );
}
