import { execute, query, queryFirst } from '@/db/database';
import type { CartItem, OrderDiscount, OrderTax, Sale, SaleDiscount, SaleItem, SalePaymentRecord, SaleTax } from '@/types';
import * as Crypto from 'expo-crypto';
import { getProductById, updateProductStock } from './products';
import { getSetting, setSetting } from './settings';

export async function generateInvoiceNumber(): Promise<string> {
    const counter = await getSetting('invoice_counter');
    const num = parseInt(counter || '1', 10);
    await setSetting('invoice_counter', String(num + 1));
    return `INV-${String(num).padStart(6, '0')}`;
}

export interface CreateSaleParams {
    customerId: string | null;
    userId: string;
    items: CartItem[];
    orderTaxes: OrderTax[];
    orderDiscounts: OrderDiscount[];
    /** First payment records (can be empty for full credit) */
    payments: Array<{ method: 'cash' | 'card' | 'bank_transfer'; amount: number; note?: string }>;
    notes?: string;
}

export async function createSale(params: CreateSaleParams): Promise<Sale> {
    const saleId = Crypto.randomUUID();
    const invoiceNumber = await generateInvoiceNumber();

    // === Calculate per-item totals ===
    let subtotal = 0;
    let totalItemTax = 0;
    let totalItemDiscount = 0;

    const saleItems: (Omit<SaleItem, 'id' | 'sale_id'> & { id: string; sale_id: string })[] = [];

    for (const item of params.items) {
        const lineSubtotal = item.product.selling_price * item.quantity;
        const lineDiscount = item.discount_amount || (item.discount_percent / 100) * lineSubtotal;
        const taxableAmount = lineSubtotal - lineDiscount;
        const lineTax = (item.product.tax_percent / 100) * taxableAmount;
        const lineTotal = taxableAmount + lineTax;

        subtotal += lineSubtotal;
        totalItemTax += lineTax;
        totalItemDiscount += lineDiscount;

        saleItems.push({
            id: Crypto.randomUUID(),
            sale_id: saleId,
            product_id: item.product.id,
            product_name: item.product.name,
            quantity: item.quantity,
            unit_price: item.product.selling_price,
            discount_amount: lineDiscount,
            tax_percent: item.product.tax_percent,
            tax_amount: lineTax,
            total: lineTotal,
        });
    }

    const afterItemAdjustments = subtotal - totalItemDiscount + totalItemTax;

    // === Order-level discounts ===
    let orderDiscountAmount = 0;
    const saleDiscounts: Array<{ id: string; discount_config_id: string | null; name: string; type: string; value: number; amount: number }> = [];
    for (const d of params.orderDiscounts) {
        const amount = d.type === 'percent' ? (d.value / 100) * afterItemAdjustments : d.value;
        orderDiscountAmount += amount;
        saleDiscounts.push({ id: Crypto.randomUUID(), discount_config_id: d.discount_config_id, name: d.name, type: d.type, value: d.value, amount });
    }

    const afterOrderDiscount = afterItemAdjustments - orderDiscountAmount;

    // === Order-level taxes ===
    let orderTaxAmount = 0;
    const saleTaxes: Array<{ id: string; tax_config_id: string | null; name: string; percent: number; amount: number }> = [];
    for (const t of params.orderTaxes) {
        const amount = (t.percent / 100) * afterOrderDiscount;
        orderTaxAmount += amount;
        saleTaxes.push({ id: Crypto.randomUUID(), tax_config_id: t.tax_config_id, name: t.name, percent: t.percent, amount });
    }

    const grandTotal = afterOrderDiscount + orderTaxAmount;
    const totalPaid = params.payments.reduce((s, p) => s + p.amount, 0);
    const changeAmount = Math.max(0, totalPaid - grandTotal);
    const remainingBalance = Math.max(0, grandTotal - totalPaid);

    // Determine primary payment method
    const primaryMethod = params.payments[0]?.method ?? 'cash';

    // Insert sale
    await execute(
        `INSERT INTO sales (id, invoice_number, customer_id, user_id, subtotal, discount_amount, discount_percent, tax_amount, grand_total, paid_amount, change_amount, payment_method, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?)`,
        [
            saleId, invoiceNumber, params.customerId, params.userId,
            subtotal,
            totalItemDiscount + orderDiscountAmount, 0,
            totalItemTax + orderTaxAmount,
            grandTotal, totalPaid, changeAmount,
            primaryMethod, params.notes ?? null,
        ]
    );

    // Insert sale items & update stock
    for (const item of saleItems) {
        await execute(
            `INSERT INTO sale_items (id, sale_id, product_id, product_name, quantity, unit_price, discount_amount, tax_percent, tax_amount, total)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [item.id, item.sale_id, item.product_id, item.product_name,
            item.quantity, item.unit_price, item.discount_amount,
            item.tax_percent, item.tax_amount, item.total]
        );

        const product = await getProductById(item.product_id);
        if (product) {
            await execute(
                `INSERT INTO stock_movements (id, product_id, type, quantity, quantity_before, quantity_after, reference_id, reference_type, user_id)
         VALUES (?, ?, 'sale', ?, ?, ?, ?, 'sale', ?)`,
                [Crypto.randomUUID(), item.product_id, -item.quantity,
                product.quantity_in_stock, product.quantity_in_stock - item.quantity, saleId, params.userId]
            );
            await updateProductStock(item.product_id, -item.quantity);
        }
    }

    // Insert sale taxes & discounts snapshots
    for (const tax of saleTaxes) {
        await execute(
            'INSERT INTO sale_taxes (id, sale_id, tax_config_id, name, percent, amount) VALUES (?, ?, ?, ?, ?, ?)',
            [tax.id, saleId, tax.tax_config_id, tax.name, tax.percent, tax.amount]
        );
    }
    for (const disc of saleDiscounts) {
        await execute(
            'INSERT INTO sale_discounts (id, sale_id, discount_config_id, name, type, value, amount) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [disc.id, saleId, disc.discount_config_id, disc.name, disc.type, disc.value, disc.amount]
        );
    }

    // Insert payment records & update cash book / ledger
    for (const payment of params.payments) {
        if (payment.amount <= 0) continue;
        await execute(
            'INSERT INTO sale_payment_records (id, sale_id, amount, method, note, user_id) VALUES (?, ?, ?, ?, ?, ?)',
            [Crypto.randomUUID(), saleId, payment.amount, payment.method, payment.note ?? null, params.userId]
        );
        // Cash book entry
        const lastEntry = await queryFirst<{ balance_after: number }>(
            'SELECT balance_after FROM cash_book ORDER BY created_at DESC LIMIT 1'
        );
        const cashBalance = (lastEntry?.balance_after ?? 0) + payment.amount;
        await execute(
            `INSERT INTO cash_book (id, type, amount, balance_after, reference_type, reference_id, description, user_id)
       VALUES (?, 'in', ?, ?, 'sale', ?, ?, ?)`,
            [Crypto.randomUUID(), payment.amount, cashBalance, saleId, `Sale ${invoiceNumber}`, params.userId]
        );
    }

    // If there's an outstanding balance and customer is set, record in ledger
    if (remainingBalance > 0 && params.customerId) {
        const customer = await queryFirst<{ current_balance: number; name: string }>(
            'SELECT current_balance, name FROM customers WHERE id = ?', [params.customerId]
        );
        if (customer) {
            const newBalance = customer.current_balance + remainingBalance;
            await execute(
                `INSERT INTO ledger_transactions (id, entity_type, entity_id, type, amount, balance_after, reference_id, reference_type, description)
         VALUES (?, 'customer', ?, 'credit', ?, ?, ?, 'sale', ?)`,
                [Crypto.randomUUID(), params.customerId, remainingBalance, newBalance, saleId, `Credit sale ${invoiceNumber}`]
            );
            await execute('UPDATE customers SET current_balance = ? WHERE id = ?', [newBalance, params.customerId]);
        }
    }

    return (await queryFirst<Sale>('SELECT * FROM sales WHERE id = ?', [saleId]))!;
}

/** Add a payment to an existing sale (partial payment collection) */
export async function recordSalePayment(
    saleId: string,
    amount: number,
    method: 'cash' | 'card' | 'bank_transfer',
    note: string | null,
    userId: string
): Promise<void> {
    const sale = await getSaleById(saleId);
    if (!sale) throw new Error('Sale not found');

    await execute(
        'INSERT INTO sale_payment_records (id, sale_id, amount, method, note, user_id) VALUES (?, ?, ?, ?, ?, ?)',
        [Crypto.randomUUID(), saleId, amount, method, note, userId]
    );

    // Update paid_amount on the sale
    await execute('UPDATE sales SET paid_amount = paid_amount + ? WHERE id = ?', [amount, saleId]);

    // Cash book
    const lastEntry = await queryFirst<{ balance_after: number }>(
        'SELECT balance_after FROM cash_book ORDER BY created_at DESC LIMIT 1'
    );
    const cashBalance = (lastEntry?.balance_after ?? 0) + amount;
    await execute(
        `INSERT INTO cash_book (id, type, amount, balance_after, reference_type, reference_id, description, user_id)
     VALUES (?, 'in', ?, ?, 'sale', ?, ?, ?)`,
        [Crypto.randomUUID(), amount, cashBalance, saleId, `Payment for ${sale.invoice_number}`, userId]
    );

    // If there's a customer, reduce their balance
    if (sale.customer_id) {
        const customer = await queryFirst<{ current_balance: number }>(
            'SELECT current_balance FROM customers WHERE id = ?', [sale.customer_id]
        );
        if (customer) {
            const newBalance = Math.max(0, customer.current_balance - amount);
            await execute('UPDATE customers SET current_balance = ? WHERE id = ?', [newBalance, sale.customer_id]);
            await execute(
                `INSERT INTO ledger_transactions (id, entity_type, entity_id, type, amount, balance_after, reference_id, reference_type, description)
         VALUES (?, 'customer', ?, 'payment', ?, ?, ?, 'payment', ?)`,
                [Crypto.randomUUID(), sale.customer_id, amount, newBalance, saleId, `Payment for ${sale.invoice_number}`]
            );
        }
    }
}

export async function getSaleById(id: string): Promise<Sale | null> {
    return queryFirst<Sale>('SELECT * FROM sales WHERE id = ?', [id]);
}

export async function getSaleItems(saleId: string): Promise<SaleItem[]> {
    return query<SaleItem>('SELECT * FROM sale_items WHERE sale_id = ?', [saleId]);
}

export async function getSaleTaxes(saleId: string): Promise<SaleTax[]> {
    return query<SaleTax>('SELECT * FROM sale_taxes WHERE sale_id = ?', [saleId]);
}

export async function getSaleDiscounts(saleId: string): Promise<SaleDiscount[]> {
    return query<SaleDiscount>('SELECT * FROM sale_discounts WHERE sale_id = ?', [saleId]);
}

export async function getSalePaymentRecords(saleId: string): Promise<SalePaymentRecord[]> {
    return query<SalePaymentRecord>('SELECT * FROM sale_payment_records WHERE sale_id = ? ORDER BY created_at', [saleId]);
}

export async function getSalesHistory(
    filters?: { startDate?: string; endDate?: string; customerId?: string; paymentMethod?: string; customerSearch?: string }
): Promise<(Sale & { customer_name: string | null })[]> {
    let sql = `SELECT s.*, c.name AS customer_name
               FROM sales s
               LEFT JOIN customers c ON s.customer_id = c.id
               WHERE 1=1`;
    const params: (string | number | null)[] = [];
    if (filters?.startDate) { sql += ' AND s.created_at >= ?'; params.push(filters.startDate); }
    if (filters?.endDate) { sql += ' AND s.created_at <= ?'; params.push(filters.endDate); }
    if (filters?.customerId) { sql += ' AND s.customer_id = ?'; params.push(filters.customerId); }
    if (filters?.paymentMethod) { sql += ' AND s.payment_method = ?'; params.push(filters.paymentMethod); }
    if (filters?.customerSearch) { sql += ' AND (c.name LIKE ? OR s.invoice_number LIKE ?)'; params.push(`%${filters.customerSearch}%`, `%${filters.customerSearch}%`); }
    sql += ' ORDER BY s.created_at DESC';
    return query<Sale & { customer_name: string | null }>(sql, params);
}

export async function getSaleByInvoice(invoiceNumber: string): Promise<Sale | null> {
    return queryFirst<Sale>('SELECT * FROM sales WHERE invoice_number = ?', [invoiceNumber]);
}

export async function cancelSale(saleId: string, userId: string): Promise<void> {
    const sale = await getSaleById(saleId);
    if (!sale || sale.status !== 'completed') return;

    const items = await getSaleItems(saleId);
    for (const item of items) {
        const product = await getProductById(item.product_id);
        if (product) {
            await execute(
                `INSERT INTO stock_movements (id, product_id, type, quantity, quantity_before, quantity_after, reference_id, reference_type, notes, user_id)
         VALUES (?, ?, 'return', ?, ?, ?, ?, 'sale', 'Sale cancelled', ?)`,
                [Crypto.randomUUID(), item.product_id, item.quantity,
                product.quantity_in_stock, product.quantity_in_stock + item.quantity, saleId, userId]
            );
            await updateProductStock(item.product_id, item.quantity);
        }
    }

    await execute("UPDATE sales SET status = 'cancelled' WHERE id = ?", [saleId]);
}

/** Partial return: restore stock for selected items, refund amount to cash book */
export async function returnSaleItems(
    saleId: string,
    returnItems: { saleItemId: string; quantity: number }[],
    refundAmount: number,
    userId: string
): Promise<void> {
    const sale = await getSaleById(saleId);
    if (!sale || sale.status !== 'completed') throw new Error('Sale not found or not completed');

    const allItems = await getSaleItems(saleId);

    for (const ret of returnItems) {
        const saleItem = allItems.find(i => i.id === ret.saleItemId);
        if (!saleItem || ret.quantity <= 0) continue;
        const qty = Math.min(ret.quantity, saleItem.quantity);

        const product = await getProductById(saleItem.product_id);
        if (product) {
            await execute(
                `INSERT INTO stock_movements (id, product_id, type, quantity, quantity_before, quantity_after, reference_id, reference_type, notes, user_id)
         VALUES (?, ?, 'return', ?, ?, ?, ?, 'sale', 'Partial return', ?)`,
                [Crypto.randomUUID(), saleItem.product_id, qty,
                product.quantity_in_stock, product.quantity_in_stock + qty, saleId, userId]
            );
            await updateProductStock(saleItem.product_id, qty);
        }
    }

    // Refund cash
    if (refundAmount > 0) {
        const lastEntry = await queryFirst<{ balance_after: number }>(
            'SELECT balance_after FROM cash_book ORDER BY created_at DESC LIMIT 1'
        );
        const newBalance = (lastEntry?.balance_after ?? 0) - refundAmount;
        await execute(
            `INSERT INTO cash_book (id, type, amount, balance_after, reference_type, reference_id, description, user_id)
       VALUES (?, 'out', ?, ?, 'sale', ?, ?, ?)`,
            [Crypto.randomUUID(), refundAmount, newBalance, saleId, `Refund for ${sale.invoice_number}`, userId]
        );
    }

    // Mark as refunded if all items returned, else keep completed
    const allReturned = returnItems.every(r => {
        const item = allItems.find(i => i.id === r.saleItemId);
        return item && r.quantity >= item.quantity;
    }) && returnItems.length === allItems.length;

    if (allReturned) {
        await execute("UPDATE sales SET status = 'refunded' WHERE id = ?", [saleId]);
    }
}

export async function getTodaySalesTotal(): Promise<number> {
    const result = await queryFirst<{ total: number }>(
        "SELECT COALESCE(SUM(grand_total), 0) as total FROM sales WHERE status = 'completed' AND date(created_at) = date('now')"
    );
    return result?.total ?? 0;
}

export async function getTodayProfit(): Promise<number> {
    const result = await queryFirst<{ profit: number }>(
        `SELECT COALESCE(SUM(si.quantity * (si.unit_price - p.purchase_price) - si.discount_amount), 0) as profit
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     JOIN products p ON p.id = si.product_id
     WHERE s.status = 'completed' AND date(s.created_at) = date('now')`
    );
    return result?.profit ?? 0;
}

