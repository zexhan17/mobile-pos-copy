import { execute, query, queryFirst } from '@/db/database';
import type { Customer, LedgerTransaction, Supplier } from '@/types';
import * as Crypto from 'expo-crypto';

// ============ Customers ============

export async function getAllCustomers(): Promise<Customer[]> {
    return query<Customer>('SELECT * FROM customers ORDER BY name');
}

export async function searchCustomers(term: string): Promise<Customer[]> {
    const like = `%${term}%`;
    return query<Customer>(
        'SELECT * FROM customers WHERE name LIKE ? OR phone LIKE ? ORDER BY name',
        [like, like]
    );
}

export async function getCustomerById(id: string): Promise<Customer | null> {
    return queryFirst<Customer>('SELECT * FROM customers WHERE id = ?', [id]);
}

export async function createCustomer(data: { name: string; phone?: string; address?: string; opening_balance?: number }): Promise<string> {
    const id = Crypto.randomUUID();
    const balance = data.opening_balance ?? 0;
    await execute(
        'INSERT INTO customers (id, name, phone, address, opening_balance, current_balance) VALUES (?, ?, ?, ?, ?, ?)',
        [id, data.name, data.phone ?? null, data.address ?? null, balance, balance]
    );
    return id;
}

export async function updateCustomer(id: string, data: Partial<Pick<Customer, 'name' | 'phone' | 'address'>>): Promise<void> {
    const sets: string[] = [];
    const params: (string | number | null)[] = [];
    if (data.name !== undefined) { sets.push('name = ?'); params.push(data.name); }
    if (data.phone !== undefined) { sets.push('phone = ?'); params.push(data.phone); }
    if (data.address !== undefined) { sets.push('address = ?'); params.push(data.address); }
    if (sets.length === 0) return;
    sets.push("updated_at = datetime('now')");
    params.push(id);
    await execute(`UPDATE customers SET ${sets.join(', ')} WHERE id = ?`, params);
}

export async function recordCustomerPayment(customerId: string, amount: number, userId: string): Promise<void> {
    const customer = await getCustomerById(customerId);
    if (!customer) return;
    const newBalance = customer.current_balance - amount;
    await execute('UPDATE customers SET current_balance = ? WHERE id = ?', [newBalance, customerId]);
    await execute(
        `INSERT INTO ledger_transactions (id, entity_type, entity_id, type, amount, balance_after, reference_type, description)
     VALUES (?, 'customer', ?, 'payment', ?, ?, 'payment', ?)`,
        [Crypto.randomUUID(), customerId, amount, newBalance, `Payment received`]
    );
    // Add to cash book
    const lastEntry = await queryFirst<{ balance_after: number }>(
        'SELECT balance_after FROM cash_book ORDER BY created_at DESC LIMIT 1'
    );
    const cashBalance = (lastEntry?.balance_after ?? 0) + amount;
    await execute(
        `INSERT INTO cash_book (id, type, amount, balance_after, reference_type, description, user_id)
     VALUES (?, 'in', ?, ?, 'payment', ?, ?)`,
        [Crypto.randomUUID(), amount, cashBalance, `Payment from ${customer.name}`, userId]
    );
}

export async function getCustomerLedger(customerId: string, startDate?: string, endDate?: string): Promise<LedgerTransaction[]> {
    let sql = "SELECT * FROM ledger_transactions WHERE entity_type = 'customer' AND entity_id = ?";
    const params: (string | number | null)[] = [customerId];
    if (startDate) { sql += ' AND created_at >= ?'; params.push(startDate); }
    if (endDate) { sql += ' AND created_at <= ?'; params.push(endDate); }
    sql += ' ORDER BY created_at DESC';
    return query<LedgerTransaction>(sql, params);
}

export async function getTotalReceivables(): Promise<number> {
    const result = await queryFirst<{ total: number }>(
        'SELECT COALESCE(SUM(current_balance), 0) as total FROM customers WHERE current_balance > 0'
    );
    return result?.total ?? 0;
}

// ============ Suppliers ============

export async function getAllSuppliers(): Promise<Supplier[]> {
    return query<Supplier>('SELECT * FROM suppliers ORDER BY name');
}

export async function getSupplierById(id: string): Promise<Supplier | null> {
    return queryFirst<Supplier>('SELECT * FROM suppliers WHERE id = ?', [id]);
}

export async function createSupplier(data: { name: string; phone?: string; address?: string; opening_balance?: number }): Promise<string> {
    const id = Crypto.randomUUID();
    const balance = data.opening_balance ?? 0;
    await execute(
        'INSERT INTO suppliers (id, name, phone, address, opening_balance, current_balance) VALUES (?, ?, ?, ?, ?, ?)',
        [id, data.name, data.phone ?? null, data.address ?? null, balance, balance]
    );
    return id;
}

export async function updateSupplier(id: string, data: Partial<Pick<Supplier, 'name' | 'phone' | 'address'>>): Promise<void> {
    const sets: string[] = [];
    const params: (string | number | null)[] = [];
    if (data.name !== undefined) { sets.push('name = ?'); params.push(data.name); }
    if (data.phone !== undefined) { sets.push('phone = ?'); params.push(data.phone); }
    if (data.address !== undefined) { sets.push('address = ?'); params.push(data.address); }
    if (sets.length === 0) return;
    sets.push("updated_at = datetime('now')");
    params.push(id);
    await execute(`UPDATE suppliers SET ${sets.join(', ')} WHERE id = ?`, params);
}

export async function recordSupplierPayment(supplierId: string, amount: number, userId: string): Promise<void> {
    const supplier = await getSupplierById(supplierId);
    if (!supplier) return;
    const newBalance = supplier.current_balance - amount;
    await execute('UPDATE suppliers SET current_balance = ? WHERE id = ?', [newBalance, supplierId]);
    await execute(
        `INSERT INTO ledger_transactions (id, entity_type, entity_id, type, amount, balance_after, reference_type, description)
     VALUES (?, 'supplier', ?, 'payment', ?, ?, 'payment', ?)`,
        [Crypto.randomUUID(), supplierId, amount, newBalance, `Payment made`]
    );
    // Add to cash book
    const lastEntry = await queryFirst<{ balance_after: number }>(
        'SELECT balance_after FROM cash_book ORDER BY created_at DESC LIMIT 1'
    );
    const cashBalance = (lastEntry?.balance_after ?? 0) - amount;
    await execute(
        `INSERT INTO cash_book (id, type, amount, balance_after, reference_type, description, user_id)
     VALUES (?, 'out', ?, ?, 'payment', ?, ?)`,
        [Crypto.randomUUID(), amount, cashBalance, `Payment to ${supplier.name}`, userId]
    );
}

export async function getSupplierLedger(supplierId: string): Promise<LedgerTransaction[]> {
    return query<LedgerTransaction>(
        "SELECT * FROM ledger_transactions WHERE entity_type = 'supplier' AND entity_id = ? ORDER BY created_at DESC",
        [supplierId]
    );
}

export async function getTotalPayables(): Promise<number> {
    const result = await queryFirst<{ total: number }>(
        'SELECT COALESCE(SUM(current_balance), 0) as total FROM suppliers WHERE current_balance > 0'
    );
    return result?.total ?? 0;
}
