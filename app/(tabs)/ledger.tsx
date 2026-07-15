import { AnimatedTabContent } from '@/components/ui/animated-tab-content';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useSidebar } from '@/contexts/sidebar-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useCombinedSwipe } from '@/hooks/use-swipe-navigation';
import { createExpense, EXPENSE_CATEGORIES, getAllExpenses } from '@/services/expenses';
import {
    createCustomer,
    createSupplier,
    getAllCustomers,
    getAllSuppliers,
    getCustomerLedger,
    recordCustomerPayment,
    recordSupplierPayment,
} from '@/services/ledger';
import type { Customer, Expense, ExpenseCategory, LedgerTransaction, Supplier } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    FlatList,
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

type ActiveTab = 'customers' | 'suppliers' | 'expenses';

export default function LedgerScreen() {
    const { user } = useAuth();
    const router = useRouter();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const { toggle: toggleSidebar } = useSidebar();
    const [activeTab, setActiveTab] = useState<ActiveTab>('customers');
    const swipeHandlers = useCombinedSwipe('/(tabs)/ledger', ['customers', 'suppliers', 'expenses'] as const, activeTab, setActiveTab);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [expenses, setExpenses] = useState<Expense[]>([]);
    const [refreshing, setRefreshing] = useState(false);

    // Add entity modal
    const [showAddModal, setShowAddModal] = useState(false);
    const [addType, setAddType] = useState<'customer' | 'supplier' | 'expense'>('customer');
    const [formName, setFormName] = useState('');
    const [formPhone, setFormPhone] = useState('');
    const [formAddress, setFormAddress] = useState('');
    const [formBalance, setFormBalance] = useState('');

    // Expense form
    const [expenseCategory, setExpenseCategory] = useState<ExpenseCategory>('miscellaneous');
    const [expenseAmount, setExpenseAmount] = useState('');
    const [expenseDescription, setExpenseDescription] = useState('');

    // Payment modal
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [paymentEntity, setPaymentEntity] = useState<Customer | Supplier | null>(null);
    const [paymentEntityType, setPaymentEntityType] = useState<'customer' | 'supplier'>('customer');
    const [paymentAmount, setPaymentAmount] = useState('');

    // Ledger detail
    const [showLedgerDetail, setShowLedgerDetail] = useState(false);
    const [ledgerEntries, setLedgerEntries] = useState<LedgerTransaction[]>([]);
    const [detailEntity, setDetailEntity] = useState<Customer | Supplier | null>(null);

    const loadData = useCallback(async () => {
        const [custs, supps, exps] = await Promise.all([
            getAllCustomers(),
            getAllSuppliers(),
            getAllExpenses(),
        ]);
        setCustomers(custs);
        setSuppliers(supps);
        setExpenses(exps);
    }, []);

    useEffect(() => { loadData(); }, [loadData]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await loadData();
        setRefreshing(false);
    }, [loadData]);

    const openAddModal = (type: 'customer' | 'supplier' | 'expense') => {
        setAddType(type);
        setFormName('');
        setFormPhone('');
        setFormAddress('');
        setFormBalance('');
        setExpenseCategory('miscellaneous');
        setExpenseAmount('');
        setExpenseDescription('');
        setShowAddModal(true);
    };

    const handleSaveEntity = async () => {
        if (addType === 'expense') {
            if (!expenseAmount || parseFloat(expenseAmount) <= 0) {
                Alert.alert('Error', 'Amount is required');
                return;
            }
            await createExpense({
                category: expenseCategory,
                amount: parseFloat(expenseAmount),
                description: expenseDescription || undefined,
                userId: user!.id,
            });
        } else {
            if (!formName.trim()) {
                Alert.alert('Error', 'Name is required');
                return;
            }
            if (addType === 'customer') {
                await createCustomer({
                    name: formName.trim(),
                    phone: formPhone || undefined,
                    address: formAddress || undefined,
                    opening_balance: parseFloat(formBalance) || 0,
                });
            } else {
                await createSupplier({
                    name: formName.trim(),
                    phone: formPhone || undefined,
                    address: formAddress || undefined,
                    opening_balance: parseFloat(formBalance) || 0,
                });
            }
        }
        setShowAddModal(false);
        loadData();
    };

    const openPayment = (entity: Customer | Supplier, type: 'customer' | 'supplier') => {
        setPaymentEntity(entity);
        setPaymentEntityType(type);
        setPaymentAmount('');
        setShowPaymentModal(true);
    };

    const handlePayment = async () => {
        const amount = parseFloat(paymentAmount);
        if (!amount || amount <= 0) {
            Alert.alert('Error', 'Enter a valid amount');
            return;
        }
        if (paymentEntityType === 'customer') {
            await recordCustomerPayment(paymentEntity!.id, amount, user!.id);
        } else {
            await recordSupplierPayment(paymentEntity!.id, amount, user!.id);
        }
        setShowPaymentModal(false);
        loadData();
    };

    const openLedger = (entity: Customer | Supplier, type: 'customer' | 'supplier') => {
        router.push({ pathname: '/ledger/[type]/[id]', params: { type, id: entity.id } } as any);
    };

    const renderCustomer = ({ item }: { item: Customer }) => (
        <TouchableOpacity
            style={[styles.entityRow, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => openLedger(item, 'customer')}>
            <View style={[styles.avatar, { backgroundColor: colors.tint + '15' }]}>
                <MaterialIcons name="person" size={24} color={colors.tint} />
            </View>
            <View style={styles.entityInfo}>
                <Text style={[styles.entityName, { color: colors.text }]}>{item.name}</Text>
                <Text style={[styles.entityPhone, { color: colors.secondaryText }]}>{item.phone || 'No phone'}</Text>
            </View>
            <View style={styles.entityRight}>
                <Text style={[styles.entityBalance, { color: item.current_balance > 0 ? colors.danger : colors.success }]}>
                    PKR {Math.abs(item.current_balance).toFixed(0)}
                </Text>
                {item.current_balance > 0 && (
                    <TouchableOpacity
                        style={[styles.payBtn, { backgroundColor: colors.success + '15' }]}
                        onPress={() => openPayment(item, 'customer')}>
                        <Text style={[styles.payBtnText, { color: colors.success }]}>Receive</Text>
                    </TouchableOpacity>
                )}
            </View>
        </TouchableOpacity>
    );

    const renderSupplier = ({ item }: { item: Supplier }) => (
        <TouchableOpacity
            style={[styles.entityRow, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => openLedger(item, 'supplier')}>
            <View style={[styles.avatar, { backgroundColor: colors.warning + '15' }]}>
                <MaterialIcons name="local-shipping" size={24} color={colors.warning} />
            </View>
            <View style={styles.entityInfo}>
                <Text style={[styles.entityName, { color: colors.text }]}>{item.name}</Text>
                <Text style={[styles.entityPhone, { color: colors.secondaryText }]}>{item.phone || 'No phone'}</Text>
            </View>
            <View style={styles.entityRight}>
                <Text style={[styles.entityBalance, { color: item.current_balance > 0 ? colors.danger : colors.success }]}>
                    PKR {Math.abs(item.current_balance).toFixed(0)}
                </Text>
                {item.current_balance > 0 && (
                    <TouchableOpacity
                        style={[styles.payBtn, { backgroundColor: colors.danger + '15' }]}
                        onPress={() => openPayment(item, 'supplier')}>
                        <Text style={[styles.payBtnText, { color: colors.danger }]}>Pay</Text>
                    </TouchableOpacity>
                )}
            </View>
        </TouchableOpacity>
    );

    const renderExpense = ({ item }: { item: Expense }) => (
        <View style={[styles.entityRow, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
            <View style={[styles.avatar, { backgroundColor: colors.danger + '15' }]}>
                <MaterialIcons name="receipt-long" size={24} color={colors.danger} />
            </View>
            <View style={styles.entityInfo}>
                <Text style={[styles.entityName, { color: colors.text }]}>
                    {EXPENSE_CATEGORIES.find(c => c.value === item.category)?.label ?? item.category}
                </Text>
                <Text style={[styles.entityPhone, { color: colors.secondaryText }]}>
                    {item.description || 'No description'} • {new Date(item.created_at).toLocaleDateString()}
                </Text>
            </View>
            <Text style={[styles.entityBalance, { color: colors.danger }]}>-PKR {item.amount.toFixed(0)}</Text>
        </View>
    );

    const tabs: { key: ActiveTab; label: string; icon: string }[] = [
        { key: 'customers', label: 'Customers', icon: 'people' },
        { key: 'suppliers', label: 'Suppliers', icon: 'local-shipping' },
        { key: 'expenses', label: 'Expenses', icon: 'receipt-long' },
    ];

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} {...swipeHandlers}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={toggleSidebar} style={styles.menuBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <MaterialIcons name="menu" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Ledger</Text>
                <Button
                    title={activeTab === 'expenses' ? 'Add Expense' : activeTab === 'suppliers' ? 'Add Supplier' : 'Add Customer'}
                    onPress={() => openAddModal(activeTab === 'expenses' ? 'expense' : activeTab === 'suppliers' ? 'supplier' : 'customer')}
                    size="sm"
                    icon={<MaterialIcons name="add" size={18} color="#FFF" />}
                />
            </View>

            {/* Tabs */}
            <View style={[styles.tabs, { backgroundColor: colors.surface }]}>
                {tabs.map(tab => (
                    <TouchableOpacity
                        key={tab.key}
                        style={[styles.tab, activeTab === tab.key && { borderBottomColor: colors.tint, borderBottomWidth: 2 }]}
                        onPress={() => setActiveTab(tab.key)}>
                        <MaterialIcons name={tab.icon as any} size={18} color={activeTab === tab.key ? colors.tint : colors.secondaryText} />
                        <Text style={[styles.tabText, { color: activeTab === tab.key ? colors.tint : colors.secondaryText }]}>{tab.label}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Lists */}
            <AnimatedTabContent activeKey={activeTab}>
                {activeTab === 'customers' && (
                    <FlatList
                        data={customers}
                        renderItem={renderCustomer}
                        keyExtractor={item => item.id}
                        contentContainerStyle={styles.list}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                        ListEmptyComponent={
                            <View style={styles.empty}>
                                <MaterialIcons name="people" size={48} color={colors.secondaryText} />
                                <Text style={[styles.emptyText, { color: colors.secondaryText }]}>No customers yet</Text>
                            </View>
                        }
                    />
                )}
                {activeTab === 'suppliers' && (
                    <FlatList
                        data={suppliers}
                        renderItem={renderSupplier}
                        keyExtractor={item => item.id}
                        contentContainerStyle={styles.list}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                        ListEmptyComponent={
                            <View style={styles.empty}>
                                <MaterialIcons name="local-shipping" size={48} color={colors.secondaryText} />
                                <Text style={[styles.emptyText, { color: colors.secondaryText }]}>No suppliers yet</Text>
                            </View>
                        }
                    />
                )}
                {activeTab === 'expenses' && (
                    <FlatList
                        data={expenses}
                        renderItem={renderExpense}
                        keyExtractor={item => item.id}
                        contentContainerStyle={styles.list}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                        ListEmptyComponent={
                            <View style={styles.empty}>
                                <MaterialIcons name="receipt-long" size={48} color={colors.secondaryText} />
                                <Text style={[styles.emptyText, { color: colors.secondaryText }]}>No expenses yet</Text>
                            </View>
                        }
                    />
                )}
            </AnimatedTabContent>

            {/* Add Entity Modal */}
            <Modal visible={showAddModal} animationType="slide" presentationStyle="pageSheet">
                <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                    <View style={[styles.modalHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                        <TouchableOpacity onPress={() => setShowAddModal(false)}>
                            <MaterialIcons name="close" size={28} color={colors.text} />
                        </TouchableOpacity>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>
                            {addType === 'expense' ? 'Add Expense' : addType === 'supplier' ? 'Add Supplier' : 'Add Customer'}
                        </Text>
                        <View style={{ width: 28 }} />
                    </View>
                    <ScrollView contentContainerStyle={styles.form}>
                        {addType === 'expense' ? (
                            <>
                                <Text style={[styles.fieldLabel, { color: colors.secondaryText }]}>Category</Text>
                                <View style={styles.chipRow}>
                                    {EXPENSE_CATEGORIES.map(cat => (
                                        <TouchableOpacity
                                            key={cat.value}
                                            style={[
                                                styles.chip,
                                                { borderColor: expenseCategory === cat.value ? colors.tint : colors.border },
                                                expenseCategory === cat.value && { backgroundColor: colors.tint + '15' },
                                            ]}
                                            onPress={() => setExpenseCategory(cat.value)}>
                                            <Text style={{ color: expenseCategory === cat.value ? colors.tint : colors.secondaryText }}>
                                                {cat.label}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                                <Input label="Amount *" value={expenseAmount} onChangeText={setExpenseAmount} keyboardType="numeric" placeholder="0" />
                                <Input label="Description" value={expenseDescription} onChangeText={setExpenseDescription} placeholder="Optional description" />
                            </>
                        ) : (
                            <>
                                <Input label="Name *" value={formName} onChangeText={setFormName} placeholder="Full name" />
                                <Input label="Phone" value={formPhone} onChangeText={setFormPhone} keyboardType="phone-pad" placeholder="Phone number" />
                                <Input label="Address" value={formAddress} onChangeText={setFormAddress} placeholder="Address" />
                                <Input label="Opening Balance" value={formBalance} onChangeText={setFormBalance} keyboardType="numeric" placeholder="0" />
                            </>
                        )}
                        <View style={{ height: Spacing.lg }} />
                        <Button title="Save" onPress={handleSaveEntity} fullWidth size="lg" />
                    </ScrollView>
                </SafeAreaView>
            </Modal>

            {/* Payment Modal */}
            <Modal visible={showPaymentModal} animationType="fade" transparent>
                <View style={styles.overlay}>
                    <View style={[styles.paymentCard, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.paymentTitle, { color: colors.text }]}>
                            {paymentEntityType === 'customer' ? 'Receive Payment' : 'Make Payment'}
                        </Text>
                        <Text style={[styles.paymentEntity, { color: colors.secondaryText }]}>
                            {paymentEntity?.name} — Balance: PKR {Math.abs(paymentEntity?.current_balance ?? 0).toFixed(0)}
                        </Text>
                        <View style={[styles.paymentInput, { borderColor: colors.border }]}>
                            <Text style={[{ color: colors.secondaryText, fontSize: FontSizes.lg }]}>PKR</Text>
                            <TextInput
                                style={[styles.paymentAmountInput, { color: colors.text }]}
                                keyboardType="numeric"
                                value={paymentAmount}
                                onChangeText={setPaymentAmount}
                                placeholder="0"
                                placeholderTextColor={colors.secondaryText}
                                autoFocus
                            />
                        </View>
                        <View style={styles.paymentActions}>
                            <Button title="Cancel" variant="outline" onPress={() => setShowPaymentModal(false)} style={{ flex: 1 }} />
                            <Button title="Confirm" onPress={handlePayment} style={{ flex: 1 }} />
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Ledger Detail Modal */}
            <Modal visible={showLedgerDetail} animationType="slide" presentationStyle="pageSheet">
                <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                    <View style={[styles.modalHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                        <TouchableOpacity onPress={() => setShowLedgerDetail(false)}>
                            <MaterialIcons name="close" size={28} color={colors.text} />
                        </TouchableOpacity>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>{detailEntity?.name} — Ledger</Text>
                        <View style={{ width: 28 }} />
                    </View>
                    <FlatList
                        data={ledgerEntries}
                        keyExtractor={item => item.id}
                        contentContainerStyle={styles.list}
                        ListEmptyComponent={
                            <View style={styles.empty}>
                                <Text style={[styles.emptyText, { color: colors.secondaryText }]}>No transactions yet</Text>
                            </View>
                        }
                        renderItem={({ item }) => (
                            <View style={[styles.ledgerRow, { borderBottomColor: colors.border }]}>
                                <View style={{ flex: 1 }}>
                                    <Text style={[{ color: colors.text, fontWeight: '500' }]}>{item.description}</Text>
                                    <Text style={[{ color: colors.secondaryText, fontSize: FontSizes.xs }]}>
                                        {new Date(item.created_at).toLocaleString()}
                                    </Text>
                                </View>
                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text style={[{
                                        color: item.type === 'payment' ? colors.success : colors.danger,
                                        fontWeight: '700',
                                    }]}>
                                        {item.type === 'payment' ? '-' : '+'}PKR {item.amount.toFixed(0)}
                                    </Text>
                                    <Text style={[{ color: colors.secondaryText, fontSize: FontSizes.xs }]}>
                                        Bal: PKR {item.balance_after.toFixed(0)}
                                    </Text>
                                </View>
                            </View>
                        )}
                    />
                </SafeAreaView>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: Spacing.md,
        borderBottomWidth: 1,
    },
    headerTitle: { fontSize: FontSizes.xl, fontWeight: '700', flex: 1, textAlign: 'center' },
    menuBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    tabs: {
        flexDirection: 'row',
        paddingHorizontal: Spacing.sm,
    },
    tab: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: Spacing.sm,
        gap: Spacing.xs,
    },
    tabText: { fontSize: FontSizes.sm, fontWeight: '600' },
    list: { padding: Spacing.md, paddingBottom: Spacing.xxl },
    entityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        marginBottom: Spacing.sm,
    },
    avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    entityInfo: { flex: 1, marginLeft: Spacing.sm },
    entityName: { fontSize: FontSizes.sm, fontWeight: '600' },
    entityPhone: { fontSize: FontSizes.xs },
    entityRight: { alignItems: 'flex-end' },
    entityBalance: { fontSize: FontSizes.md, fontWeight: '700' },
    payBtn: { paddingHorizontal: Spacing.sm, paddingVertical: 2, borderRadius: BorderRadius.sm, marginTop: 4 },
    payBtnText: { fontSize: FontSizes.xs, fontWeight: '600' },
    empty: { alignItems: 'center', paddingTop: Spacing.xxl, gap: Spacing.md },
    emptyText: { fontSize: FontSizes.md },
    modalContainer: { flex: 1 },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: Spacing.md,
        borderBottomWidth: 1,
    },
    modalTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
    form: { padding: Spacing.md },
    fieldLabel: { fontSize: FontSizes.sm, fontWeight: '500', marginBottom: Spacing.xs },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md },
    chip: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.full,
        borderWidth: 1,
    },
    // Payment modal
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        padding: Spacing.lg,
    },
    paymentCard: {
        borderRadius: BorderRadius.lg,
        padding: Spacing.lg,
    },
    paymentTitle: { fontSize: FontSizes.lg, fontWeight: '700', marginBottom: Spacing.xs },
    paymentEntity: { fontSize: FontSizes.sm, marginBottom: Spacing.lg },
    paymentInput: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.md,
        height: 56,
        gap: Spacing.sm,
        marginBottom: Spacing.lg,
    },
    paymentAmountInput: { flex: 1, fontSize: FontSizes.xl, fontWeight: '700' },
    paymentActions: { flexDirection: 'row', gap: Spacing.md },
    // Ledger detail
    ledgerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
    },
});
