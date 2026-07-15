import { execute, query, queryFirst } from '@/db/database';
import type { User } from '@/types';
import * as Crypto from 'expo-crypto';

export async function authenticateUser(pin: string): Promise<User | null> {
    return queryFirst<User>(
        'SELECT * FROM users WHERE pin = ? AND is_active = 1',
        [pin]
    );
}

export async function getAllUsers(): Promise<User[]> {
    return query<User>('SELECT * FROM users WHERE is_active = 1 ORDER BY name');
}

export async function createUser(name: string, pin: string, role: 'owner' | 'cashier'): Promise<string> {
    const id = Crypto.randomUUID();
    await execute(
        'INSERT INTO users (id, name, pin, role) VALUES (?, ?, ?, ?)',
        [id, name, pin, role]
    );
    return id;
}

export async function updateUser(id: string, data: Partial<Pick<User, 'name' | 'pin' | 'role'>>): Promise<void> {
    const sets: string[] = [];
    const params: (string | number | null)[] = [];
    if (data.name !== undefined) { sets.push('name = ?'); params.push(data.name); }
    if (data.pin !== undefined) { sets.push('pin = ?'); params.push(data.pin); }
    if (data.role !== undefined) { sets.push('role = ?'); params.push(data.role); }
    sets.push("updated_at = datetime('now')");
    params.push(id);
    await execute(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, params);
}

export async function deactivateUser(id: string): Promise<void> {
    await execute("UPDATE users SET is_active = 0, updated_at = datetime('now') WHERE id = ?", [id]);
}

export async function getUserById(id: string): Promise<User | null> {
    return queryFirst<User>('SELECT * FROM users WHERE id = ? AND is_active = 1', [id]);
}
