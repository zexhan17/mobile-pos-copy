import * as SQLite from 'expo-sqlite';
import { CREATE_TABLES_SQL, SEED_DATA_SQL } from './schema';

let db: SQLite.SQLiteDatabase | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
    if (db) return db;
    db = await SQLite.openDatabaseAsync('pos.db');
    await db.execAsync('PRAGMA journal_mode = WAL;');
    await db.execAsync('PRAGMA foreign_keys = ON;');
    await db.execAsync(CREATE_TABLES_SQL);
    await db.execAsync(SEED_DATA_SQL);
    return db;
}

// Generic query helpers
export async function query<T = Record<string, unknown>>(
    sql: string,
    params: (string | number | null)[] = []
): Promise<T[]> {
    const database = await getDatabase();
    return database.getAllAsync<T>(sql, params);
}

export async function queryFirst<T = Record<string, unknown>>(
    sql: string,
    params: (string | number | null)[] = []
): Promise<T | null> {
    const database = await getDatabase();
    return database.getFirstAsync<T>(sql, params);
}

export async function execute(
    sql: string,
    params: (string | number | null)[] = []
): Promise<SQLite.SQLiteRunResult> {
    const database = await getDatabase();
    return database.runAsync(sql, params);
}

export async function executeMany(statements: string[]): Promise<void> {
    const database = await getDatabase();
    for (const sql of statements) {
        await database.execAsync(sql);
    }
}
