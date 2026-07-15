import { execute, query, queryFirst } from '@/db/database';
import type { CartItem, Customer, HeldOrder, OrderDiscount, OrderTax } from '@/types';
import * as Crypto from 'expo-crypto';

export async function holdOrder(params: {
    label: string | null;
    customer: Customer | null;
    items: CartItem[];
    orderTaxes: OrderTax[];
    orderDiscounts: OrderDiscount[];
    subtotal: number;
    grandTotal: number;
    userId: string;
}): Promise<string> {
    const id = Crypto.randomUUID();
    await execute(
        `INSERT INTO held_orders (id, label, customer_id, customer_name, items_json, taxes_json, discounts_json, subtotal, grand_total, user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            id,
            params.label,
            params.customer?.id ?? null,
            params.customer?.name ?? null,
            JSON.stringify(params.items),
            JSON.stringify(params.orderTaxes),
            JSON.stringify(params.orderDiscounts),
            params.subtotal,
            params.grandTotal,
            params.userId,
        ]
    );
    return id;
}

export async function getHeldOrders(userId: string): Promise<HeldOrder[]> {
    return query<HeldOrder>(
        'SELECT * FROM held_orders WHERE user_id = ? ORDER BY created_at DESC',
        [userId]
    );
}

export async function deleteHeldOrder(id: string): Promise<void> {
    await execute('DELETE FROM held_orders WHERE id = ?', [id]);
}

export async function getHeldOrderById(id: string): Promise<HeldOrder | null> {
    return queryFirst<HeldOrder>('SELECT * FROM held_orders WHERE id = ?', [id]);
}
