import { execute, queryFirst } from '@/db/database';

export async function getSetting(key: string): Promise<string | null> {
    const result = await queryFirst<{ value: string }>(
        'SELECT value FROM settings WHERE key = ?',
        [key]
    );
    return result?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
    await execute(
        `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
        [key, value]
    );
}

export async function getSettings(): Promise<Record<string, string>> {
    const { query } = await import('@/db/database');
    const rows = await query<{ key: string; value: string }>('SELECT key, value FROM settings');
    const result: Record<string, string> = {};
    for (const row of rows) {
        result[row.key] = row.value;
    }
    return result;
}
