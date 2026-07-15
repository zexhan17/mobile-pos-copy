import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getPurchaseById, getPurchaseItems } from '@/services/purchases';
import { getSupplierById } from '@/services/ledger';
import type { Purchase, PurchaseItem, Supplier } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const STATUS_COLORS: Record<string, string> = {
    completed: '#22C55E',
    pending: '#F59E0B',
    cancelled: '#EF4444',
};

const PAY_STATUS_COLORS: Record<string, string> = {
    paid: '#22C55E',
    unpaid: '#EF4444',
    partial: '#F59E0B',
};

export default function PurchaseDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [purchase, setPurchase] = useState<Purchase | null>(null);
    const [items, setItems] = useState<PurchaseItem[]>([]);
    const [supplier, setSupplier] = useState<Supplier | null>(null);
    const [loading, setLoading] = useState(true);

    const loadData = useCallback(async () => {
        if (!id) return;
        setLoading(true);
        try {
            const [p, its] = await Promise.all([getPurchaseById(id), getPurchaseItems(id)]);
            setPurchase(p);
            setItems(its);
            if (p?.supplier_id) {
                const s = await getSupplierById(p.supplier_id);
                setSupplier(s);
            }
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => { loadData(); }, [loadData]);

    const formatCurrency = (n: number) => `PKR ${n.toLocaleString('en-PK', { minimumFractionDigits: 2 })}`;
    const formatDate = (d: string) => new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    if (loading) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.loadingBox}>
                    <ActivityIndicator size="large" color={colors.tint} />
                </View>
            </SafeAreaView>
        );
    }

    if (!purchase) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                        <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Purchase Receipt</Text>
                    <View style={{ width: 40 }} />
                </View>
                <View style={styles.loadingBox}>
                    <Text style={{ color: colors.secondaryText }}>Purchase not found.</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Purchase Receipt</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scroll}>
                {/* Summary card */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.cardRow}>
                        <Text style={[styles.label, { color: colors.secondaryText }]}>Reference</Text>
                        <Text style={[styles.value, { color: colors.text }]}>{purchase.reference_number ?? '—'}</Text>
                    </View>
                    <View style={styles.cardRow}>
                        <Text style={[styles.label, { color: colors.secondaryText }]}>Date</Text>
                        <Text style={[styles.value, { color: colors.text }]}>{formatDate(purchase.created_at)}</Text>
                    </View>
                    {supplier && (
                        <View style={styles.cardRow}>
                            <Text style={[styles.label, { color: colors.secondaryText }]}>Supplier</Text>
                            <Text style={[styles.value, { color: colors.text }]}>{supplier.name}</Text>
                        </View>
                    )}
                    <View style={styles.cardRow}>
                        <Text style={[styles.label, { color: colors.secondaryText }]}>Status</Text>
                        <View style={[styles.badge, { backgroundColor: STATUS_COLORS[purchase.status] + '20', borderColor: STATUS_COLORS[purchase.status] + '40' }]}>
                            <Text style={[styles.badgeText, { color: STATUS_COLORS[purchase.status] }]}>{purchase.status.charAt(0).toUpperCase() + purchase.status.slice(1)}</Text>
                        </View>
                    </View>
                    <View style={styles.cardRow}>
                        <Text style={[styles.label, { color: colors.secondaryText }]}>Payment</Text>
                        <View style={[styles.badge, { backgroundColor: PAY_STATUS_COLORS[purchase.payment_status] + '20', borderColor: PAY_STATUS_COLORS[purchase.payment_status] + '40' }]}>
                            <Text style={[styles.badgeText, { color: PAY_STATUS_COLORS[purchase.payment_status] }]}>{purchase.payment_status.charAt(0).toUpperCase() + purchase.payment_status.slice(1)}</Text>
                        </View>
                    </View>
                    {purchase.notes ? (
                        <View style={[styles.notesBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
                            <Text style={[styles.notesText, { color: colors.secondaryText }]}>{purchase.notes}</Text>
                        </View>
                    ) : null}
                </View>

                {/* Items */}
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Items ({items.length})</Text>
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    {items.map((item, idx) => (
                        <View key={item.id}>
                            {idx > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
                            <View style={styles.itemRow}>
                                <View style={styles.itemLeft}>
                                    <Text style={[styles.itemName, { color: colors.text }]}>{item.product_name}</Text>
                                    <Text style={[styles.itemSub, { color: colors.secondaryText }]}>
                                        {item.quantity} × {formatCurrency(item.unit_price)}
                                        {item.tax_percent > 0 ? `  +${item.tax_percent}% tax` : ''}
                                    </Text>
                                </View>
                                <Text style={[styles.itemTotal, { color: colors.text }]}>{formatCurrency(item.total)}</Text>
                            </View>
                        </View>
                    ))}
                </View>

                {/* Totals */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.cardRow}>
                        <Text style={[styles.label, { color: colors.secondaryText }]}>Subtotal</Text>
                        <Text style={[styles.value, { color: colors.text }]}>{formatCurrency(purchase.subtotal)}</Text>
                    </View>
                    {purchase.tax_amount > 0 && (
                        <View style={styles.cardRow}>
                            <Text style={[styles.label, { color: colors.secondaryText }]}>Tax</Text>
                            <Text style={[styles.value, { color: colors.text }]}>{formatCurrency(purchase.tax_amount)}</Text>
                        </View>
                    )}
                    <View style={[styles.cardRow, styles.totalRow]}>
                        <Text style={[styles.totalLabel, { color: colors.text }]}>Grand Total</Text>
                        <Text style={[styles.totalValue, { color: colors.tint }]}>{formatCurrency(purchase.grand_total)}</Text>
                    </View>
                    <View style={styles.cardRow}>
                        <Text style={[styles.label, { color: colors.secondaryText }]}>Paid</Text>
                        <Text style={[styles.value, { color: colors.success }]}>{formatCurrency(purchase.paid_amount)}</Text>
                    </View>
                    {purchase.grand_total - purchase.paid_amount > 0 && (
                        <View style={styles.cardRow}>
                            <Text style={[styles.label, { color: colors.secondaryText }]}>Balance Due</Text>
                            <Text style={[styles.value, { color: colors.danger }]}>{formatCurrency(purchase.grand_total - purchase.paid_amount)}</Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
    },
    backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
    scroll: { padding: Spacing.md, gap: Spacing.sm, paddingBottom: 40 },
    sectionTitle: { fontSize: FontSizes.md, fontWeight: '700', marginTop: Spacing.sm },
    card: {
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        padding: Spacing.md,
        gap: Spacing.sm,
    },
    cardRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    label: { fontSize: FontSizes.sm, fontWeight: '500' },
    value: { fontSize: FontSizes.sm, fontWeight: '600', flexShrink: 1, textAlign: 'right', marginLeft: Spacing.md },
    badge: {
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 20,
        borderWidth: 1,
    },
    badgeText: { fontSize: FontSizes.xs, fontWeight: '700' },
    notesBox: {
        padding: Spacing.sm,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
        marginTop: 4,
    },
    notesText: { fontSize: FontSizes.sm },
    divider: { height: 1, marginVertical: Spacing.sm },
    itemRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    itemLeft: { flex: 1, marginRight: Spacing.sm },
    itemName: { fontSize: FontSizes.sm, fontWeight: '600' },
    itemSub: { fontSize: FontSizes.xs, marginTop: 2 },
    itemTotal: { fontSize: FontSizes.sm, fontWeight: '700' },
    totalRow: { paddingTop: Spacing.sm, marginTop: 4, borderTopWidth: 0 },
    totalLabel: { fontSize: FontSizes.md, fontWeight: '700' },
    totalValue: { fontSize: FontSizes.lg, fontWeight: '800' },
});
