import React, { useState } from 'react';
import { Check, Copy, Printer, Bluetooth, X } from 'lucide-react';
import { PrinterConfig, StoreSettings, Transaction, TransactionItem } from '../types/shop';
import { formatNumberId, formatRupiah } from '../utils/conversion';
import {
  ActivePrinterState,
  buildEscPosReceipt,
  formatReceiptPlainText,
  sendBytesToThermalPrinter,
} from '../utils/thermalPrinter';

interface ThermalReceiptModalProps {
  transaction: Transaction;
  items: TransactionItem[];
  storeSettings: StoreSettings;
  printerConfig: PrinterConfig;
  activePrinter: ActivePrinterState;
  onClose: () => void;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({
  transaction,
  items,
  storeSettings,
  printerConfig,
  activePrinter,
  onClose,
}) => {
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>(printerConfig.paperWidth);
  const [printingDirect, setPrintingDirect] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const txDate = transaction.createdAt
    ? transaction.createdAt.toDate().toLocaleString('id-ID', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleString('id-ID', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

  const handleDirectThermalPrint = async () => {
    setFeedback(null);
    setPrintingDirect(true);
    try {
      const bytes = buildEscPosReceipt(
        transaction,
        items,
        storeSettings,
        paperWidth,
        printerConfig.openCashDrawer
      );
      await sendBytesToThermalPrinter(bytes);
      setFeedback({ type: 'ok', text: `Struk terkirim ke ${activePrinter.deviceName}.` });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mencetak langsung ke printer.',
      });
    } finally {
      setPrintingDirect(false);
    }
  };

  const handleBrowserPrint = () => {
    document.body.classList.add('printing-receipt');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-receipt');
    }, 500);
  };

  const handleCopyText = async () => {
    const text = formatReceiptPlainText(transaction, items, storeSettings);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ type: 'err', text: 'Gagal menyalin teks struk.' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden my-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Struk Transaksi Thermal
            </h2>
            <p className="text-xs text-slate-500 font-mono">
              {transaction.receiptNumber} · {transaction.paymentMethod}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setPaperWidth('58mm')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  paperWidth === '58mm'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                58mm
              </button>
              <button
                type="button"
                onClick={() => setPaperWidth('80mm')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  paperWidth === '80mm'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                80mm
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup struk"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Thermal Receipt Preview Canvas */}
        <div className="bg-slate-100 p-6 flex justify-center max-h-[55vh] overflow-y-auto">
          <div
            className={`thermal-receipt-print-area bg-white text-slate-950 font-mono text-xs leading-relaxed border border-slate-200 p-4 ${
              paperWidth === '58mm' ? 'w-[248px]' : 'w-[320px]'
            }`}
          >
            <div className="text-center mb-2">
              <div className="text-sm font-bold uppercase tracking-wide">
                {storeSettings.storeName || 'Azka Shop'}
              </div>
              {storeSettings.address && (
                <div className="text-[11px] text-slate-700 leading-tight mt-0.5">
                  {storeSettings.address}
                </div>
              )}
              {storeSettings.phone && (
                <div className="text-[11px] text-slate-700">
                  Telp: {storeSettings.phone}
                </div>
              )}
            </div>

            <div className="border-t border-b border-dashed border-slate-400 py-1.5 my-2 text-[11px] space-y-0.5">
              <div className="flex justify-between">
                <span>No:</span>
                <span>{transaction.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Tgl:</span>
                <span>{txDate}</span>
              </div>
              <div className="flex justify-between">
                <span>Kasir:</span>
                <span className="truncate max-w-[140px]">{transaction.cashierName}</span>
              </div>
              {transaction.customerName && transaction.customerName !== 'Umum' && (
                <div className="flex justify-between">
                  <span>Pelanggan:</span>
                  <span className="truncate max-w-[140px]">{transaction.customerName}</span>
                </div>
              )}
            </div>

            {transaction.status === 'voided' && (
              <div className="text-center font-bold text-red-700 border border-red-400 py-1 my-1">
                TRANSAKSI DIBATALKAN
              </div>
            )}

            <div className="space-y-2 py-1">
              {items.map((item) => (
                <div key={item.id}>
                  <div className="font-semibold text-slate-900 leading-tight">
                    {item.productName}
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-800">
                    <span>
                      {formatNumberId(item.quantity)} {item.unitLabel} ×{' '}
                      {formatRupiah(item.unitPrice).replace('Rp ', '')}
                    </span>
                    <span className="font-medium">
                      {formatRupiah(item.lineTotal).replace('Rp ', '')}
                    </span>
                  </div>
                  {item.conversionFactor !== 1 && (
                    <div className="text-[10px] text-slate-500">
                      Konversi stok: -{formatNumberId(item.baseQuantityDeducted)} {item.baseUnit}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t border-dashed border-slate-400 pt-2 mt-2 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatRupiah(transaction.subtotal)}</span>
              </div>
              {transaction.discount > 0 && (
                <div className="flex justify-between">
                  <span>Diskon</span>
                  <span>-{formatRupiah(transaction.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs font-bold border-t border-dashed border-slate-300 pt-1">
                <span>TOTAL</span>
                <span>{formatRupiah(transaction.totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Bayar ({transaction.paymentMethod})</span>
                <span>{formatRupiah(transaction.amountPaid)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Kembali</span>
                <span>{formatRupiah(transaction.changeAmount)}</span>
              </div>
            </div>

            <div className="border-t border-dashed border-slate-400 mt-3 pt-2 text-center text-[11px] text-slate-700">
              {storeSettings.receiptFooter || 'Terima kasih sudah berbelanja di Azka Shop!'}
            </div>
          </div>
        </div>

        {/* Feedback */}
        {feedback && (
          <div
            className={`px-5 py-2.5 text-xs font-medium border-t ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-700 border-red-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Footer Actions */}
        <div className="p-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5 bg-white">
          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Tersalin' : 'Salin Teks Struk'}
          </button>

          <div className="flex items-center gap-2 ml-auto">
            {activePrinter.mode !== 'none' && (
              <button
                type="button"
                onClick={handleDirectThermalPrint}
                disabled={printingDirect}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bluetooth className="w-4 h-4" />
                {printingDirect ? 'Mengirim...' : 'Cetak ESC/POS'}
              </button>
            )}

            <button
              type="button"
              onClick={handleBrowserPrint}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Cetak Struk Thermal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
