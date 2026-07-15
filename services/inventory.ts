import { query, queryFirst } from '@/db/database';
import type { StockMovement } from '@/types';

export async function getStockMovements(productId?: string): Promise<StockMovement[]> {
    if (productId) {
        return query<StockMovement>(
            'SELECT * FROM stock_movements WHERE product_id = ? ORDER BY created_at DESC',
            [productId]
        );
    }
    return query<StockMovement>('SELECT * FROM stock_movements ORDER BY created_at DESC LIMIT 100');
}

export async function getStockValue(): Promise<number> {
    const result = await queryFirst<{ total: number }>(
        'SELECT COALESCE(SUM(quantity_in_stock * purchase_price), 0) as total FROM products WHERE is_active = 1'
    );
    return result?.total ?? 0;
}

export async function getFastMovingItems(limit = 10): Promise<{ product_name: string; total_sold: number }[]> {
    return query<{ product_name: string; total_sold: number }>(
        `SELECT product_name, COALESCE(SUM(quantity), 0) as total_sold
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     WHERE s.status = 'completed' AND s.created_at >= date('now', '-30 days')
     GROUP BY product_id
     ORDER BY total_sold DESC
     LIMIT ?`,
        [limit]
    );
}

export async function getSlowMovingItems(limit = 10): Promise<{ product_name: string; total_sold: number }[]> {
    return query<{ product_name: string; total_sold: number }>(
        `SELECT product_name, COALESCE(SUM(quantity), 0) as total_sold
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     WHERE s.status = 'completed' AND s.created_at >= date('now', '-30 days')
     GROUP BY product_id
     ORDER BY total_sold ASC
     LIMIT ?`,
        [limit]
    );
}

export async function getCashInHand(): Promise<number> {
    const result = await queryFirst<{ balance_after: number }>(
        'SELECT balance_after FROM cash_book ORDER BY created_at DESC LIMIT 1'
    );
    return result?.balance_after ?? 0;
}
