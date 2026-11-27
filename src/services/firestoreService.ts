import {
  collection,
  deleteDoc,
  doc,
  enableNetwork,
  getDoc,
  getDocFromCache,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  auth,
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from '../lib/firebase';
import {
  CartItem,
  MAX_LEN,
  OWNER_EMAIL,
  PaymentMethod,
  Product,
  SellUnit,
  STORE_ID,
  StockLog,
  StoreSettings,
  Transaction,
  TransactionItem,
  UserProfile,
} from '../types/shop';
import { convertToBase, roundQty } from '../utils/conversion';
import { getStoredDeviceLabel, sanitizeDeviceLabel } from '../utils/device';
import { STARTER_PRODUCTS } from '../data/starterProducts';

export function sanitizeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

export function generateReceiptNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `AZK-${yy}${mm}${dd}-${rand}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const isOwner = user.email === OWNER_EMAIL && user.emailVerified;
  const fallbackProfile: UserProfile = {
    uid: user.uid,
    displayName: (user.displayName || user.email?.split('@')[0] || 'Staf Azka').slice(0, 100),
    email: (user.email || '').slice(0, 150),
    role: isOwner ? 'owner' : 'staff',
    isActive: true,
  };

  try {
    let snap = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        snap = await getDoc(userRef);
        break;
      } catch (err) {
        if (isFirestoreOfflineError(err)) {
          if (attempt === 0) {
            await enableNetwork(db).catch(() => undefined);
            await new Promise((r) => setTimeout(r, 400));
            continue;
          }
          try {
            const cached = await getDocFromCache(userRef);
            if (cached.exists()) {
              return cached.data() as UserProfile;
            }
          } catch {
            // Cache miss when offline; continue with fallback & queued write
          }
          return fallbackProfile;
        }
        throw err;
      }
    }

    if (snap && snap.exists()) {
      return snap.data() as UserProfile;
    }

    const profile: Record<string, unknown> = {
      uid: fallbackProfile.uid,
      displayName: fallbackProfile.displayName,
      email: fallbackProfile.email,
      role: fallbackProfile.role,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, profile);

    if (isOwner) {
      const adminRef = doc(db, 'admins', user.uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid: user.uid,
          createdAt: serverTimestamp(),
        });
      }
      const settingsRef = doc(db, 'storeSettings', 'main');
      const settingsSnap = await getDoc(settingsRef);
      if (!settingsSnap.exists()) {
        await setDoc(settingsRef, {
          storeId: STORE_ID,
          storeName: 'Azka Shop',
          address: 'Jl. Raya Kelontong No. 12, Indonesia',
          phone: '0812-3456-7890',
          receiptFooter: 'Terima kasih telah berbelanja di Azka Shop!',
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
    }

    return fallbackProfile;
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      return fallbackProfile;
    }
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeProducts(
  onData: (products: Product[]) => void
): () => void {
  const q = query(collection(db, 'products'), where('storeId', '==', STORE_ID));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Product[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Product, 'id'>),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name, 'id'));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'products');
    }
  );
}

export function subscribeTransactions(
  user: User,
  isOwnerOrAdmin: boolean,
  onData: (txs: Transaction[]) => void
): () => void {
  const q = isOwnerOrAdmin
    ? query(collection(db, 'transactions'), orderBy('createdAt', 'desc'))
    : query(
        collection(db, 'transactions'),
        where('cashierId', '==', user.uid)
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Transaction[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Transaction, 'id'>),
      }));
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? 0;
        const tb = b.createdAt?.toMillis() ?? 0;
        return tb - ta;
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'transactions');
    }
  );
}

export function subscribeStockLogs(
  user: User,
  isOwnerOrAdmin: boolean,
  onData: (logs: StockLog[]) => void
): () => void {
  const q = isOwnerOrAdmin
    ? query(collection(db, 'stockLogs'), orderBy('createdAt', 'desc'))
    : query(collection(db, 'stockLogs'), where('staffId', '==', user.uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: StockLog[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<StockLog, 'id'>),
      }));
      items.sort((a, b) => {
        const ta = a.createdAt?.toMillis() ?? 0;
        const tb = b.createdAt?.toMillis() ?? 0;
        return tb - ta;
      });
      onData(items.slice(0, 60));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'stockLogs');
    }
  );
}

export function subscribeStoreSettings(
  onData: (settings: StoreSettings) => void
): () => void {
  const ref = doc(db, 'storeSettings', 'main');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as StoreSettings);
      } else {
        onData({
          storeId: STORE_ID,
          storeName: 'Azka Shop',
          address: 'Toko Kelontong & Sembako Lengkap',
          phone: '',
          receiptFooter: 'Terima kasih telah berbelanja di Azka Shop!',
        });
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'storeSettings/main');
    }
  );
}

export function subscribeStaffUsers(
  onData: (users: UserProfile[]) => void
): () => void {
  const q = query(collection(db, 'users'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as UserProfile);
      list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  );
}

export function subscribeCurrentUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void
): () => void {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as UserProfile);
      } else {
        onData(null);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, userPath);
    }
  );
}

export async function updateStaffStatus(
  targetUid: string,
  isActive: boolean
): Promise<void> {
  const userPath = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      isActive: Boolean(isActive),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function saveProduct(
  input: {
    id?: string;
    sku: string;
    name: string;
    category: Product['category'];
    baseUnit: Product['baseUnit'];
    stockBase: number;
    minStockBase: number;
    costPricePerBase: number;
    sellUnits: SellUnit[];
    isActive: boolean;
  },
  staff: UserProfile
): Promise<string> {
  const sanitizedSku = sanitizeId(input.sku.toUpperCase(), 'SKU').slice(0, MAX_LEN.SKU);
  const cleanSellUnits = input.sellUnits.slice(0, MAX_LEN.MAX_SELL_UNITS).map((u, idx) => ({
    id: sanitizeId(u.id || `u_${idx + 1}`, 'u').slice(0, 40),
    label: u.label.trim().slice(0, MAX_LEN.UNIT_LABEL) || 'Satuan',
    unitType: u.unitType,
    conversionFactor: Math.max(0.001, Math.min(10000, roundQty(u.conversionFactor))),
    price: Math.max(0, Math.min(100000000, Math.round(u.price))),
  }));

  const productId = input.id
    ? sanitizeId(input.id, 'prod')
    : `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ref = doc(db, 'products', productId);

  try {
    if (input.id) {
      await updateDoc(ref, {
        sku: sanitizedSku,
        name: input.name.trim().slice(0, MAX_LEN.PRODUCT_NAME),
        category: input.category,
        baseUnit: input.baseUnit,
        stockBase: Math.max(0, Math.min(1000000, roundQty(input.stockBase))),
        minStockBase: Math.max(0, Math.min(100000, roundQty(input.minStockBase))),
        costPricePerBase: Math.max(0, Math.min(100000000, Math.round(input.costPricePerBase))),
        sellUnits: cleanSellUnits,
        isActive: Boolean(input.isActive),
        updatedBy: staff.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        storeId: STORE_ID,
        sku: sanitizedSku,
        name: input.name.trim().slice(0, MAX_LEN.PRODUCT_NAME),
        category: input.category,
        baseUnit: input.baseUnit,
        stockBase: Math.max(0, Math.min(1000000, roundQty(input.stockBase))),
        minStockBase: Math.max(0, Math.min(100000, roundQty(input.minStockBase))),
        costPricePerBase: Math.max(0, Math.min(100000000, Math.round(input.costPricePerBase))),
        sellUnits: cleanSellUnits,
        isActive: Boolean(input.isActive),
        createdBy: staff.uid,
        updatedBy: staff.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return productId;
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, `products/${productId}`);
  }
}

export async function removeProduct(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function adjustProductStock(params: {
  product: Product;
  mode: 'restock' | 'adjustment';
  unitLabel: string;
  conversionFactor: number;
  quantityInput: number;
  note: string;
  staff: UserProfile;
  deviceLabel?: string;
}): Promise<number> {
  const { product, mode, unitLabel, conversionFactor, quantityInput, note, staff, deviceLabel } = params;
  const cleanDeviceLabel = sanitizeDeviceLabel(deviceLabel ?? getStoredDeviceLabel());
  const productRef = doc(db, 'products', product.id);
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const logRef = doc(db, 'stockLogs', logId);

  try {
    const newStock = await runTransaction(db, async (tx) => {
      const prodSnap = await tx.get(productRef);
      if (!prodSnap.exists()) {
        throw new Error('Barang tidak ditemukan di database.');
      }
      const currentData = prodSnap.data() as Product;
      const baseDelta =
        mode === 'restock'
          ? convertToBase(Math.abs(quantityInput), conversionFactor)
          : convertToBase(quantityInput, conversionFactor);

      const nextStock = roundQty(currentData.stockBase + baseDelta);
      if (nextStock < 0) {
        throw new Error('Stok akhir tidak boleh kurang dari 0.');
      }

      tx.update(productRef, {
        stockBase: nextStock,
        updatedBy: staff.uid,
        updatedAt: serverTimestamp(),
      });

      tx.set(logRef, {
        storeId: STORE_ID,
        productId: product.id,
        productName: currentData.name.slice(0, MAX_LEN.PRODUCT_NAME),
        type: mode,
        unitLabel: unitLabel.slice(0, MAX_LEN.UNIT_LABEL),
        quantityInput: roundQty(quantityInput),
        baseDelta,
        stockAfterBase: nextStock,
        note: (note || (mode === 'restock' ? 'Penambahan stok' : 'Penyesuaian stok')).slice(0, MAX_LEN.NOTE),
        staffId: staff.uid,
        staffName: staff.displayName.slice(0, 100),
        deviceLabel: cleanDeviceLabel,
        createdAt: serverTimestamp(),
      });

      return nextStock;
    });
    return newStock;
  } catch (error) {
    if (error instanceof Error && (error.message.includes('tidak') || error.message.includes('Stok'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function processCheckout(params: {
  cart: CartItem[];
  discount: number;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  customerName: string;
  cashier: UserProfile;
  deviceLabel?: string;
}): Promise<{ transaction: Transaction; items: TransactionItem[] }> {
  const { cart, discount, amountPaid, paymentMethod, customerName, cashier, deviceLabel } = params;
  const cleanDeviceLabel = sanitizeDeviceLabel(deviceLabel ?? getStoredDeviceLabel());
  if (cart.length === 0) {
    throw new Error('Keranjang belanja masih kosong.');
  }

  const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const receiptNumber = generateReceiptNumber();
  const txRef = doc(db, 'transactions', txId);

  try {
    const result = await runTransaction(db, async (tx) => {
      // Group required base deductions per productId in case cart has 2 different units of the same product
      const productIds = Array.from(new Set(cart.map((c) => c.product.id)));
      const productSnaps = await Promise.all(
        productIds.map((pid) => tx.get(doc(db, 'products', pid)))
      );

      const liveProducts = new Map<string, Product>();
      for (let i = 0; i < productIds.length; i++) {
        const snap = productSnaps[i];
        if (!snap.exists()) {
          throw new Error('Salah satu barang di keranjang tidak lagi tersedia.');
        }
        liveProducts.set(productIds[i], {
          id: snap.id,
          ...(snap.data() as Omit<Product, 'id'>),
        });
      }

      const deductionMap = new Map<string, number>();
      let subtotal = 0;

      const builtItems: TransactionItem[] = cart.map((cartItem, idx) => {
        const baseNeeded = convertToBase(cartItem.quantity, cartItem.sellUnit.conversionFactor);
        const prevNeeded = deductionMap.get(cartItem.product.id) ?? 0;
        deductionMap.set(cartItem.product.id, roundQty(prevNeeded + baseNeeded));

        const lineTotal = Math.round(cartItem.quantity * cartItem.sellUnit.price);
        subtotal += lineTotal;

        return {
          id: `item_${idx + 1}`,
          storeId: STORE_ID,
          txId,
          cashierId: cashier.uid,
          productId: cartItem.product.id,
          productName: cartItem.product.name.slice(0, MAX_LEN.PRODUCT_NAME),
          unitLabel: cartItem.sellUnit.label.slice(0, MAX_LEN.UNIT_LABEL),
          unitType: cartItem.sellUnit.unitType,
          baseUnit: cartItem.product.baseUnit,
          conversionFactor: cartItem.sellUnit.conversionFactor,
          quantity: roundQty(cartItem.quantity),
          baseQuantityDeducted: baseNeeded,
          unitPrice: Math.round(cartItem.sellUnit.price),
          lineTotal,
        };
      });

      // Validate stock sufficiency
      for (const [pid, neededBase] of deductionMap.entries()) {
        const prod = liveProducts.get(pid)!;
        if (prod.stockBase + 0.0001 < neededBase) {
          throw new Error(
            `Stok ${prod.name} tidak mencukupi (tersisa ${prod.stockBase} ${prod.baseUnit}, butuh ${neededBase} ${prod.baseUnit}).`
          );
        }
      }

      const safeDiscount = Math.max(0, Math.min(subtotal, Math.round(discount)));
      const totalAmount = Math.max(0, subtotal - safeDiscount);
      const safeAmountPaid = paymentMethod === 'Tunai' ? Math.round(amountPaid) : totalAmount;

      if (safeAmountPaid < totalAmount) {
        throw new Error('Nominal pembayaran kurang dari total belanja.');
      }

      const changeAmount = Math.max(0, safeAmountPaid - totalAmount);
      const cleanCustomer = (customerName.trim() || 'Umum').slice(0, MAX_LEN.CUSTOMER_NAME);

      // Update product stocks
      for (const [pid, neededBase] of deductionMap.entries()) {
        const prod = liveProducts.get(pid)!;
        const nextStock = Math.max(0, roundQty(prod.stockBase - neededBase));
        tx.update(doc(db, 'products', pid), {
          stockBase: nextStock,
          updatedBy: cashier.uid,
          updatedAt: serverTimestamp(),
        });

        const logId = `log_${Date.now()}_${pid.slice(-4)}_${Math.random().toString(36).slice(2, 5)}`;
        tx.set(doc(db, 'stockLogs', logId), {
          storeId: STORE_ID,
          productId: pid,
          productName: prod.name.slice(0, MAX_LEN.PRODUCT_NAME),
          type: 'sale',
          unitLabel: prod.baseUnit,
          quantityInput: -neededBase,
          baseDelta: -neededBase,
          stockAfterBase: nextStock,
          note: `Penjualan ${receiptNumber}`.slice(0, MAX_LEN.NOTE),
          staffId: cashier.uid,
          staffName: cashier.displayName.slice(0, 100),
          deviceLabel: cleanDeviceLabel,
          createdAt: serverTimestamp(),
        });
      }

      // Create transaction header
      const txPayload = {
        storeId: STORE_ID,
        receiptNumber,
        cashierId: cashier.uid,
        cashierName: cashier.displayName.slice(0, 100),
        customerName: cleanCustomer,
        paymentMethod,
        subtotal,
        discount: safeDiscount,
        totalAmount,
        amountPaid: safeAmountPaid,
        changeAmount,
        itemCount: builtItems.length,
        status: 'completed' as const,
        deviceLabel: cleanDeviceLabel,
        createdAt: serverTimestamp(),
      };
      tx.set(txRef, txPayload);

      // Create transaction line items subcollection
      for (const item of builtItems) {
        const { id: itemId, ...itemFields } = item;
        tx.set(doc(db, 'transactions', txId, 'items', itemId), itemFields);
      }

      const txResult: Transaction = {
        id: txId,
        storeId: STORE_ID,
        receiptNumber,
        cashierId: cashier.uid,
        cashierName: cashier.displayName,
        customerName: cleanCustomer,
        paymentMethod,
        subtotal,
        discount: safeDiscount,
        totalAmount,
        amountPaid: safeAmountPaid,
        changeAmount,
        itemCount: builtItems.length,
        status: 'completed',
        deviceLabel: cleanDeviceLabel,
      };

      return { transaction: txResult, items: builtItems };
    });

    return result;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Stok') ||
        error.message.includes('Nominal') ||
        error.message.includes('Salah satu') ||
        error.message.includes('Keranjang'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
  }
}

export async function fetchTransactionItems(
  txId: string,
  isOwnerOrAdmin = true
): Promise<TransactionItem[]> {
  const path = `transactions/${txId}/items`;
  try {
    const uid = auth.currentUser?.uid;
    const itemsCol = collection(db, 'transactions', txId, 'items');
    const q =
      !isOwnerOrAdmin && uid
        ? query(itemsCol, where('cashierId', '==', uid))
        : itemsCol;
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TransactionItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function voidTransaction(txId: string): Promise<void> {
  const path = `transactions/${txId}`;
  try {
    await updateDoc(doc(db, 'transactions', txId), {
      status: 'voided',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveStoreSettings(
  settings: Omit<StoreSettings, 'storeId' | 'updatedBy' | 'updatedAt'>,
  staff: UserProfile
): Promise<void> {
  const ref = doc(db, 'storeSettings', 'main');
  try {
    await setDoc(
      ref,
      {
        storeId: STORE_ID,
        storeName: settings.storeName.trim().slice(0, MAX_LEN.STORE_NAME) || 'Azka Shop',
        address: settings.address.trim().slice(0, MAX_LEN.ADDRESS),
        phone: settings.phone.trim().slice(0, MAX_LEN.PHONE),
        receiptFooter: settings.receiptFooter.trim().slice(0, MAX_LEN.FOOTER),
        updatedBy: staff.uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'storeSettings/main');
  }
}

export async function seedStarterProducts(staff: UserProfile): Promise<void> {
  const batch = writeBatch(db);
  try {
    STARTER_PRODUCTS.forEach((item, index) => {
      const id = `prod_seed_${index + 1}_${sanitizeId(item.sku, 'sku')}`;
      batch.set(doc(db, 'products', id), {
        storeId: STORE_ID,
        sku: item.sku,
        name: item.name,
        category: item.category,
        baseUnit: item.baseUnit,
        stockBase: item.stockBase,
        minStockBase: item.minStockBase,
        costPricePerBase: item.costPricePerBase,
        sellUnits: item.sellUnits,
        isActive: true,
        createdBy: staff.uid,
        updatedBy: staff.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}
