import { PrinterConfig, StoreSettings, ThermalPaperWidth, Transaction, TransactionItem } from '../types/shop';
import { formatNumberId, formatRupiah } from './conversion';

// Minimal TypeScript declarations for Web Bluetooth & Web Serial APIs
interface BluetoothRemoteGATTCharacteristicLike {
  properties: { write?: boolean; writeWithoutResponse?: boolean };
  writeValueWithResponse?: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValue?: (value: BufferSource) => Promise<void>;
}

interface BluetoothRemoteGATTServiceLike {
  getCharacteristics(): Promise<BluetoothRemoteGATTCharacteristicLike[]>;
}

interface BluetoothRemoteGATTServerLike {
  connected: boolean;
  connect(): Promise<BluetoothRemoteGATTServerLike>;
  disconnect(): void;
  getPrimaryServices(): Promise<BluetoothRemoteGATTServiceLike[]>;
}

interface BluetoothDeviceLike {
  id: string;
  name?: string;
  gatt?: BluetoothRemoteGATTServerLike;
}

interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  writable: WritableStream<Uint8Array> | null;
}

export type PrinterConnectionMode = 'none' | 'bluetooth' | 'serial';

export interface ActivePrinterState {
  mode: PrinterConnectionMode;
  deviceName: string;
}

const THERMAL_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
];

let connectedBtDevice: BluetoothDeviceLike | null = null;
let connectedBtChar: BluetoothRemoteGATTCharacteristicLike | null = null;
let connectedSerialPort: SerialPortLike | null = null;

export function getStoredPrinterConfig(): PrinterConfig {
  try {
    const raw = localStorage.getItem('azka_shop_printer_config');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PrinterConfig>;
      return {
        paperWidth: parsed.paperWidth === '80mm' ? '80mm' : '58mm',
        autoPrintAfterCheckout: Boolean(parsed.autoPrintAfterCheckout),
        baudRate:
          parsed.baudRate === 19200 || parsed.baudRate === 38400 || parsed.baudRate === 115200
            ? parsed.baudRate
            : 9600,
        openCashDrawer: Boolean(parsed.openCashDrawer),
      };
    }
  } catch {
    // Fallback to default config
  }
  return {
    paperWidth: '58mm',
    autoPrintAfterCheckout: false,
    baudRate: 9600,
    openCashDrawer: false,
  };
}

export function savePrinterConfig(config: PrinterConfig): void {
  try {
    localStorage.setItem('azka_shop_printer_config', JSON.stringify(config));
  } catch {
    // Ignore storage quota issues
  }
}

export function isWebBluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export function getActivePrinterState(): ActivePrinterState {
  if (connectedBtDevice && connectedBtDevice.gatt?.connected && connectedBtChar) {
    return {
      mode: 'bluetooth',
      deviceName: connectedBtDevice.name || 'Printer Bluetooth Thermal',
    };
  }
  if (connectedSerialPort && connectedSerialPort.writable) {
    return {
      mode: 'serial',
      deviceName: 'Printer Thermal USB / Serial',
    };
  }
  return { mode: 'none', deviceName: '' };
}

export async function connectBluetoothPrinter(): Promise<ActivePrinterState> {
  if (!isWebBluetoothSupported()) {
    throw new Error('Browser ini belum mendukung Web Bluetooth. Gunakan Chrome/Edge atau cetak via Browser.');
  }
  const nav = navigator as unknown as {
    bluetooth: {
      requestDevice: (opts: {
        acceptAllDevices?: boolean;
        optionalServices?: string[];
      }) => Promise<BluetoothDeviceLike>;
    };
  };

  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: THERMAL_SERVICES,
  });

  if (!device.gatt) {
    throw new Error('Perangkat Bluetooth tidak memiliki layanan GATT printer.');
  }

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let writableChar: BluetoothRemoteGATTCharacteristicLike | null = null;
  for (const service of services) {
    try {
      const chars = await service.getCharacteristics();
      for (const c of chars) {
        if (c.properties.writeWithoutResponse || c.properties.write) {
          writableChar = c;
          break;
        }
      }
      if (writableChar) break;
    } catch {
      // Continue scanning other GATT services
    }
  }

  if (!writableChar) {
    server.disconnect();
    throw new Error('Tidak ditemukan karakteristik tulis (Write) pada printer Bluetooth ini.');
  }

  connectedBtDevice = device;
  connectedBtChar = writableChar;
  return {
    mode: 'bluetooth',
    deviceName: device.name || 'Printer Bluetooth Thermal',
  };
}

export async function connectSerialPrinter(baudRate: number): Promise<ActivePrinterState> {
  if (!isWebSerialSupported()) {
    throw new Error('Browser ini belum mendukung Web Serial (USB). Gunakan Chrome/Edge Desktop atau cetak via Browser.');
  }
  const nav = navigator as unknown as {
    serial: { requestPort: () => Promise<SerialPortLike> };
  };

  const port = await nav.serial.requestPort();
  await port.open({ baudRate });
  connectedSerialPort = port;
  return {
    mode: 'serial',
    deviceName: `Printer USB/Serial (${baudRate} bps)`,
  };
}

export async function disconnectThermalPrinter(): Promise<void> {
  if (connectedBtDevice?.gatt?.connected) {
    connectedBtDevice.gatt.disconnect();
  }
  connectedBtDevice = null;
  connectedBtChar = null;

  if (connectedSerialPort) {
    try {
      await connectedSerialPort.close();
    } catch {
      // Ignore already closed port
    }
  }
  connectedSerialPort = null;
}

export async function sendBytesToThermalPrinter(bytes: Uint8Array): Promise<void> {
  if (connectedBtDevice?.gatt?.connected && connectedBtChar) {
    const chunkSize = 20;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const slice = bytes.slice(offset, offset + chunkSize);
      if (connectedBtChar.properties.writeWithoutResponse && connectedBtChar.writeValueWithoutResponse) {
        await connectedBtChar.writeValueWithoutResponse(slice);
      } else if (connectedBtChar.writeValueWithResponse) {
        await connectedBtChar.writeValueWithResponse(slice);
      } else if (connectedBtChar.writeValue) {
        await connectedBtChar.writeValue(slice);
      }
      await new Promise((r) => setTimeout(r, 12));
    }
    return;
  }

  if (connectedSerialPort?.writable) {
    const writer = connectedSerialPort.writable.getWriter();
    try {
      await writer.write(bytes);
    } finally {
      writer.releaseLock();
    }
    return;
  }

  throw new Error('Printer thermal belum terhubung.');
}

// ESC/POS Encoder Helpers
const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

function encodeAscii(text: string): number[] {
  const sanitized = text
    .replace(/[^\x20-\x7E\n]/g, (ch) => {
      if (ch === '×') return 'x';
      if (ch === '–' || ch === '—') return '-';
      if (ch === '·') return '.';
      return ' ';
    });
  const bytes: number[] = [];
  for (let i = 0; i < sanitized.length; i++) {
    bytes.push(sanitized.charCodeAt(i) & 0x7f);
  }
  return bytes;
}

function padColumns(left: string, right: string, width: number): string {
  const cleanLeft = left.trim();
  const cleanRight = right.trim();
  const spaceCount = width - cleanLeft.length - cleanRight.length;
  if (spaceCount >= 1) {
    return cleanLeft + ' '.repeat(spaceCount) + cleanRight;
  }
  const maxLeft = Math.max(4, width - cleanRight.length - 1);
  return cleanLeft.slice(0, maxLeft) + ' ' + cleanRight;
}

function wrapText(text: string, width: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word.slice(0, width);
    } else if (current.length + 1 + word.length <= width) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word.slice(0, width);
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

export function buildEscPosReceipt(
  tx: Transaction,
  items: TransactionItem[],
  store: StoreSettings,
  paperWidth: ThermalPaperWidth,
  openCashDrawer = false
): Uint8Array {
  const cols = paperWidth === '80mm' ? 48 : 32;
  const divider = '-'.repeat(cols);
  const doubleDivider = '='.repeat(cols);
  const buf: number[] = [];

  const pushLine = (line = '') => {
    buf.push(...encodeAscii(line), LF);
  };

  // Initialize printer
  buf.push(ESC, 0x40);
  // Align Center
  buf.push(ESC, 0x61, 0x01);
  // Double height + width bold for store title
  buf.push(ESC, 0x45, 0x01);
  buf.push(GS, 0x21, 0x11);
  pushLine(store.storeName || 'AZKA SHOP');
  // Normal size
  buf.push(GS, 0x21, 0x00);
  buf.push(ESC, 0x45, 0x00);

  if (store.address) {
    for (const line of wrapText(store.address, cols)) pushLine(line);
  }
  if (store.phone) {
    pushLine(`Telp: ${store.phone}`);
  }

  // Align Left
  buf.push(ESC, 0x61, 0x00);
  pushLine(doubleDivider);

  const dateStr = tx.createdAt
    ? tx.createdAt.toDate().toLocaleString('id-ID', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleString('id-ID');

  pushLine(padColumns('No:', tx.receiptNumber, cols));
  pushLine(padColumns('Tgl:', dateStr, cols));
  pushLine(padColumns('Kasir:', tx.cashierName.slice(0, cols - 7), cols));
  if (tx.customerName && tx.customerName !== 'Umum') {
    pushLine(padColumns('Plg:', tx.customerName.slice(0, cols - 5), cols));
  }
  pushLine(divider);

  for (const item of items) {
    for (const line of wrapText(item.productName, cols)) {
      pushLine(line);
    }
    const qtyDetail = `${formatNumberId(item.quantity)} ${item.unitLabel} x ${formatRupiah(item.unitPrice).replace('Rp ', '')}`;
    const totalCol = formatRupiah(item.lineTotal).replace('Rp ', '');
    pushLine(padColumns(qtyDetail, totalCol, cols));
    if (item.conversionFactor !== 1) {
      pushLine(`  (Stok: -${formatNumberId(item.baseQuantityDeducted)} ${item.baseUnit})`);
    }
  }

  pushLine(divider);
  pushLine(padColumns('Subtotal', formatRupiah(tx.subtotal), cols));
  if (tx.discount > 0) {
    pushLine(padColumns('Diskon', `-${formatRupiah(tx.discount)}`, cols));
  }

  buf.push(ESC, 0x45, 0x01);
  pushLine(padColumns('TOTAL', formatRupiah(tx.totalAmount), cols));
  buf.push(ESC, 0x45, 0x00);

  pushLine(padColumns(`Bayar (${tx.paymentMethod})`, formatRupiah(tx.amountPaid), cols));
  pushLine(padColumns('Kembali', formatRupiah(tx.changeAmount), cols));
  pushLine(doubleDivider);

  // Align Center for Footer
  buf.push(ESC, 0x61, 0x01);
  const footer = store.receiptFooter || 'Terima kasih sudah berbelanja di Azka Shop';
  for (const line of wrapText(footer, cols)) {
    pushLine(line);
  }
  pushLine('');
  pushLine('');
  pushLine('');

  if (openCashDrawer) {
    buf.push(ESC, 0x70, 0x00, 0x19, 0xfa);
  }

  // Partial Cut
  buf.push(GS, 0x56, 0x42, 0x00);

  return new Uint8Array(buf);
}

export function buildTestPageEscPos(
  store: StoreSettings,
  paperWidth: ThermalPaperWidth
): Uint8Array {
  const cols = paperWidth === '80mm' ? 48 : 32;
  const buf: number[] = [];
  const pushLine = (line = '') => buf.push(...encodeAscii(line), LF);

  buf.push(ESC, 0x40);
  buf.push(ESC, 0x61, 0x01);
  buf.push(ESC, 0x45, 0x01);
  pushLine(store.storeName || 'AZKA SHOP');
  buf.push(ESC, 0x45, 0x00);
  pushLine(`TES PRINTER THERMAL (${paperWidth})`);
  pushLine('-'.repeat(cols));
  buf.push(ESC, 0x61, 0x00);
  pushLine(padColumns('Lebar Baris', `${cols} karakter`, cols));
  pushLine(padColumns('Contoh Beras', '1 Karung (25 Kg)', cols));
  pushLine(padColumns('Konversi', '1 L Beras = 0.8 Kg', cols));
  pushLine(padColumns('Status', 'SIAP CETAK', cols));
  pushLine('-'.repeat(cols));
  buf.push(ESC, 0x61, 0x01);
  pushLine('Koneksi printer berhasil.');
  pushLine('');
  pushLine('');
  pushLine('');
  buf.push(GS, 0x56, 0x42, 0x00);

  return new Uint8Array(buf);
}

export function formatReceiptPlainText(
  tx: Transaction,
  items: TransactionItem[],
  store: StoreSettings
): string {
  const dateStr = tx.createdAt
    ? tx.createdAt.toDate().toLocaleString('id-ID')
    : new Date().toLocaleString('id-ID');

  const lines: string[] = [
    `*${store.storeName || 'AZKA SHOP'}*`,
    store.address ? store.address : '',
    store.phone ? `Telp: ${store.phone}` : '',
    '--------------------------------',
    `No Struk : ${tx.receiptNumber}`,
    `Tanggal  : ${dateStr}`,
    `Kasir    : ${tx.cashierName}`,
    tx.customerName && tx.customerName !== 'Umum' ? `Pelanggan: ${tx.customerName}` : '',
    '--------------------------------',
  ].filter(Boolean);

  for (const item of items) {
    lines.push(`${item.productName}`);
    lines.push(
      `  ${formatNumberId(item.quantity)} ${item.unitLabel} x ${formatRupiah(item.unitPrice)} = ${formatRupiah(item.lineTotal)}`
    );
  }

  lines.push('--------------------------------');
  lines.push(`Subtotal : ${formatRupiah(tx.subtotal)}`);
  if (tx.discount > 0) {
    lines.push(`Diskon   : -${formatRupiah(tx.discount)}`);
  }
  lines.push(`*TOTAL   : ${formatRupiah(tx.totalAmount)}*`);
  lines.push(`Bayar (${tx.paymentMethod}) : ${formatRupiah(tx.amountPaid)}`);
  lines.push(`Kembali  : ${formatRupiah(tx.changeAmount)}`);
  lines.push('--------------------------------');
  lines.push(store.receiptFooter || 'Terima kasih sudah berbelanja di Azka Shop');

  return lines.join('\n');
}
