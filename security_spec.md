# Security Specification — Azka Shop

## 1. Data Invariants
1. **Store Catalog Integrity**: Every product belongs to `storeId == "azka-shop"`, has bounded `sellUnits` (1 to 6 entries), non-negative `stockBase`, and immutable `createdBy`/`createdAt`.
2. **Identity & Privilege Separation**: Users may only create their own `/users/{uid}` document with `role == "staff"` (unless `request.auth.token.email == "firdauss34m4n@gmail.com"` with `email_verified == true`). Staff cannot self-promote to `"owner"` or alter `isActive`.
3. **Atomic Transaction Ledger**: A `/transactions/{txId}/items/{itemId}` line item cannot exist without an existing `/products/{productId}` and an atomic parent `/transactions/{txId}` (`existsAfter` / `getAfter` verified).
4. **Terminal State Locking**: Once a transaction reaches `status == "voided"`, no further updates are permitted. Only the verified store owner/admin may void a `"completed"` transaction.
5. **PII & Query Isolation**: User profiles (`/users/{uid}`) and transactions (`/transactions/{txId}`) cannot be listed blindly; `allow list` rules strictly filter on `resource.data` (`uid`, `cashierId`, `staffId`, or verified owner email) without `get()`/`exists()` calls.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.
7. **Active Staff Enforcement & Device Label Bound**: Staff with `isActive == false` in `/users/{uid}` are blocked from writing new transactions, transaction items, product updates, or stock logs. Optional `deviceLabel` strings on transactions and stock logs are bounded to `<= 40` characters.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Product Create**: Anonymous request writing to `/products/prod_1`.
2. **Unverified Email Admin Spoof**: Token with `email: "firdauss34m4n@gmail.com"` and `email_verified: false` attempting admin write.
3. **Self-Assigned Owner Role**: Staff user creating `/users/{uid}` with `role: "owner"`.
4. **Shadow Field Injection on Product**: Creating product with extra ghost field `isVerified: true`.
5. **Negative Stock Poisoning**: Updating `/products/prod_1` with `stockBase: -10`.
6. **1MB ID Poisoning**: Creating `/products/<200-char-invalid-id>` or `sku` exceeding `40` characters.
7. **Timestamp Forgery**: Creating a transaction with a backdated client timestamp instead of `request.time`.
8. **Cashier Identity Spoofing**: Cashier A creating `/transactions/tx_1` with `cashierId: "cashier_B"`.
9. **Orphaned Transaction Item**: Creating `/transactions/tx_missing/items/item_1` without creating parent `/transactions/tx_missing` in the same atomic batch.
10. **Non-Existent Product Reference in StockLog**: Creating `/stockLogs/log_1` referencing `productId: "nonexistent_prod"`.
11. **Voided Transaction Tampering**: Updating `/transactions/tx_voided` after `status` is already `"voided"`.
12. **PII Cross-User Read / Blanket List**: Staff A reading `/users/staff_B` or listing all `/transactions` without ownership.
