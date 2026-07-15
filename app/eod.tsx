import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { addManualCashEntry, getEodSummary } from '@/services/cash-book';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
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
import { useAuth } from '@/contexts/auth-context';

type EodData = Awaited<ReturnType<typeof getEodSummary>>;

export default function EodScreen() {
    const router = useRouter();
    const { user } = useAuth();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [data, setData] = useState<EodData | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    // Manual cash entry modal
    const [showAddEntry, setShowAddEntry] = useState(false);
    const [entryType, setEntryType] = useState<'in' | 'out'>('in');
    const [entryAmount, setEntryAmount] = useState('');
    const [entryDesc, setEntryDesc] = useState('');
    const [savingEntry, setSavingEntry] = useState(false);

    const loadData = useCallback(async () => {
        try {
            const d = await getEodSummary(date);
            setData(d);
        } catch {
            Alert.alert('Error', 'Failed to load summary.');
        }
    }, [date]);

    useEffect(() => { loadData(); }, [loadData]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await loadData();
        setRefreshing(false);
    }, [loadData]);

    const formatCurrency = (n: number) => `PKR ${n.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;

    const handleSaveEntry = async () => {
        const amount = parseFloat(entryAmount);
        if (!amount || amount <= 0) {
            Alert.alert('Invalid', 'Enter a valid amount.');
            return;
        }
        if (!entryDesc.trim()) {
            Alert.alert('Required', 'Please enter a description.');
            return;
        }
        setSavingEntry(true);
        try {
            await addManualCashEntry({ type: entryType, amount, description: entryDesc.trim(), userId: user!.id });
            setShowAddEntry(false);
            setEntryAmount('');
            setEntryDesc('');
            await loadData();
        } catch {
            Alert.alert('Error', 'Failed to save entry.');
        } finally {
            setSavingEntry(false);
        }
    };

    // Shift date by offset days
    const shiftDate = (offset: number) => {
        const d = new Date(date);
        d.setDate(d.getDate() + offset);
        setDate(d.toISOString().slice(0, 10));
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
                    <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>End of Day</Text>
                <TouchableOpacity onPress={() => setShowAddEntry(true)} style={styles.iconBtn}>
                    <MaterialIcons name="add" size={24} color={colors.tint} />
                </TouchableOpacity>
            </View>

            {/* Date Picker */}
            <View style={[styles.datePicker, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => shiftDate(-1)} style={styles.iconBtn}>
                    <MaterialIcons name="chevron-left" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.dateText, { color: colors.text }]}>
                    {new Date(date + 'T12:00:00').toLocaleDateString('en-PK', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                </Text>
                <TouchableOpacity
                    onPress={() => shiftDate(1)}
                    style={styles.iconBtn}
                    disabled={date >= new Date().toISOString().slice(0, 10)}>
                    <MaterialIcons name="chevron-right" size={24} color={date >= new Date().toISOString().slice(0, 10) ? colors.border : colors.text} />
                </TouchableOpacity>
            </View>

            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>

                {!data ? (
                    <Text style={[styles.noData, { color: colors.secondaryText }]}>Loading...</Text>
                ) : (
                    <>
                        {/* Summary Cards */}
                        <View style={styles.summaryGrid}>
                            <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>Opening Balance</Text>
                                <Text style={[styles.summaryValue, { color: colors.text }]}>{formatCurrency(data.openingBalance)}</Text>
                            </View>
                            <View style={[styles.summaryCard, { backgroundColor: colors.tint + '10', borderColor: colors.tint + '30' }]}>
                                <Text style={[styles.summaryLabel, { color: colors.tint }]}>Closing Balance</Text>
                                <Text style={[styles.summaryValue, { color: colors.tint }]}>{formatCurrency(data.closingBalance)}</Text>
                            </View>
                        </View>

                        {/* Cash In */}
                        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>
                                <MaterialIcons name="arrow-downward" size={16} color={colors.success} /> Cash In
                            </Text>
                            <Row label="Sales" value={formatCurrency(data.totalSalesIn)} color={colors.success} secondaryText={colors.secondaryText} textColor={colors.text} />
                            <Row label="Customer Payments" value={formatCurrency(data.totalPaymentsIn)} color={colors.success} secondaryText={colors.secondaryText} textColor={colors.text} />
                            {data.totalAdjustmentsIn > 0 && (
                                <Row label="Adjustments In" value={formatCurrency(data.totalAdjustmentsIn)} color={colors.success} secondaryText={colors.secondaryText} textColor={colors.text} />
                            )}
                            <View style={[styles.divider, { backgroundColor: colors.border }]} />
                            <Row label="Total In" value={formatCurrency(data.totalSalesIn + data.totalPaymentsIn + data.totalAdjustmentsIn)} color={colors.success} bold secondaryText={colors.secondaryText} textColor={colors.text} />
                        </View>

                        {/* Cash Out */}
                        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>
                                <MaterialIcons name="arrow-upward" size={16} color={colors.danger} /> Cash Out
                            </Text>
                            <Row label="Expenses" value={formatCurrency(data.totalExpensesOut)} color={colors.danger} secondaryText={colors.secondaryText} textColor={colors.text} />
                            <Row label="Purchases" value={formatCurrency(data.totalPurchasesOut)} color={colors.danger} secondaryText={colors.secondaryText} textColor={colors.text} />
                            {data.totalAdjustmentsOut > 0 && (
                                <Row label="Adjustments Out" value={formatCurrency(data.totalAdjustmentsOut)} color={colors.danger} secondaryText={colors.secondaryText} textColor={colors.text} />
                            )}
                            <View style={[styles.divider, { backgroundColor: colors.border }]} />
                            <Row label="Total Out" value={formatCurrency(data.totalExpensesOut + data.totalPurchasesOut + data.totalAdjustmentsOut)} color={colors.danger} bold secondaryText={colors.secondaryText} textColor={colors.text} />
                        </View>

                        {/* Cash Book Entries */}
                        {data.entries.length > 0 && (
                            <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                                <Text style={[styles.sectionTitle, { color: colors.text }]}>All Transactions</Text>
                                {data.entries.map((entry, idx) => (
                                    <View key={entry.id ?? idx} style={[styles.entryRow, idx < data.entries.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
                                        <View style={[styles.entryDot, { backgroundColor: entry.type === 'in' ? colors.success + '20' : colors.danger + '20' }]}>
                                            <MaterialIcons
                                                name={entry.type === 'in' ? 'arrow-downward' : 'arrow-upward'}
                                                size={12}
                                                color={entry.type === 'in' ? colors.success : colors.danger}
                                            />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.entryDesc, { color: colors.text }]} numberOfLines={1}>
                                                {entry.description ?? entry.reference_type}
                                            </Text>
                                            <Text style={[styles.entryTime, { color: colors.secondaryText }]}>
                                                {new Date(entry.created_at).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' })}
                                            </Text>
                                        </View>
                                        <Text style={[styles.entryAmount, { color: entry.type === 'in' ? colors.success : colors.danger }]}>
                                            {entry.type === 'in' ? '+' : '-'} PKR {entry.amount.toFixed(0)}
                                        </Text>
                                    </View>
                                ))}
                            </View>
                        )}

                        {data.entries.length === 0 && (
                            <View style={styles.emptyState}>
                                <MaterialIcons name="nights-stay" size={48} color={colors.secondaryText} />
                                <Text style={[styles.noData, { color: colors.secondaryText }]}>No transactions for this day</Text>
                            </View>
                        )}
                    </>
                )}
                <View style={{ height: 40 }} />
            </ScrollView>

            {/* Add Manual Entry Modal */}
            <Modal visible={showAddEntry} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAddEntry(false)}>
                <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                    <View style={[styles.modalHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                        <TouchableOpacity onPress={() => setShowAddEntry(false)}>
                            <MaterialIcons name="close" size={26} color={colors.text} />
                        </TouchableOpacity>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>Manual Cash Entry</Text>
                        <TouchableOpacity onPress={handleSaveEntry} disabled={savingEntry}>
                            <Text style={[styles.modalSave, { color: savingEntry ? colors.secondaryText : colors.tint }]}>
                                {savingEntry ? 'Saving...' : 'Save'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                    <ScrollView contentContainerStyle={styles.modalContent}>
                        <View style={styles.typeToggle}>
                            <TouchableOpacity
                                style={[styles.typeBtn, { backgroundColor: entryType === 'in' ? colors.success + '15' : colors.surface, borderColor: entryType === 'in' ? colors.success : colors.border }]}
                                onPress={() => setEntryType('in')}>
                                <MaterialIcons name="arrow-downward" size={18} color={entryType === 'in' ? colors.success : colors.secondaryText} />
                                <Text style={{ color: entryType === 'in' ? colors.success : colors.text, fontWeight: '700' }}>Cash In</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.typeBtn, { backgroundColor: entryType === 'out' ? colors.danger + '15' : colors.surface, borderColor: entryType === 'out' ? colors.danger : colors.border }]}
                                onPress={() => setEntryType('out')}>
                                <MaterialIcons name="arrow-upward" size={18} color={entryType === 'out' ? colors.danger : colors.secondaryText} />
                                <Text style={{ color: entryType === 'out' ? colors.danger : colors.text, fontWeight: '700' }}>Cash Out</Text>
                            </TouchableOpacity>
                        </View>
                        <Text style={[styles.fieldLabel, { color: colors.secondaryText }]}>Amount (PKR)</Text>
                        <TextInput
                            style={[styles.fieldInput, { borderColor: colors.border, backgroundColor: colors.surface, color: colors.text }]}
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor={colors.secondaryText}
                            value={entryAmount}
                            onChangeText={setEntryAmount}
                            autoFocus
                        />
                        <Text style={[styles.fieldLabel, { color: colors.secondaryText }]}>Description</Text>
                        <TextInput
                            style={[styles.fieldInput, { borderColor: colors.border, backgroundColor: colors.surface, color: colors.text }]}
                            placeholder="What is this for?"
                            placeholderTextColor={colors.secondaryText}
                            value={entryDesc}
                            onChangeText={setEntryDesc}
                        />
                    </ScrollView>
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
}

interface RowProps {
    label: string;
    value: string;
    color: string;
    bold?: boolean;
    secondaryText: string;
    textColor: string;
}
function Row({ label, value, color, bold, textColor }: RowProps) {
    return (
        <View style={styles.summaryRow}>
            <Text style={[styles.rowLabel, { color: textColor, fontWeight: bold ? '700' : '500' }]}>{label}</Text>
            <Text style={[styles.rowValue, { color: bold ? color : textColor, fontWeight: bold ? '700' : '600' }]}>{value}</Text>
        </View>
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
    headerTitle: { flex: 1, fontSize: FontSizes.lg, fontWeight: '700' },
    datePicker: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
    },
    dateText: { fontSize: FontSizes.sm, fontWeight: '600' },
    content: { padding: Spacing.md, gap: Spacing.md },
    summaryGrid: { flexDirection: 'row', gap: Spacing.sm },
    summaryCard: {
        flex: 1,
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        padding: Spacing.md,
    },
    summaryLabel: { fontSize: FontSizes.xs, fontWeight: '600' },
    summaryValue: { fontSize: FontSizes.lg, fontWeight: '700', marginTop: 4 },
    section: {
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        padding: Spacing.md,
        gap: Spacing.xs,
    },
    sectionTitle: { fontSize: FontSizes.sm, fontWeight: '700', marginBottom: Spacing.xs },
    divider: { height: 1, marginVertical: Spacing.xs },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 },
    rowLabel: { fontSize: FontSizes.sm },
    rowValue: { fontSize: FontSizes.sm },
    entryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        paddingVertical: Spacing.sm,
    },
    entryDot: {
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
    },
    entryDesc: { fontSize: FontSizes.sm, fontWeight: '500' },
    entryTime: { fontSize: FontSizes.xs },
    entryAmount: { fontSize: FontSizes.sm, fontWeight: '700' },
    emptyState: { alignItems: 'center', paddingVertical: Spacing.xxl, gap: Spacing.sm },
    noData: { fontSize: FontSizes.sm, textAlign: 'center' },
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
    typeToggle: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
    typeBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.xs,
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.md,
        borderWidth: 1.5,
    },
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
