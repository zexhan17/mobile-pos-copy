import { execute, query, queryFirst } from '@/db/database';
import type { DiscountConfig, TaxConfig } from '@/types';
import * as Crypto from 'expo-crypto';

// ===================== Tax Configs =====================

export async function getAllTaxConfigs(): Promise<TaxConfig[]> {
    return query<TaxConfig>('SELECT * FROM tax_configs WHERE is_active = 1 ORDER BY name');
}

export async function createTaxConfig(name: string, percent: number, isDefault = false): Promise<TaxConfig> {
    const id = Crypto.randomUUID();
    await execute(
        'INSERT INTO tax_configs (id, name, percent, is_active, is_default) VALUES (?, ?, ?, 1, ?)',
        [id, name, percent, isDefault ? 1 : 0]
    );
    return (await queryFirst<TaxConfig>('SELECT * FROM tax_configs WHERE id = ?', [id]))!;
}

export async function updateTaxConfig(id: string, data: Partial<Pick<TaxConfig, 'name' | 'percent' | 'is_default'>>): Promise<void> {
    const sets: string[] = [];
    const params: (string | number | null)[] = [];
    if (data.name !== undefined) { sets.push('name = ?'); params.push(data.name); }
    if (data.percent !== undefined) { sets.push('percent = ?'); params.push(data.percent); }
    if (data.is_default !== undefined) { sets.push('is_default = ?'); params.push(data.is_default); }
    if (sets.length === 0) return;
    params.push(id);
    await execute(`UPDATE tax_configs SET ${sets.join(', ')} WHERE id = ?`, params);
}

export async function deleteTaxConfig(id: string): Promise<void> {
    await execute('UPDATE tax_configs SET is_active = 0 WHERE id = ?', [id]);
}

export async function getDefaultTaxConfigs(): Promise<TaxConfig[]> {
    return query<TaxConfig>('SELECT * FROM tax_configs WHERE is_active = 1 AND is_default = 1 ORDER BY name');
}

// ===================== Discount Configs =====================

export async function getAllDiscountConfigs(): Promise<DiscountConfig[]> {
    return query<DiscountConfig>('SELECT * FROM discount_configs WHERE is_active = 1 ORDER BY name');
}

export async function createDiscountConfig(name: string, type: 'percent' | 'fixed', value: number): Promise<DiscountConfig> {
    const id = Crypto.randomUUID();
    await execute(
        'INSERT INTO discount_configs (id, name, type, value, is_active) VALUES (?, ?, ?, ?, 1)',
        [id, name, type, value]
    );
    return (await queryFirst<DiscountConfig>('SELECT * FROM discount_configs WHERE id = ?', [id]))!;
}

export async function updateDiscountConfig(id: string, data: Partial<Pick<DiscountConfig, 'name' | 'type' | 'value'>>): Promise<void> {
    const sets: string[] = [];
    const params: (string | number | null)[] = [];
    if (data.name !== undefined) { sets.push('name = ?'); params.push(data.name); }
    if (data.type !== undefined) { sets.push('type = ?'); params.push(data.type); }
    if (data.value !== undefined) { sets.push('value = ?'); params.push(data.value); }
    if (sets.length === 0) return;
    params.push(id);
    await execute(`UPDATE discount_configs SET ${sets.join(', ')} WHERE id = ?`, params);
}

export async function deleteDiscountConfig(id: string): Promise<void> {
    await execute('UPDATE discount_configs SET is_active = 0 WHERE id = ?', [id]);
}
