import { AnimatedTabContent } from '@/components/ui/animated-tab-content';
import { Card } from '@/components/ui/card';
import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useSidebar } from '@/contexts/sidebar-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useCombinedSwipe } from '@/hooks/use-swipe-navigation';
import { getTaxReport } from '@/services/cash-book';
import { getMonthlyExpenseSummary } from '@/services/expenses';
import { getFastMovingItems, getStockValue } from '@/services/inventory';
import {
    getDailySalesReport,
    getMonthlySalesReport,
    getSalesByPaymentMethod,
    getSalesByProduct,
    type SalesReportRow,
} from '@/services/reports';
import { getSalesHistory } from '@/services/sales';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ReportTab = 'sales' | 'products' | 'expenses' | 'inventory' | 'invoices' | 'tax';

export default function ReportsScreen() {
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];
    const router = useRouter();

    const { toggle: toggleSidebar } = useSidebar();
    const [activeTab, setActiveTab] = useState<ReportTab>('sales');
    const swipeHandlers = useCombinedSwipe('/(tabs)/reports', ['sales', 'invoices', 'tax', 'products', 'expenses', 'inventory'] as const, activeTab, setActiveTab);
    const [refreshing, setRefreshing] = useState(false);

    // Data
    const [dailySales, setDailySales] = useState<SalesReportRow[]>([]);
    const [monthlySales, setMonthlySales] = useState<SalesReportRow[]>([]);
    const [salesByProduct, setSalesByProduct] = useState<{ product_name: string; total_quantity: number; total_revenue: number }[]>([]);
    const [salesByPayment, setSalesByPayment] = useState<{ payment_method: string; total: number; count: number }[]>([]);
    const [expenseSummary, setExpenseSummary] = useState<{ category: string; total: number }[]>([]);
    const [stockValue, setStockValue] = useState(0);
    const [fastMoving, setFastMoving] = useState<{ product_name: string; total_sold: number }[]>([]);
    const [salesPeriod, setSalesPeriod] = useState<'daily' | 'monthly'>('daily');

    // Tax report
    const [taxReport, setTaxReport] = useState<{ name: string; percent: number; amount: number; count: number }[]>([]);
    const [taxPeriod, setTaxPeriod] = useState<'today' | 'week' | 'month'>('month');

    // Invoices state and presets
    const [invoices, setInvoices] = useState<any[]>([]);
    const [invoiceSearch, setInvoiceSearch] = useState('');
    const todayIso = new Date().toISOString().slice(0, 10);
    const [invoicePreset, setInvoicePreset] = useState<'today' | '7' | '30' | 'all'>('today');
    const [invoiceStart, setInvoiceStart] = useState<string>(`${todayIso}T00:00:00`);
    const [invoiceEnd, setInvoiceEnd] = useState<string>(`${todayIso}T23:59:59`);

    async function loadInvoices(preset: typeof invoicePreset, start?: string, end?: string) {
        try {
            let filters: any = {};
            if (preset !== 'all') {
                if (start) filters.startDate = start;
                if (end) filters.endDate = end;
            }
            const data = await getSalesHistory(filters);
            setInvoices(data);
        } catch (e) {
            console.error('Failed to load invoices:', e);
        }
    }

    const loadData = useCallback(async () => {
        try {
            const [daily, monthly, byProduct, byPayment, expenses, stock, fast] = await Promise.all([
                getDailySalesReport(30),
                getMonthlySalesReport(12),
                getSalesByProduct(),
                getSalesByPaymentMethod(),
                getMonthlyExpenseSummary(),
                getStockValue(),
                getFastMovingItems(),
            ]);
            setDailySales(daily);
            setMonthlySales(monthly);
            setSalesByProduct(byProduct);
            setSalesByPayment(byPayment);
            setExpenseSummary(expenses);
            setStockValue(stock);
            setFastMoving(fast);
            await loadInvoices(invoicePreset, invoiceStart, invoiceEnd);
            const taxData = await getTaxReport(taxPeriod);
            setTaxReport(taxData);
        } catch (e) {
            console.error('Failed to load reports:', e);
        }
    }, [taxPeriod]);

    useEffect(() => { loadData(); }, [loadData]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await loadData();
        await loadInvoices(invoicePreset, invoiceStart, invoiceEnd);
        setRefreshing(false);
    }, [loadData]);

    const formatCurrency = (n: number) => `PKR ${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;

    const tabs: { key: ReportTab; label: string; icon: string }[] = [
        { key: 'sales', label: 'Sales', icon: 'trending-up' },
        { key: 'invoices', label: 'Invoices', icon: 'receipt' },
        { key: 'tax', label: 'Tax', icon: 'percent' },
        { key: 'products', label: 'Products', icon: 'category' },
        { key: 'expenses', label: 'Expenses', icon: 'receipt-long' },
        { key: 'inventory', label: 'Inventory', icon: 'inventory' },
    ];

    const salesData = salesPeriod === 'daily' ? dailySales : monthlySales;
    const totalSales = salesData.reduce((s, r) => s + r.total_sales, 0);
    const totalProfit = salesData.reduce((s, r) => s + r.total_profit, 0);

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} {...swipeHandlers}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={toggleSidebar} style={styles.menuBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <MaterialIcons name="menu" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Reports</Text>
                <View style={{ width: 36 }} />
            </View>

            {/* Tabs */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={[styles.tabsScroll, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}
                contentContainerStyle={styles.tabs}
            >
                {tabs.map(tab => (
                    <TouchableOpacity
                        key={tab.key}
                        style={[styles.tab, activeTab === tab.key && { borderBottomColor: colors.tint, borderBottomWidth: 2 }]}
                        onPress={() => setActiveTab(tab.key)}>
                        <MaterialIcons name={tab.icon as any} size={12} color={activeTab === tab.key ? colors.tint : colors.secondaryText} />
                        <Text style={[styles.tabText, { color: activeTab === tab.key ? colors.tint : colors.secondaryText }]}>
                            {tab.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>

            <AnimatedTabContent activeKey={activeTab}>
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>

                    {/* Sales Reports */}
                    {activeTab === 'sales' && (
                        <>
                            {/* Period Toggle */}
                            <View style={styles.periodToggle}>
                                {(['daily', 'monthly'] as const).map(period => (
                                    <TouchableOpacity
                                        key={period}
                                        style={[
                                            styles.periodBtn,
                                            { borderColor: salesPeriod === period ? colors.tint : colors.border },
                                            salesPeriod === period && { backgroundColor: colors.tint + '15' },
                                        ]}
                                        onPress={() => setSalesPeriod(period)}>
                                        <Text style={{
                                            color: salesPeriod === period ? colors.tint : colors.secondaryText,
                                            fontWeight: '600',
                                            textTransform: 'capitalize',
                                        }}>{period}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            {/* Summary cards */}
                            <View style={styles.summaryRow}>
                                <View style={[styles.summaryCard, { backgroundColor: colors.success + '10', borderColor: colors.success + '30' }]}>
                                    <Text style={[styles.summaryLabel, { color: colors.success }]}>Total Sales</Text>
                                    <Text style={[styles.summaryValue, { color: colors.success }]}>{formatCurrency(totalSales)}</Text>
                                </View>
                                <View style={[styles.summaryCard, { backgroundColor: colors.info + '10', borderColor: colors.info + '30' }]}>
                                    <Text style={[styles.summaryLabel, { color: colors.info }]}>Total Profit</Text>
                                    <Text style={[styles.summaryValue, { color: colors.info }]}>{formatCurrency(totalProfit)}</Text>
                                </View>
                            </View>

                            {/* Sales by period table */}
                            <Card title={salesPeriod === 'daily' ? 'Daily Sales (Last 30 days)' : 'Monthly Sales (Last 12 months)'}>
                                {salesData.length === 0 ? (
                                    <Text style={[styles.noData, { color: colors.secondaryText }]}>No sales data</Text>
                                ) : (
                                    salesData.map((row, idx) => (
                                        <View key={idx} style={[styles.reportRow, { borderBottomColor: colors.border }]}>
                                            <Text style={[styles.reportDate, { color: colors.text }]}>{row.period}</Text>
                                            <View style={{ alignItems: 'flex-end' }}>
                                                <Text style={[styles.reportSales, { color: colors.text }]}>{formatCurrency(row.total_sales)}</Text>
                                                <Text style={[styles.reportProfit, { color: colors.success }]}>Profit: {formatCurrency(row.total_profit)}</Text>
                                            </View>
                                        </View>
                                    ))
                                )}
                            </Card>

                            {/* Payment method breakdown */}
                            <Card title="By Payment Method">
                                {salesByPayment.map((row, idx) => (
                                    <View key={idx} style={[styles.reportRow, { borderBottomColor: colors.border }]}>
                                        <Text style={[styles.reportDate, { color: colors.text, textTransform: 'capitalize' }]}>{row.payment_method}</Text>
                                        <View style={{ alignItems: 'flex-end' }}>
                                            <Text style={[styles.reportSales, { color: colors.text }]}>{formatCurrency(row.total)}</Text>
                                            <Text style={[styles.reportProfit, { color: colors.secondaryText }]}>{row.count} sales</Text>
                                        </View>
                                    </View>
                                ))}
                            </Card>
                        </>
                    )}

                    {/* Invoices */}
                    {activeTab === 'invoices' && (
                        <>
                            <View style={styles.periodToggle}>
                                {([
                                    { key: 'today', label: 'Today' },
                                    { key: '7', label: '7 days' },
                                    { key: '30', label: '30 days' },
                                    { key: 'all', label: 'All' },
                                ] as const).map(p => (
                                    <TouchableOpacity
                                        key={p.key}
                                        style={[
                                            styles.periodBtn,
                                            { borderColor: invoicePreset === p.key ? colors.tint : colors.border },
                                            invoicePreset === p.key && { backgroundColor: colors.tint + '15' },
                                        ]}
                                        onPress={async () => {
                                            const today = new Date();
                                            let start: string | undefined;
                                            let end: string | undefined;
                                            if (p.key === 'today') {
                                                const d = today.toISOString().slice(0, 10);
                                                start = `${d}T00:00:00`;
                                                end = `${d}T23:59:59`;
                                            } else if (p.key === '7') {
                                                const endD = new Date(today);
                                                const startD = new Date(today);
                                                startD.setDate(startD.getDate() - 6);
                                                start = `${startD.toISOString().slice(0, 10)}T00:00:00`;
                                                end = `${endD.toISOString().slice(0, 10)}T23:59:59`;
                                            } else if (p.key === '30') {
                                                const endD = new Date(today);
                                                const startD = new Date(today);
                                                startD.setDate(startD.getDate() - 29);
                                                start = `${startD.toISOString().slice(0, 10)}T00:00:00`;
                                                end = `${endD.toISOString().slice(0, 10)}T23:59:59`;
                                            }
                                            setInvoicePreset(p.key as any);
                                            setInvoiceStart(start ?? '');
                                            setInvoiceEnd(end ?? '');
                                            await loadInvoices(p.key as any, start, end);
                                        }}>
                                        <Text style={{
                                            color: invoicePreset === p.key ? colors.tint : colors.secondaryText,
                                            fontWeight: '600',
                                            textTransform: 'capitalize',
                                        }}>{p.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            {/* Customer / Invoice search */}
                            <View style={[styles.invoiceSearchBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <MaterialIcons name="search" size={18} color={colors.secondaryText} />
                                <TextInput
                                    style={[styles.invoiceSearchInput, { color: colors.text }]}
                                    placeholder="Search by customer name or invoice #..."
                                    placeholderTextColor={colors.secondaryText}
                                    value={invoiceSearch}
                                    onChangeText={setInvoiceSearch}
                                />
                                {invoiceSearch.length > 0 && (
                                    <TouchableOpacity onPress={() => setInvoiceSearch('')}>
                                        <MaterialIcons name="close" size={16} color={colors.secondaryText} />
                                    </TouchableOpacity>
                                )}
                            </View>

                            <Card title={`Invoices (${invoices.filter(inv => !invoiceSearch || (inv.customer_name ?? '').toLowerCase().includes(invoiceSearch.toLowerCase()) || (inv.invoice_number ?? '').toLowerCase().includes(invoiceSearch.toLowerCase())).length})`}>
                                {invoices.length === 0 ? (
                                    <Text style={[styles.noData, { color: colors.secondaryText }]}>No invoices</Text>
                                ) : (
                                    invoices
                                        .filter(inv => !invoiceSearch ||
                                            (inv.customer_name ?? '').toLowerCase().includes(invoiceSearch.toLowerCase()) ||
                                            (inv.invoice_number ?? '').toLowerCase().includes(invoiceSearch.toLowerCase()))
                                        .map((inv, idx) => {
                                            const remaining = (inv.grand_total ?? 0) - (inv.paid_amount ?? 0);
                                            const invStatus = remaining <= 0 ? 'PAID' : inv.paid_amount > 0 ? 'PARTIAL' : 'UNPAID';
                                            const statusColor = invStatus === 'PAID' ? colors.success : invStatus === 'PARTIAL' ? colors.warning : colors.danger;
                                            return (
                                                <TouchableOpacity
                                                    key={inv.id ?? idx}
                                                    style={[styles.reportRow, { borderBottomColor: colors.border }]}
                                                    onPress={() => router.push({ pathname: '/bill/[id]', params: { id: inv.id } } as any)}
                                                    activeOpacity={0.7}>
                                                    <View style={{ flex: 1 }}>
                                                        <Text style={[styles.reportDate, { color: colors.text }]} numberOfLines={1}>{inv.invoice_number}</Text>
                                                        {inv.customer_name && (
                                                            <Text style={[styles.reportProfit, { color: colors.tint }]}>{inv.customer_name}</Text>
                                                        )}
                                                        <Text style={[styles.reportProfit, { color: colors.secondaryText }]}>{new Date(inv.created_at).toLocaleString()}</Text>
                                                    </View>
                                                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                                                        <Text style={[styles.reportSales, { color: colors.text }]}>{formatCurrency(inv.grand_total)}</Text>
                                                        <View style={[styles.statusBadge, { backgroundColor: statusColor + '20' }]}>
                                                            <Text style={[styles.statusBadgeText, { color: statusColor }]}>{invStatus}</Text>
                                                        </View>
                                                    </View>
                                                </TouchableOpacity>
                                            );
                                        })
                                )}
                            </Card>
                        </>
                    )}

                    {/* Tax Report */}
                    {activeTab === 'tax' && (
                        <>
                            <View style={styles.periodToggle}>
                                {(['today', 'week', 'month'] as const).map(p => (
                                    <TouchableOpacity
                                        key={p}
                                        style={[
                                            styles.periodBtn,
                                            { borderColor: taxPeriod === p ? colors.tint : colors.border },
                                            taxPeriod === p && { backgroundColor: colors.tint + '15' },
                                        ]}
                                        onPress={async () => {
                                            setTaxPeriod(p);
                                            const data = await getTaxReport(p);
                                            setTaxReport(data);
                                        }}>
                                        <Text style={{ color: taxPeriod === p ? colors.tint : colors.secondaryText, fontWeight: '600', textTransform: 'capitalize' }}>{p}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <Card title="Tax Collected">
                                {taxReport.length === 0 ? (
                                    <Text style={[styles.noData, { color: colors.secondaryText }]}>No tax data for this period</Text>
                                ) : (
                                    <>
                                        {taxReport.map((row, idx) => (
                                            <View key={idx} style={[styles.reportRow, { borderBottomColor: colors.border }]}>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={[styles.reportDate, { color: colors.text }]}>{row.name}</Text>
                                                    <Text style={[styles.reportProfit, { color: colors.secondaryText }]}>{row.percent}% · {row.count} invoices</Text>
                                                </View>
                                                <Text style={[styles.reportSales, { color: colors.text }]}>{formatCurrency(row.amount)}</Text>
                                            </View>
                                        ))}
                                        <View style={[styles.reportRow, { borderBottomWidth: 0 }]}>
                                            <Text style={[styles.reportDate, { color: colors.text, fontWeight: '700' }]}>Total</Text>
                                            <Text style={[styles.reportSales, { color: colors.tint, fontWeight: '700' }]}>
                                                {formatCurrency(taxReport.reduce((s, r) => s + r.amount, 0))}
                                            </Text>
                                        </View>
                                    </>
                                )}
                            </Card>
                        </>
                    )}

                    {/* Product Reports */}
                    {activeTab === 'products' && (
                        <>
                            <Card title="Sales by Product">
                                {salesByProduct.length === 0 ? (
                                    <Text style={[styles.noData, { color: colors.secondaryText }]}>No data</Text>
                                ) : (
                                    salesByProduct.map((row, idx) => (
                                        <View key={idx} style={[styles.reportRow, { borderBottomColor: colors.border }]}>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[styles.reportDate, { color: colors.text }]} numberOfLines={1}>{row.product_name}</Text>
                                                <Text style={[styles.reportProfit, { color: colors.secondaryText }]}>{row.total_quantity} sold</Text>
                                            </View>
                                            <Text style={[styles.reportSales, { color: colors.text }]}>{formatCurrency(row.total_revenue)}</Text>
                                        </View>
                                    ))
                                )}
                            </Card>
                            <Card title="Fast Moving Items (30 days)">
                                {fastMoving.length === 0 ? (
                                    <Text style={[styles.noData, { color: colors.secondaryText }]}>No data</Text>
                                ) : (
                                    fastMoving.map((row, idx) => (
                                        <View key={idx} style={[styles.reportRow, { borderBottomColor: colors.border }]}>
                                            <Text style={[styles.reportDate, { color: colors.text }]} numberOfLines={1}>{row.product_name}</Text>
                                            <Text style={[styles.reportSales, { color: colors.text }]}>{row.total_sold} units</Text>
                                        </View>
                                    ))
                                )}
                            </Card>
                        </>
                    )}

                    {/* Expense Reports */}
                    {activeTab === 'expenses' && (
                        <Card title="Monthly Expense Summary">
                            {expenseSummary.length === 0 ? (
                                <Text style={[styles.noData, { color: colors.secondaryText }]}>No expenses this month</Text>
                            ) : (
                                <>
                                    {expenseSummary.map((row, idx) => (
                                        <View key={idx} style={[styles.reportRow, { borderBottomColor: colors.border }]}>
                                            <Text style={[styles.reportDate, { color: colors.text, textTransform: 'capitalize' }]}>
                                                {row.category.replace('_', ' ')}
                                            </Text>
                                            <Text style={[styles.reportSales, { color: colors.danger }]}>{formatCurrency(row.total)}</Text>
                                        </View>
                                    ))}
                                    <View style={[styles.reportRow, { borderBottomWidth: 0 }]}>
                                        <Text style={[styles.reportDate, { color: colors.text, fontWeight: '700' }]}>Total</Text>
                                        <Text style={[styles.reportSales, { color: colors.danger, fontWeight: '700' }]}>
                                            {formatCurrency(expenseSummary.reduce((s, r) => s + r.total, 0))}
                                        </Text>
                                    </View>
                                </>
                            )}
                        </Card>
                    )}

                    {/* Inventory Reports */}
                    {activeTab === 'inventory' && (
                        <>
                            <View style={[styles.summaryRow, { marginBottom: Spacing.md }]}>
                                <View style={[styles.summaryCard, { backgroundColor: colors.tint + '10', borderColor: colors.tint + '30' }]}>
                                    <Text style={[styles.summaryLabel, { color: colors.tint }]}>Stock Value</Text>
                                    <Text style={[styles.summaryValue, { color: colors.tint }]}>{formatCurrency(stockValue)}</Text>
                                    <Text style={[styles.summarySubtext, { color: colors.secondaryText }]}>Based on purchase price</Text>
                                </View>
                            </View>
                            <Card title="Fast Moving Items (30 days)">
                                {fastMoving.length === 0 ? (
                                    <Text style={[styles.noData, { color: colors.secondaryText }]}>No data</Text>
                                ) : (
                                    fastMoving.map((row, idx) => (
                                        <View key={idx} style={[styles.reportRow, { borderBottomColor: colors.border }]}>
                                            <Text style={[styles.reportDate, { color: colors.text }]} numberOfLines={1}>{row.product_name}</Text>
                                            <Text style={[styles.reportSales, { color: colors.text }]}>{row.total_sold} units</Text>
                                        </View>
                                    ))
                                )}
                            </Card>
                        </>
                    )}
                </ScrollView>
            </AnimatedTabContent>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
    },
    headerTitle: { fontSize: FontSizes.xl, fontWeight: '700', flex: 1, textAlign: 'center' },
    menuBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    tabsScroll: {
        borderBottomWidth: 1,
        flexGrow: 0,
    },
    tabs: {
        flexDirection: 'row',
        paddingHorizontal: Spacing.xs,
        alignItems: 'center',
    },
    tab: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 6,
        paddingHorizontal: Spacing.sm,
        marginHorizontal: 2,
        gap: 4,
    },
    tabText: { fontSize: FontSizes.xs, fontWeight: '600' },
    content: { padding: Spacing.md, paddingBottom: Spacing.xxl },
    periodToggle: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
    periodBtn: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
    },
    summaryRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md },
    summaryCard: {
        flex: 1,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        padding: Spacing.md,
    },
    summaryLabel: { fontSize: FontSizes.xs, fontWeight: '600' },
    summaryValue: { fontSize: FontSizes.lg, fontWeight: '700', marginTop: 4 },
    summarySubtext: { fontSize: FontSizes.xs, marginTop: 2 },
    reportRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
    },
    reportDate: { fontSize: FontSizes.sm, fontWeight: '500' },
    reportSales: { fontSize: FontSizes.sm, fontWeight: '700' },
    reportProfit: { fontSize: FontSizes.xs },
    noData: { fontSize: FontSizes.sm, textAlign: 'center', paddingVertical: Spacing.lg },
    statusBadge: { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    statusBadgeText: { fontSize: 10, fontWeight: '700' },
    invoiceSearchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.xs,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        marginBottom: Spacing.sm,
    },
    invoiceSearchInput: { flex: 1, fontSize: FontSizes.sm, paddingVertical: 6 },
});
