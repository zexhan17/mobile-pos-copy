import { execute, query, queryFirst } from '@/db/database';
import type { Category, Product } from '@/types';
import * as Crypto from 'expo-crypto';

// ============ Categories ============

export async function getAllCategories(): Promise<Category[]> {
    return query<Category>('SELECT * FROM categories ORDER BY name');
}

export async function createCategory(name: string): Promise<string> {
    const id = Crypto.randomUUID();
    await execute('INSERT INTO categories (id, name) VALUES (?, ?)', [id, name]);
    return id;
}

export async function deleteCategory(id: string): Promise<void> {
    await execute('DELETE FROM categories WHERE id = ?', [id]);
}

// ============ Products ============

export async function getAllProducts(activeOnly = true): Promise<Product[]> {
    const where = activeOnly ? 'WHERE p.is_active = 1' : '';
    return query<Product>(`SELECT p.* FROM products p ${where} ORDER BY p.name`);
}

export async function getProductById(id: string): Promise<Product | null> {
    return queryFirst<Product>('SELECT * FROM products WHERE id = ?', [id]);
}

export async function getProductByBarcode(barcode: string): Promise<Product | null> {
    return queryFirst<Product>(
        'SELECT * FROM products WHERE barcode = ? AND is_active = 1',
        [barcode]
    );
}

export async function searchProducts(term: string): Promise<Product[]> {
    const like = `%${term}%`;
    return query<Product>(
        'SELECT * FROM products WHERE is_active = 1 AND (name LIKE ? OR sku LIKE ? OR barcode LIKE ?) ORDER BY name',
        [like, like, like]
    );
}

export async function getProductsByCategory(categoryId: string): Promise<Product[]> {
    return query<Product>(
        'SELECT * FROM products WHERE category_id = ? AND is_active = 1 ORDER BY name',
        [categoryId]
    );
}

export async function getLowStockProducts(): Promise<Product[]> {
    return query<Product>(
        'SELECT * FROM products WHERE is_active = 1 AND quantity_in_stock <= min_stock_level ORDER BY quantity_in_stock ASC'
    );
}

export async function getOutOfStockProducts(): Promise<Product[]> {
    return query<Product>(
        'SELECT * FROM products WHERE is_active = 1 AND quantity_in_stock <= 0 ORDER BY name'
    );
}

export async function createProduct(data: Omit<Product, 'id' | 'created_at' | 'updated_at' | 'is_active'>): Promise<string> {
    const id = Crypto.randomUUID();
    await execute(
        `INSERT INTO products (id, name, sku, barcode, category_id, purchase_price, selling_price, quantity_in_stock, min_stock_level, tax_percent, unit_type, image_uri)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            id, data.name, data.sku ?? null, data.barcode ?? null, data.category_id ?? null,
            data.purchase_price, data.selling_price, data.quantity_in_stock,
            data.min_stock_level, data.tax_percent, data.unit_type, data.image_uri ?? null,
        ]
    );
    return id;
}

export async function updateProduct(id: string, data: Partial<Omit<Product, 'id' | 'created_at' | 'updated_at'>>): Promise<void> {
    const sets: string[] = [];
    const params: (string | number | null)[] = [];

    const fields: (keyof typeof data)[] = [
        'name', 'sku', 'barcode', 'category_id', 'purchase_price',
        'selling_price', 'quantity_in_stock', 'min_stock_level',
        'tax_percent', 'unit_type', 'image_uri', 'is_active',
    ];

    for (const field of fields) {
        if (data[field] !== undefined) {
            sets.push(`${field} = ?`);
            params.push(data[field] as string | number | null);
        }
    }

    if (sets.length === 0) return;
    sets.push("updated_at = datetime('now')");
    params.push(id);
    await execute(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`, params);
}

export async function deleteProduct(id: string): Promise<void> {
    await execute("UPDATE products SET is_active = 0, updated_at = datetime('now') WHERE id = ?", [id]);
}

export async function updateProductStock(id: string, quantityChange: number): Promise<void> {
    await execute(
        "UPDATE products SET quantity_in_stock = quantity_in_stock + ?, updated_at = datetime('now') WHERE id = ?",
        [quantityChange, id]
    );
}

/**
 * Directly adjust stock by a signed delta (+received / -damaged).
 * Clamps to 0 (stock can't go negative).
 */
export async function adjustStock(
    productId: string,
    delta: number,
): Promise<void> {
    await execute(
        `UPDATE products
         SET quantity_in_stock = MAX(0, quantity_in_stock + ?),
             updated_at = datetime('now')
         WHERE id = ?`,
        [delta, productId]
    );
}
