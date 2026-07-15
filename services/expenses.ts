import { execute, query, queryFirst } from '@/db/database';
import type { Expense, ExpenseCategory } from '@/types';
import * as Crypto from 'expo-crypto';

export async function getAllExpenses(filters?: {
    startDate?: string;
    endDate?: string;
    category?: ExpenseCategory;
}): Promise<Expense[]> {
    let sql = 'SELECT * FROM expenses WHERE 1=1';
    const params: (string | number | null)[] = [];

    if (filters?.startDate) { sql += ' AND created_at >= ?'; params.push(filters.startDate); }
    if (filters?.endDate) { sql += ' AND created_at <= ?'; params.push(filters.endDate); }
    if (filters?.category) { sql += ' AND category = ?'; params.push(filters.category); }

    sql += ' ORDER BY created_at DESC';
    return query<Expense>(sql, params);
}

export async function createExpense(data: {
    category: ExpenseCategory;
    amount: number;
    description?: string;
    receipt_image_uri?: string;
    userId: string;
}): Promise<string> {
    const id = Crypto.randomUUID();
    await execute(
        'INSERT INTO expenses (id, category, amount, description, receipt_image_uri, user_id) VALUES (?, ?, ?, ?, ?, ?)',
        [id, data.category, data.amount, data.description ?? null, data.receipt_image_uri ?? null, data.userId]
    );

    // Add to cash book
    const lastEntry = await queryFirst<{ balance_after: number }>(
        'SELECT balance_after FROM cash_book ORDER BY created_at DESC LIMIT 1'
    );
    const cashBalance = (lastEntry?.balance_after ?? 0) - data.amount;
    await execute(
        `INSERT INTO cash_book (id, type, amount, balance_after, reference_type, reference_id, description, user_id)
     VALUES (?, 'out', ?, ?, 'expense', ?, ?, ?)`,
        [Crypto.randomUUID(), data.amount, cashBalance, id, data.description ?? data.category, data.userId]
    );

    return id;
}

export async function getMonthlyExpenseSummary(): Promise<{ category: string; total: number }[]> {
    return query<{ category: string; total: number }>(
        `SELECT category, COALESCE(SUM(amount), 0) as total
     FROM expenses
     WHERE created_at >= date('now', 'start of month')
     GROUP BY category
     ORDER BY total DESC`
    );
}

export async function getTodayExpenses(): Promise<number> {
    const result = await queryFirst<{ total: number }>(
        "SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE date(created_at) = date('now')"
    );
    return result?.total ?? 0;
}

export async function recordOtherIncome(data: {
    amount: number;
    description?: string;
    userId: string;
}): Promise<void> {
    const lastEntry = await queryFirst<{ balance_after: number }>(
        'SELECT balance_after FROM cash_book ORDER BY created_at DESC LIMIT 1'
    );
    const cashBalance = (lastEntry?.balance_after ?? 0) + data.amount;
    await execute(
        `INSERT INTO cash_book (id, type, amount, balance_after, reference_type, description, user_id)
         VALUES (?, 'in', ?, ?, 'other_income', ?, ?)`,
        [Crypto.randomUUID(), data.amount, cashBalance, data.description ?? 'Other Income', data.userId]
    );
}

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
    { value: 'rent', label: 'Rent' },
    { value: 'electricity', label: 'Electricity' },
    { value: 'staff_salary', label: 'Staff Salary' },
    { value: 'transport', label: 'Transport' },
    { value: 'miscellaneous', label: 'Miscellaneous' },
];
