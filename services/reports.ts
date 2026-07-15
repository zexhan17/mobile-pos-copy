import { query } from '@/db/database';

export interface SalesReportRow {
    period: string;
    total_sales: number;
    total_profit: number;
    sale_count: number;
}

export async function getDailySalesReport(days = 30): Promise<SalesReportRow[]> {
    return query<SalesReportRow>(
        `SELECT date(s.created_at) as period,
            COALESCE(SUM(s.grand_total), 0) as total_sales,
            COALESCE(SUM(si.quantity * (si.unit_price - p.purchase_price) - si.discount_amount), 0) as total_profit,
            COUNT(DISTINCT s.id) as sale_count
     FROM sales s
     LEFT JOIN sale_items si ON si.sale_id = s.id
     LEFT JOIN products p ON p.id = si.product_id
     WHERE s.status = 'completed' AND s.created_at >= date('now', '-' || ? || ' days')
     GROUP BY date(s.created_at)
     ORDER BY period DESC`,
        [days]
    );
}

export async function getMonthlySalesReport(months = 12): Promise<SalesReportRow[]> {
    return query<SalesReportRow>(
        `SELECT strftime('%Y-%m', s.created_at) as period,
            COALESCE(SUM(s.grand_total), 0) as total_sales,
            COALESCE(SUM(si.quantity * (si.unit_price - p.purchase_price) - si.discount_amount), 0) as total_profit,
            COUNT(DISTINCT s.id) as sale_count
     FROM sales s
     LEFT JOIN sale_items si ON si.sale_id = s.id
     LEFT JOIN products p ON p.id = si.product_id
     WHERE s.status = 'completed' AND s.created_at >= date('now', '-' || ? || ' months')
     GROUP BY strftime('%Y-%m', s.created_at)
     ORDER BY period DESC`,
        [months]
    );
}

export async function getSalesByProduct(): Promise<{ product_name: string; total_quantity: number; total_revenue: number }[]> {
    return query(
        `SELECT si.product_name, COALESCE(SUM(si.quantity), 0) as total_quantity, COALESCE(SUM(si.total), 0) as total_revenue
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     WHERE s.status = 'completed'
     GROUP BY si.product_id
     ORDER BY total_revenue DESC`
    );
}

export async function getSalesByCategory(): Promise<{ category_name: string; total_revenue: number }[]> {
    return query(
        `SELECT COALESCE(c.name, 'Uncategorized') as category_name, COALESCE(SUM(si.total), 0) as total_revenue
     FROM sale_items si
     JOIN sales s ON s.id = si.sale_id
     JOIN products p ON p.id = si.product_id
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE s.status = 'completed'
     GROUP BY p.category_id
     ORDER BY total_revenue DESC`
    );
}

export async function getSalesByPaymentMethod(): Promise<{ payment_method: string; total: number; count: number }[]> {
    return query(
        `SELECT payment_method, COALESCE(SUM(grand_total), 0) as total, COUNT(*) as count
     FROM sales
     WHERE status = 'completed'
     GROUP BY payment_method
     ORDER BY total DESC`
    );
}
