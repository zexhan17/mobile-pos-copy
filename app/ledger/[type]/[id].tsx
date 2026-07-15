import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import {
    getCustomerById,
    getCustomerLedger,
    getSupplierById,
    getSupplierLedger,
    recordCustomerPayment,
    recordSupplierPayment,
} from '@/services/ledger';
import type { Customer, LedgerTransaction, Supplier } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function LedgerDetailScreen() {
    const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
    const router = useRouter();
    const { user } = useAuth();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const isCustomer = type === 'customer';

    const [entity, setEntity] = useState<Customer | Supplier | null>(null);
    const [transactions, setTransactions] = useState<LedgerTransaction[]>([]);
    const [refreshing, setRefreshing] = useState(false);
    const [loading, setLoading] = useState(true);

    // Payment modal
    const [showPayment, setShowPayment] = useState(false);
    const [payAmount, setPayAmount] = useState('');
    const [savingPayment, setSavingPayment] = useState(false);

    const loadData = useCallback(async () => {
        try {
            if (isCustomer) {
                const [c, txns] = await Promise.all([
                    getCustomerById(id!),
                    getCustomerLedger(id!),
                ]);
                setEntity(c);
                setTransactions(txns);
            } else {
                const [s, txns] = await Promise.all([
                    getSupplierById(id!),
                    getSupplierLedger(id!),
                ]);
                setEntity(s);
                setTransactions(txns);
            }
        } catch {
            Alert.alert('Error', 'Failed to load details.');
        } finally {
            setLoading(false);
        }
    }, [id, isCustomer]);

    useEffect(() => { loadData(); }, [loadData]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await loadData();
        setRefreshing(false);
    }, [loadData]);

    const handleRecordPayment = async () => {
        const amount = parseFloat(payAmount);
        if (!amount || amount <= 0) {
            Alert.alert('Invalid', 'Enter a valid payment amount.');
            return;
        }
        setSavingPayment(true);
        try {
            if (isCustomer) {
                await recordCustomerPayment(id!, amount, user!.id);
            } else {
                await recordSupplierPayment(id!, amount, user!.id);
            }
            setShowPayment(false);
            setPayAmount('');
            await loadData();
            Alert.alert('Done', 'Payment recorded successfully.');
        } catch {
            Alert.alert('Error', 'Failed to record payment.');
        } finally {
            setSavingPayment(false);
        }
    };

    const formatCurrency = (n: number) => `PKR ${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;
    const balance = (entity as any)?.current_balance ?? 0;

    if (loading) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: colors.secondaryText }}>Loading...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!entity) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md }}>
                    <MaterialIcons name="error-outline" size={48} color={colors.danger} />
                    <Text style={{ color: colors.text }}>Not found</Text>
                    <TouchableOpacity onPress={() => router.back()}>
                        <Text style={{ color: colors.tint }}>Go back</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    const txType = (t: LedgerTransaction) => {
        if (t.reference_type === 'sale') return { label: 'Sale', color: colors.danger, icon: 'shopping-cart' as const };
        if (t.reference_type === 'payment') return { label: 'Payment', color: colors.success, icon: 'payments' as const };
        if (t.reference_type === 'purchase') return { label: 'Purchase', color: colors.danger, icon: 'local-shipping' as const };
        return { label: t.reference_type ?? 'Entry', color: colors.tint, icon: 'swap-horiz' as const };
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
                    <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>{entity.name}</Text>
                    <Text style={[styles.headerSub, { color: colors.secondaryText }]}>
                        {isCustomer ? 'Customer' : 'Supplier'}
                        {(entity as any).phone ? ` · ${(entity as any).phone}` : ''}
                    </Text>
                </View>
                <TouchableOpacity
                    style={[styles.payBtn, { backgroundColor: colors.tint }]}
                    onPress={() => setShowPayment(true)}>
                    <Text style={styles.payBtnText}>+ Payment</Text>
                </TouchableOpacity>
            </View>

            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>

                {/* Balance Card */}
                <View style={[styles.balanceCard, {
                    backgroundColor: balance > 0 ? colors.danger + '10' : colors.success + '10',
                    borderColor: balance > 0 ? colors.danger + '40' : colors.success + '40',
                }]}>
                    <View>
                        <Text style={[styles.balanceLabel, { color: colors.secondaryText }]}>
                            {isCustomer ? 'Amount Receivable' : 'Amount Payable'}
                        </Text>
                        <Text style={[styles.balanceValue, { color: balance > 0 ? colors.danger : colors.success }]}>
                            {formatCurrency(Math.abs(balance))}
                        </Text>
                        {balance <= 0 && (
                            <Text style={[styles.balancePaid, { color: colors.success }]}>All clear ✓</Text>
                        )}
                    </View>
                    <MaterialIcons
                        name={isCustomer ? 'person' : 'store'}
                        size={48}
                        color={balance > 0 ? colors.danger + '60' : colors.success + '60'}
                    />
                </View>

                {/* Transaction History */}
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Transaction History</Text>

                {transactions.length === 0 ? (
                    <View style={[styles.emptyState, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <MaterialIcons name="receipt-long" size={40} color={colors.secondaryText} />
                        <Text style={[styles.emptyText, { color: colors.secondaryText }]}>No transactions yet</Text>
                    </View>
                ) : (
                    transactions.map((txn, idx) => {
                        const { label, color, icon } = txType(txn);
                        return (
                            <View key={txn.id ?? idx} style={[styles.txnCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <View style={[styles.txnIcon, { backgroundColor: color + '15' }]}>
                                    <MaterialIcons name={icon} size={18} color={color} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.txnLabel, { color: colors.text }]}>{label}</Text>
                                    {txn.description ? (
                                        <Text style={[styles.txnDesc, { color: colors.secondaryText }]} numberOfLines={1}>{txn.description}</Text>
                                    ) : null}
                                    <Text style={[styles.txnDate, { color: colors.secondaryText }]}>
                                        {new Date(txn.created_at).toLocaleString('en-PK')}
                                    </Text>
                                </View>
                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text style={[styles.txnAmount, { color: txn.type === 'payment' ? colors.success : colors.danger }]}>
                                        {txn.type === 'payment' ? '−' : '+'} PKR {txn.amount.toFixed(0)}
                                    </Text>
                                    <Text style={[styles.txnBalance, { color: colors.secondaryText }]}>
                                        Bal: PKR {txn.balance_after.toFixed(0)}
                                    </Text>
                                </View>
                            </View>
                        );
                    })
                )}
                <View style={{ height: 40 }} />
            </ScrollView>

            {/* Record Payment Modal */}
            <Modal visible={showPayment} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowPayment(false)}>
                <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                    <View style={[styles.modalHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                        <TouchableOpacity onPress={() => setShowPayment(false)}>
                            <MaterialIcons name="close" size={26} color={colors.text} />
                        </TouchableOpacity>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>Record Payment</Text>
                        <TouchableOpacity onPress={handleRecordPayment} disabled={savingPayment}>
                            <Text style={[styles.modalSave, { color: savingPayment ? colors.secondaryText : colors.tint }]}>
                                {savingPayment ? 'Saving...' : 'Save'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                    <View style={styles.modalContent}>
                        <Text style={[styles.modalSubtitle, { color: colors.secondaryText }]}>
                            {isCustomer ? 'Payment received from' : 'Payment made to'} {entity.name}
                        </Text>
                        {balance > 0 && (
                            <TouchableOpacity
                                style={[styles.fullPayBtn, { backgroundColor: colors.tint + '15', borderColor: colors.tint }]}
                                onPress={() => setPayAmount(String(balance.toFixed(0)))}>
                                <Text style={[styles.fullPayBtnText, { color: colors.tint }]}>
                                    Full Amount: PKR {balance.toFixed(0)}
                                </Text>
                            </TouchableOpacity>
                        )}
                        <Text style={[styles.fieldLabel, { color: colors.secondaryText }]}>Amount (PKR)</Text>
                        <TextInput
                            style={[styles.fieldInput, { borderColor: colors.border, backgroundColor: colors.surface, color: colors.text }]}
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor={colors.secondaryText}
                            value={payAmount}
                            onChangeText={setPayAmount}
                            autoFocus
                        />
                    </View>
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
        gap: Spacing.sm,
    },
    iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: FontSizes.md, fontWeight: '700' },
    headerSub: { fontSize: FontSizes.xs },
    payBtn: {
        paddingHorizontal: Spacing.md,
        paddingVertical: 8,
        borderRadius: BorderRadius.sm,
    },
    payBtnText: { color: '#FFF', fontWeight: '700', fontSize: FontSizes.xs },
    content: { padding: Spacing.md, gap: Spacing.sm },
    balanceCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BorderRadius.xl,
        padding: Spacing.lg,
        marginBottom: Spacing.xs,
    },
    balanceLabel: { fontSize: FontSizes.sm },
    balanceValue: { fontSize: 28, fontWeight: '700', marginTop: 4 },
    balancePaid: { fontSize: FontSizes.sm, marginTop: 4 },
    sectionTitle: { fontSize: FontSizes.md, fontWeight: '700', marginTop: Spacing.sm },
    emptyState: {
        alignItems: 'center',
        padding: Spacing.xl,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        gap: Spacing.sm,
    },
    emptyText: { fontSize: FontSizes.sm },
    txnCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
    },
    txnIcon: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    txnLabel: { fontSize: FontSizes.sm, fontWeight: '600' },
    txnDesc: { fontSize: FontSizes.xs },
    txnDate: { fontSize: FontSizes.xs },
    txnAmount: { fontSize: FontSizes.sm, fontWeight: '700' },
    txnBalance: { fontSize: FontSizes.xs },
    // Modal
    modalContainer: { flex: 1 },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.md,
        borderBottomWidth: 1,
    },
    modalTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
    modalSave: { fontSize: FontSizes.md, fontWeight: '700' },
    modalContent: { padding: Spacing.md, gap: Spacing.sm },
    modalSubtitle: { fontSize: FontSizes.sm },
    fullPayBtn: {
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.md,
        alignItems: 'center',
        marginVertical: Spacing.xs,
    },
    fullPayBtnText: { fontSize: FontSizes.sm, fontWeight: '700' },
    fieldLabel: { fontSize: FontSizes.xs, fontWeight: '700', textTransform: 'uppercase', marginTop: Spacing.sm },
    fieldInput: {
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        fontSize: FontSizes.md,
        marginTop: Spacing.xs,
    },
});
