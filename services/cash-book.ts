import { execute, query, queryFirst } from '@/db/database';
import type { CashBookEntry } from '@/types';
import * as Crypto from 'expo-crypto';

export async function getCashBookEntries(limit = 50): Promise<CashBookEntry[]> {
    return query<CashBookEntry>(
        'SELECT * FROM cash_book ORDER BY created_at DESC LIMIT ?',
        [limit]
    );
}

export async function getCashInHand(): Promise<number> {
    const result = await queryFirst<{ balance: number }>(
        'SELECT balance_after as balance FROM cash_book ORDER BY created_at DESC LIMIT 1'
    );
    return result?.balance ?? 0;
}

export async function addManualCashEntry(params: {
    type: 'in' | 'out';
    amount: number;
    description: string;
    userId: string;
}): Promise<void> {
    const lastEntry = await queryFirst<{ balance_after: number }>(
        'SELECT balance_after FROM cash_book ORDER BY created_at DESC LIMIT 1'
    );
    const current = lastEntry?.balance_after ?? 0;
    const newBalance = params.type === 'in' ? current + params.amount : current - params.amount;
    await execute(
        `INSERT INTO cash_book (id, type, amount, balance_after, reference_type, description, user_id)
     VALUES (?, ?, ?, ?, 'adjustment', ?, ?)`,
        [Crypto.randomUUID(), params.type, params.amount, newBalance, params.description, params.userId]
    );
}

export async function getEodSummary(date?: string): Promise<{
    openingBalance: number;
    totalSalesIn: number;
    totalExpensesOut: number;
    totalPurchasesOut: number;
    totalPaymentsIn: number;
    totalAdjustmentsIn: number;
    totalAdjustmentsOut: number;
    closingBalance: number;
    entries: CashBookEntry[];
}> {
    const d = date ?? new Date().toISOString().slice(0, 10);
    const entries = await query<CashBookEntry>(
        "SELECT * FROM cash_book WHERE date(created_at) = ? ORDER BY created_at ASC",
        [d]
    );

    // Opening balance = balance_after of last entry before today
    const dayBefore = await queryFirst<{ balance_after: number }>(
        "SELECT balance_after FROM cash_book WHERE date(created_at) < ? ORDER BY created_at DESC LIMIT 1",
        [d]
    );
    const openingBalance = dayBefore?.balance_after ?? 0;

    let totalSalesIn = 0;
    let totalExpensesOut = 0;
    let totalPurchasesOut = 0;
    let totalPaymentsIn = 0;
    let totalAdjustmentsIn = 0;
    let totalAdjustmentsOut = 0;

    for (const e of entries) {
        if (e.reference_type === 'sale' && e.type === 'in') totalSalesIn += e.amount;
        else if (e.reference_type === 'expense') totalExpensesOut += e.amount;
        else if (e.reference_type === 'purchase') totalPurchasesOut += e.amount;
        else if (e.reference_type === 'payment' && e.type === 'in') totalPaymentsIn += e.amount;
        else if (e.reference_type === 'adjustment' && e.type === 'in') totalAdjustmentsIn += e.amount;
        else if (e.reference_type === 'adjustment' && e.type === 'out') totalAdjustmentsOut += e.amount;
    }

    const closingBalance = entries.length > 0
        ? (entries[entries.length - 1].balance_after)
        : openingBalance;

    return {
        openingBalance,
        totalSalesIn,
        totalExpensesOut,
        totalPurchasesOut,
        totalPaymentsIn,
        totalAdjustmentsIn,
        totalAdjustmentsOut,
        closingBalance,
        entries,
    };
}

export async function getTaxReport(period: 'today' | 'week' | 'month'): Promise<{
    name: string; percent: number; amount: number; count: number;
}[]> {
    let where = '';
    if (period === 'today') where = "AND date(s.created_at) = date('now')";
    else if (period === 'week') where = "AND s.created_at >= date('now', '-7 days')";
    else where = "AND s.created_at >= date('now', 'start of month')";

    return query<{ name: string; percent: number; amount: number; count: number }>(
        `SELECT st.name, st.percent, COALESCE(SUM(st.amount), 0) as amount, COUNT(*) as count
     FROM sale_taxes st
     JOIN sales s ON s.id = st.sale_id
     WHERE s.status = 'completed' ${where}
     GROUP BY st.name, st.percent
     ORDER BY amount DESC`
    );
}
