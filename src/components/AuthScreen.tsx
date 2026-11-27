import React, { useState } from 'react';
import { Store } from 'lucide-react';

interface AuthScreenProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onSignIn,
  loading,
  error,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand & Login Column */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-8 sm:p-12 lg:p-16 bg-white border-b lg:border-b-0 lg:border-r border-slate-200">
        <div>
          <div className="flex items-center gap-2.5 text-slate-900">
            <div className="w-9 h-9 rounded-lg bg-emerald-700 text-white flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold tracking-tight whitespace-nowrap">
              Azka Shop
            </span>
          </div>
        </div>

        <div className="my-12 lg:my-0 max-w-md">
          <p className="text-sm font-medium text-emerald-700 mb-3">
            Sistem Kasir &amp; Stok Kelontong Real-Time
          </p>
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight mb-4"
            style={{ textWrap: 'balance' }}
          >
            Kelola stok karungan, literan, dan kasir dalam satu layar.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed mb-8">
            Sinkronisasi stok otomatis antar perangkat staf, konversi instan liter,
            kg, dan karung, serta cetak struk langsung ke printer thermal 58mm atau 80mm.
          </p>

          {error && (
            <div className="mb-5 p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            disabled={loading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            {loading ? 'Menghubungkan Akun...' : 'Masuk dengan Akun Google Staf'}
          </button>

          <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Multi-Perangkat</span>
            <span aria-hidden="true">·</span>
            <span>Konversi Liter / Kg / Karung</span>
            <span aria-hidden="true">·</span>
            <span>Printer Thermal ESC/POS</span>
          </div>
        </div>

        <div className="text-xs text-slate-500">
          Azka Shop · Sistem Operasional Toko Kelontong
        </div>
      </div>

      {/* Right Storefront Visual Column */}
      <div className="w-full lg:w-1/2 relative min-h-[280px] lg:min-h-screen bg-slate-100 overflow-hidden">
        {!imgError ? (
          <img
            src="/src/assets/images/azka_shop_storefront_1795705724400.jpg"
            alt="Suasana toko kelontong modern Azka Shop dengan stok beras karungan, minyak goreng, dan meja kasir thermal"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full lg:h-full object-cover object-left-bottom"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600">
            <Store className="w-12 h-12 mb-3 text-emerald-700" />
            <span className="text-sm font-semibold">Azka Shop</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/15 to-transparent flex items-end p-8 lg:p-12">
          <div className="text-white max-w-md">
            <p className="text-sm font-medium text-emerald-300 mb-1">
              Stok Terpadu &amp; Akurat
            </p>
            <p className="text-base sm:text-lg font-semibold leading-snug">
              Penjualan eceran per liter atau kilo langsung mengurangi stok karungan di gudang secara real-time.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
