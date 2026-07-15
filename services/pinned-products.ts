import { execute, query } from '@/db/database';
import type { Product } from '@/types';
import * as Crypto from 'expo-crypto';

export async function getPinnedProducts(userId: string): Promise<Product[]> {
    return query<Product>(
        `SELECT p.* FROM products p
     INNER JOIN pinned_products pp ON pp.product_id = p.id
     WHERE pp.user_id = ? AND p.is_active = 1
     ORDER BY pp.sort_order ASC, pp.created_at ASC`,
        [userId]
    );
}

export async function pinProduct(productId: string, userId: string): Promise<void> {
    const maxOrder = await query<{ max_order: number }>(
        'SELECT COALESCE(MAX(sort_order), -1) as max_order FROM pinned_products WHERE user_id = ?',
        [userId]
    );
    const nextOrder = (maxOrder[0]?.max_order ?? -1) + 1;
    await execute(
        'INSERT OR IGNORE INTO pinned_products (id, product_id, user_id, sort_order) VALUES (?, ?, ?, ?)',
        [Crypto.randomUUID(), productId, userId, nextOrder]
    );
}

export async function unpinProduct(productId: string, userId: string): Promise<void> {
    await execute(
        'DELETE FROM pinned_products WHERE product_id = ? AND user_id = ?',
        [productId, userId]
    );
}

export async function isProductPinned(productId: string, userId: string): Promise<boolean> {
    const row = await query<{ cnt: number }>(
        'SELECT COUNT(*) as cnt FROM pinned_products WHERE product_id = ? AND user_id = ?',
        [productId, userId]
    );
    return (row[0]?.cnt ?? 0) > 0;
}
