import React, { useEffect, useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  MonitorSmartphone,
  Printer,
  Store,
  Usb,
  Users,
} from 'lucide-react';
import {
  MAX_LEN,
  OWNER_EMAIL,
  PrinterConfig,
  StoreSettings,
  UserProfile,
} from '../types/shop';
import {
  ActivePrinterState,
  buildTestPageEscPos,
  connectBluetoothPrinter,
  connectSerialPrinter,
  disconnectThermalPrinter,
  isWebBluetoothSupported,
  isWebSerialSupported,
  sendBytesToThermalPrinter,
} from '../utils/thermalPrinter';
import { DEVICE_LABEL_PRESETS } from '../utils/device';
import { saveStoreSettings, updateStaffStatus } from '../services/firestoreService';

interface SettingsViewProps {
  storeSettings: StoreSettings;
  printerConfig: PrinterConfig;
  onUpdatePrinterConfig: (next: PrinterConfig) => void;
  activePrinter: ActivePrinterState;
  onPrinterStateChange: (state: ActivePrinterState) => void;
  deviceLabel: string;
  onUpdateDeviceLabel: (label: string) => void;
  staff: UserProfile;
  isAdmin: boolean;
  staffList: UserProfile[];
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  storeSettings,
  printerConfig,
  onUpdatePrinterConfig,
  activePrinter,
  onPrinterStateChange,
  deviceLabel,
  onUpdateDeviceLabel,
  staff,
  isAdmin,
  staffList,
}) => {
  const [storeName, setStoreName] = useState(storeSettings.storeName);
  const [address, setAddress] = useState(storeSettings.address);
  const [phone, setPhone] = useState(storeSettings.phone);
  const [receiptFooter, setReceiptFooter] = useState(storeSettings.receiptFooter);
  const [savingStore, setSavingStore] = useState(false);
  const [storeMsg, setStoreMsg] = useState<string | null>(null);

  const [deviceInput, setDeviceInput] = useState(deviceLabel);
  const [deviceMsg, setDeviceMsg] = useState<string | null>(null);

  const [confirmToggleUid, setConfirmToggleUid] = useState<string | null>(null);
  const [updatingStaffUid, setUpdatingStaffUid] = useState<string | null>(null);
  const [staffMsg, setStaffMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [printerMsg, setPrinterMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [busyPrinter, setBusyPrinter] = useState(false);

  useEffect(() => {
    setDeviceInput(deviceLabel);
  }, [deviceLabel]);

  useEffect(() => {
    setStoreName(storeSettings.storeName);
    setAddress(storeSettings.address);
    setPhone(storeSettings.phone);
    setReceiptFooter(storeSettings.receiptFooter);
  }, [storeSettings]);

  const handleConnectBluetooth = async () => {
    setPrinterMsg(null);
    setBusyPrinter(true);
    try {
      const state = await connectBluetoothPrinter();
      onPrinterStateChange(state);
      setPrinterMsg({ type: 'ok', text: `Terhubung ke ${state.deviceName}.` });
    } catch (err) {
      setPrinterMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghubungkan printer Bluetooth.',
      });
    } finally {
      setBusyPrinter(false);
    }
  };

  const handleConnectSerial = async () => {
    setPrinterMsg(null);
    setBusyPrinter(true);
    try {
      const state = await connectSerialPrinter(printerConfig.baudRate);
      onPrinterStateChange(state);
      setPrinterMsg({ type: 'ok', text: `Terhubung ke ${state.deviceName}.` });
    } catch (err) {
      setPrinterMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghubungkan printer USB/Serial.',
      });
    } finally {
      setBusyPrinter(false);
    }
  };

  const handleDisconnect = async () => {
    await disconnectThermalPrinter();
    onPrinterStateChange({ mode: 'none', deviceName: '' });
    setPrinterMsg({ type: 'ok', text: 'Koneksi printer diputuskan.' });
  };

  const handleTestPrint = async () => {
    setPrinterMsg(null);
    setBusyPrinter(true);
    try {
      const bytes = buildTestPageEscPos(storeSettings, printerConfig.paperWidth);
      await sendBytesToThermalPrinter(bytes);
      setPrinterMsg({ type: 'ok', text: 'Halaman tes berhasil dicetak.' });
    } catch (err) {
      setPrinterMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mencetak halaman tes.',
      });
    } finally {
      setBusyPrinter(false);
    }
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoreMsg(null);
    setSavingStore(true);
    try {
      await saveStoreSettings(
        { storeName, address, phone, receiptFooter },
        staff
      );
      setStoreMsg('Pengaturan struk toko berhasil disimpan.');
    } catch (err) {
      setStoreMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingStore(false);
    }
  };

  const handleSaveDeviceLabel = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDeviceLabel(deviceInput);
    setDeviceMsg('Nama perangkat diperbarui dan otomatis tercatat di transaksi baru.');
  };

  const handleToggleStaffActive = async (target: UserProfile) => {
    setStaffMsg(null);
    setUpdatingStaffUid(target.uid);
    try {
      const nextActive = !target.isActive;
      await updateStaffStatus(target.uid, nextActive);
      setConfirmToggleUid(null);
      setStaffMsg({
        type: 'ok',
        text: `Akun ${target.displayName} ${nextActive ? 'diaktifkan kembali' : 'dinonaktifkan'}.`,
      });
    } catch (err) {
      setStaffMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengubah status staf.',
      });
    } finally {
      setUpdatingStaffUid(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6 pb-24 lg:pb-8">
      {/* Device Identity Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-4">
          <MonitorSmartphone className="w-5 h-5 text-emerald-700" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Identitas Perangkat Kasir Ini
            </h2>
            <p className="text-xs text-slate-500">
              Memudahkan pemilik membedakan transaksi dan restok dari beberapa perangkat aktif
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveDeviceLabel} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              maxLength={MAX_LEN.DEVICE_LABEL}
              value={deviceInput}
              onChange={(e) => {
                setDeviceInput(e.target.value);
                setDeviceMsg(null);
              }}
              placeholder="Contoh: Kasir Depan, HP Kasir 2, Tablet Gudang"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Simpan Nama Perangkat
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">Pilih cepat:</span>
            {DEVICE_LABEL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setDeviceInput(preset);
                  onUpdateDeviceLabel(preset);
                  setDeviceMsg(`Perangkat ini ditandai sebagai "${preset}".`);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  deviceLabel === preset
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          {deviceMsg && (
            <p className="text-xs font-medium text-emerald-700">{deviceMsg}</p>
          )}
        </form>
      </section>

      {/* Thermal Printer Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <Printer className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Integrasi Printer Thermal (Perangkat Ini)
              </h2>
              <p className="text-xs text-slate-500">
                Cetak langsung via Bluetooth/USB ESC-POS atau melalui driver cetak sistem
              </p>
            </div>
          </div>
          <div className="text-xs font-semibold">
            {activePrinter.mode !== 'none' ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Terhubung: {activePrinter.deviceName}
              </span>
            ) : (
              <span className="text-slate-500">Mode Cetak Browser / Sistem</span>
            )}
          </div>
        </div>

        {printerMsg && (
          <div
            className={`p-3 rounded-lg border text-xs font-medium ${
              printerMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {printerMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Lebar Kertas Thermal
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePrinterConfig({ ...printerConfig, paperWidth: '58mm' })
                  }
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    printerConfig.paperWidth === '58mm'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  58mm (32 Kolom)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePrinterConfig({ ...printerConfig, paperWidth: '80mm' })
                  }
                  className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    printerConfig.paperWidth === '80mm'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  80mm (48 Kolom)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Baud Rate USB / Serial
              </label>
              <select
                value={printerConfig.baudRate}
                onChange={(e) =>
                  onUpdatePrinterConfig({
                    ...printerConfig,
                    baudRate: Number(e.target.value) as PrinterConfig['baudRate'],
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
              >
                <option value={9600}>9600 bps (Standar)</option>
                <option value={19200}>19200 bps</option>
                <option value={38400}>38400 bps</option>
                <option value={115200}>115200 bps (Cepat)</option>
              </select>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printerConfig.autoPrintAfterCheckout}
                  onChange={(e) =>
                    onUpdatePrinterConfig({
                      ...printerConfig,
                      autoPrintAfterCheckout: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                />
                Otomatis cetak ke ESC/POS saat transaksi selesai (jika terhubung)
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printerConfig.openCashDrawer}
                  onChange={(e) =>
                    onUpdatePrinterConfig({
                      ...printerConfig,
                      openCashDrawer: e.target.checked,
                    })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-emerald-700"
                />
                Kirim sinyal buka laci kasir (Cash Drawer RJ11)
              </label>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Koneksi Langsung Perangkat Keras
            </label>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleConnectBluetooth}
                disabled={busyPrinter || !isWebBluetoothSupported()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <Bluetooth className="w-4 h-4 text-blue-600" />
                {isWebBluetoothSupported()
                  ? 'Hubungkan Printer Bluetooth'
                  : 'Web Bluetooth Tidak Tersedia di Browser Ini'}
              </button>

              <button
                type="button"
                onClick={handleConnectSerial}
                disabled={busyPrinter || !isWebSerialSupported()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <Usb className="w-4 h-4 text-emerald-700" />
                {isWebSerialSupported()
                  ? 'Hubungkan Printer USB / Serial'
                  : 'Web Serial Tidak Tersedia di Browser Ini'}
              </button>

              {activePrinter.mode !== 'none' && (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleTestPrint}
                    disabled={busyPrinter}
                    className="flex-1 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                  >
                    Tes Cetak Thermal
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="px-4 py-2.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                  >
                    Putuskan
                  </button>
                </div>
              )}
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Tip: Untuk Android/iPhone atau printer yang sudah terpasang di Windows/macOS, tombol "Cetak Struk Thermal" selalu dapat mencetak via dialog cetak browser dengan ukuran kertas 58mm/80mm.
            </p>
          </div>
        </div>
      </section>

      {/* Store Receipt Identity */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-4">
          <Store className="w-5 h-5 text-emerald-700" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Identitas Struk Toko
            </h2>
            <p className="text-xs text-slate-500">
              Informasi header dan catatan kaki yang tampil pada setiap struk pelanggan
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveStore} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Toko
              </label>
              <input
                type="text"
                maxLength={MAX_LEN.STORE_NAME}
                disabled={!isAdmin}
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nomor Telepon / WhatsApp
              </label>
              <input
                type="text"
                maxLength={MAX_LEN.PHONE}
                disabled={!isAdmin}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Alamat Toko
            </label>
            <input
              type="text"
              maxLength={MAX_LEN.ADDRESS}
              disabled={!isAdmin}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pesan Penutup Struk
            </label>
            <input
              type="text"
              maxLength={MAX_LEN.FOOTER}
              disabled={!isAdmin}
              value={receiptFooter}
              onChange={(e) => setReceiptFooter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50"
            />
          </div>

          {storeMsg && (
            <p className="text-xs font-medium text-emerald-700">{storeMsg}</p>
          )}

          {isAdmin ? (
            <button
              type="submit"
              disabled={savingStore}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {savingStore ? 'Menyimpan...' : 'Simpan Identitas Toko'}
            </button>
          ) : (
            <p className="text-xs text-slate-500">
              Hanya pemilik toko yang dapat mengubah identitas struk utama.
            </p>
          )}
        </form>
      </section>

      {/* Staff Directory (Owner View) */}
      {isAdmin && (
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-200 pb-4">
            <Users className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Staf Terdaftar ({staffList.length})
              </h2>
              <p className="text-xs text-slate-500">
                Petugas baru otomatis aktif saat masuk dengan Google. Nonaktifkan kapan saja bila staf tidak lagi bertugas.
              </p>
            </div>
          </div>

          {staffMsg && (
            <div
              className={`p-3 rounded-lg border text-xs font-medium ${
                staffMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {staffMsg.text}
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {staffList.map((u) => {
              const isSelf = u.uid === staff.uid;
              const isPrimaryOwner = u.email === OWNER_EMAIL;
              const canManage = !isSelf && !isPrimaryOwner;
              const isConfirming = confirmToggleUid === u.uid;
              const isUpdating = updatingStaffUid === u.uid;

              return (
                <div
                  key={u.uid}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {u.displayName}
                      {isSelf && (
                        <span className="text-xs font-normal text-slate-500 ml-1.5">
                          (Anda)
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {u.email}
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span>{u.role === 'owner' ? 'Pemilik' : 'Staf Kasir'}</span>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`font-semibold ${
                          u.isActive ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                  </div>

                  {canManage && (
                    <div className="shrink-0">
                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleStaffActive(u)}
                            disabled={isUpdating}
                            className={`px-3 py-1.5 text-xs font-semibold text-white rounded-md whitespace-nowrap cursor-pointer ${
                              u.isActive
                                ? 'bg-red-600 hover:bg-red-700'
                                : 'bg-emerald-700 hover:bg-emerald-800'
                            }`}
                          >
                            {isUpdating
                              ? 'Memproses...'
                              : u.isActive
                              ? 'Ya, Nonaktifkan'
                              : 'Ya, Aktifkan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmToggleUid(null)}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmToggleUid(u.uid)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                            u.isActive
                              ? 'text-red-700 bg-red-50 hover:bg-red-100 border-red-200'
                              : 'text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border-emerald-200'
                          }`}
                        >
                          {u.isActive ? 'Nonaktifkan Akses' : 'Aktifkan Kembali'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
