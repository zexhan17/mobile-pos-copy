import { execute, query, queryFirst } from '@/db/database';
import type { Purchase, PurchaseItem } from '@/types';
import * as Crypto from 'expo-crypto';
import { getProductById, updateProductStock } from './products';

export interface CreatePurchaseParams {
    supplierId: string | null;
    userId: string;
    items: { productId: string; productName: string; quantity: number; unitPrice: number; taxPercent: number }[];
    paidAmount: number;
    paymentStatus: 'paid' | 'unpaid' | 'partial';
    notes?: string;
}

export async function createPurchase(params: CreatePurchaseParams): Promise<Purchase> {
    const purchaseId = Crypto.randomUUID();
    const refNumber = `PO-${Date.now()}`;

    let subtotal = 0;
    let totalTax = 0;
    const purchaseItems: (PurchaseItem & { id: string })[] = [];

    for (const item of params.items) {
        const lineSubtotal = item.unitPrice * item.quantity;
        const lineTax = (item.taxPercent / 100) * lineSubtotal;
        const lineTotal = lineSubtotal + lineTax;
        subtotal += lineSubtotal;
        totalTax += lineTax;

        purchaseItems.push({
            id: Crypto.randomUUID(),
            purchase_id: purchaseId,
            product_id: item.productId,
            product_name: item.productName,
            quantity: item.quantity,
            unit_price: item.unitPrice,
            tax_percent: item.taxPercent,
            tax_amount: lineTax,
            total: lineTotal,
        });
    }

    const grandTotal = subtotal + totalTax;

    await execute(
        `INSERT INTO purchases (id, reference_number, supplier_id, user_id, subtotal, tax_amount, grand_total, paid_amount, status, payment_status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?)`,
        [purchaseId, refNumber, params.supplierId, params.userId, subtotal, totalTax, grandTotal, params.paidAmount, params.paymentStatus, params.notes ?? null]
    );

    for (const item of purchaseItems) {
        await execute(
            `INSERT INTO purchase_items (id, purchase_id, product_id, product_name, quantity, unit_price, tax_percent, tax_amount, total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [item.id, item.purchase_id, item.product_id, item.product_name, item.quantity, item.unit_price, item.tax_percent, item.tax_amount, item.total]
        );

        // Increase stock
        const product = await getProductById(item.product_id);
        if (product) {
            await execute(
                `INSERT INTO stock_movements (id, product_id, type, quantity, quantity_before, quantity_after, reference_id, reference_type, user_id)
         VALUES (?, ?, 'purchase', ?, ?, ?, ?, 'purchase', ?)`,
                [Crypto.randomUUID(), item.product_id, item.quantity, product.quantity_in_stock, product.quantity_in_stock + item.quantity, purchaseId, params.userId]
            );
            await updateProductStock(item.product_id, item.quantity);
        }
    }

    // Supplier ledger
    if (params.supplierId && params.paymentStatus !== 'paid') {
        const unpaid = grandTotal - params.paidAmount;
        if (unpaid > 0) {
            const supplier = await queryFirst<{ current_balance: number }>(
                'SELECT current_balance FROM suppliers WHERE id = ?',
                [params.supplierId]
            );
            const newBalance = (supplier?.current_balance ?? 0) + unpaid;
            await execute(
                `INSERT INTO ledger_transactions (id, entity_type, entity_id, type, amount, balance_after, reference_id, reference_type, description)
         VALUES (?, 'supplier', ?, 'debit', ?, ?, ?, 'purchase', ?)`,
                [Crypto.randomUUID(), params.supplierId, unpaid, newBalance, purchaseId, `Purchase ${refNumber}`]
            );
            await execute('UPDATE suppliers SET current_balance = ? WHERE id = ?', [newBalance, params.supplierId]);
        }
    }

    // Cash book if paid
    if (params.paidAmount > 0) {
        const lastEntry = await queryFirst<{ balance_after: number }>(
            'SELECT balance_after FROM cash_book ORDER BY created_at DESC LIMIT 1'
        );
        const cashBalance = (lastEntry?.balance_after ?? 0) - params.paidAmount;
        await execute(
            `INSERT INTO cash_book (id, type, amount, balance_after, reference_type, reference_id, description, user_id)
       VALUES (?, 'out', ?, ?, 'purchase', ?, ?, ?)`,
            [Crypto.randomUUID(), params.paidAmount, cashBalance, purchaseId, `Purchase ${refNumber}`, params.userId]
        );
    }

    return (await queryFirst<Purchase>('SELECT * FROM purchases WHERE id = ?', [purchaseId]))!;
}

export async function getAllPurchases(): Promise<Purchase[]> {
    return query<Purchase>('SELECT * FROM purchases ORDER BY created_at DESC');
}

export async function getPurchaseById(id: string): Promise<Purchase | null> {
    return queryFirst<Purchase>('SELECT * FROM purchases WHERE id = ?', [id]);
}

export async function getPurchaseByReference(ref: string): Promise<Purchase | null> {
    return queryFirst<Purchase>(
        'SELECT * FROM purchases WHERE reference_number = ? OR id = ? ORDER BY created_at DESC LIMIT 1',
        [ref, ref]
    );
}

export async function getPurchaseItems(purchaseId: string): Promise<PurchaseItem[]> {
    return query<PurchaseItem>('SELECT * FROM purchase_items WHERE purchase_id = ?', [purchaseId]);
}
