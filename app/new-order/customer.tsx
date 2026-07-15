import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useCart } from '@/contexts/cart-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { createCustomer, getAllCustomers, searchCustomers } from '@/services/ledger';
import type { Customer } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function NewOrderCustomerScreen() {
    const router = useRouter();
    const { items, summary, selectedCustomer, setSelectedCustomer, clearCart } = useCart();

    const cancelOrder = () => {
        clearCart();
        router.replace('/(tabs)/' as any);
    };
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [customers, setCustomers] = useState<Customer[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [creating, setCreating] = useState(false);

    // Create form state
    const [newName, setNewName] = useState('');
    const [newPhone, setNewPhone] = useState('');
    const [newAddress, setNewAddress] = useState('');

    useEffect(() => {
        loadCustomers();
    }, []);

    const loadCustomers = async () => {
        const all = await getAllCustomers();
        setCustomers(all);
    };

    const handleSearch = useCallback(async (text: string) => {
        setSearchQuery(text);
        if (!text.trim()) {
            loadCustomers();
            return;
        }
        const results = await searchCustomers(text.trim());
        setCustomers(results);
    }, []);

    const selectCustomer = (customer: Customer | null) => {
        setSelectedCustomer(customer);
    };

    const handleCreateCustomer = async () => {
        if (!newName.trim()) {
            Alert.alert('Validation', 'Customer name is required');
            return;
        }
        setCreating(true);
        try {
            const id = await createCustomer({ name: newName.trim(), phone: newPhone.trim() || undefined, address: newAddress.trim() || undefined });
            const newCustomer = (await getAllCustomers()).find(c => c.id === id);
            if (newCustomer) {
                selectCustomer(newCustomer);
                setShowCreateForm(false);
                setNewName('');
                setNewPhone('');
                setNewAddress('');
                await loadCustomers();
            }
        } catch {
            Alert.alert('Error', 'Failed to create customer');
        } finally {
            setCreating(false);
        }
    };

    const goToPayment = () => {
        if (items.length === 0) {
            router.back();
            return;
        }
        router.push('/new-order/payment' as any);
    };

    const renderCustomer = ({ item }: { item: Customer }) => {
        const isSelected = selectedCustomer?.id === item.id;
        return (
            <TouchableOpacity
                style={[
                    styles.customerRow,
                    { backgroundColor: colors.cardBackground, borderColor: isSelected ? colors.tint : colors.border },
                    isSelected && { backgroundColor: colors.tint + '08' },
                ]}
                onPress={() => selectCustomer(isSelected ? null : item)}
                activeOpacity={0.7}>
                <View style={[styles.avatar, { backgroundColor: colors.tint + '15' }]}>
                    <MaterialIcons name="person" size={22} color={colors.tint} />
                </View>
                <View style={styles.custInfo}>
                    <Text style={[styles.custName, { color: colors.text }]}>{item.name}</Text>
                    {item.phone && (
                        <Text style={[styles.custPhone, { color: colors.secondaryText }]}>{item.phone}</Text>
                    )}
                    {item.current_balance > 0 && (
                        <Text style={[styles.custBalance, { color: colors.danger }]}>
                            Outstanding: PKR {item.current_balance.toFixed(0)}
                        </Text>
                    )}
                </View>
                {isSelected && <MaterialIcons name="check-circle" size={24} color={colors.tint} />}
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                {/* Header */}
                <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
                        <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Select Customer</Text>
                    <TouchableOpacity onPress={cancelOrder} style={styles.iconBtn}>
                        <MaterialIcons name="close" size={24} color={colors.text} />
                    </TouchableOpacity>
                </View>

                {/* Walk-in option */}
                <TouchableOpacity
                    style={[
                        styles.walkInRow,
                        { backgroundColor: colors.cardBackground, borderColor: !selectedCustomer ? colors.tint : colors.border },
                        !selectedCustomer && { backgroundColor: colors.tint + '08' },
                    ]}
                    onPress={() => selectCustomer(null)}
                    activeOpacity={0.7}>
                    <View style={[styles.avatar, { backgroundColor: colors.secondaryText + '20' }]}>
                        <MaterialIcons name="person-outline" size={22} color={colors.secondaryText} />
                    </View>
                    <View style={styles.custInfo}>
                        <Text style={[styles.custName, { color: colors.text }]}>Walk-in Customer</Text>
                        <Text style={[styles.custPhone, { color: colors.secondaryText }]}>No customer record</Text>
                    </View>
                    {!selectedCustomer && <MaterialIcons name="check-circle" size={24} color={colors.tint} />}
                </TouchableOpacity>

                {/* Search bar */}
                <View style={[styles.searchBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                    <View style={[styles.searchInput, { borderColor: colors.border, backgroundColor: colors.background }]}>
                        <MaterialIcons name="search" size={18} color={colors.secondaryText} />
                        <TextInput
                            style={[styles.searchText, { color: colors.text }]}
                            placeholder="Search by name or phone..."
                            placeholderTextColor={colors.secondaryText}
                            value={searchQuery}
                            onChangeText={handleSearch}
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity onPress={() => handleSearch('')}>
                                <MaterialIcons name="close" size={18} color={colors.secondaryText} />
                            </TouchableOpacity>
                        )}
                    </View>
                    <TouchableOpacity
                        style={[styles.createBtn, { backgroundColor: colors.tint + '15', borderColor: colors.tint }]}
                        onPress={() => setShowCreateForm(true)}>
                        <MaterialIcons name="person-add" size={18} color={colors.tint} />
                        <Text style={[styles.createBtnText, { color: colors.tint }]}>New</Text>
                    </TouchableOpacity>
                </View>

                {/* Create form */}
                {showCreateForm && (
                    <View style={[styles.createForm, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                        <Text style={[styles.createFormTitle, { color: colors.text }]}>New Customer</Text>
                        <TextInput
                            style={[styles.formInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                            placeholder="Full name *"
                            placeholderTextColor={colors.secondaryText}
                            value={newName}
                            onChangeText={setNewName}
                        />
                        <TextInput
                            style={[styles.formInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                            placeholder="Phone number"
                            placeholderTextColor={colors.secondaryText}
                            value={newPhone}
                            onChangeText={setNewPhone}
                            keyboardType="phone-pad"
                        />
                        <TextInput
                            style={[styles.formInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                            placeholder="Address (optional)"
                            placeholderTextColor={colors.secondaryText}
                            value={newAddress}
                            onChangeText={setNewAddress}
                        />
                        <View style={styles.createFormBtns}>
                            <TouchableOpacity
                                style={[styles.cancelBtn, { borderColor: colors.border }]}
                                onPress={() => setShowCreateForm(false)}>
                                <Text style={[styles.cancelBtnText, { color: colors.text }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.saveBtn, { backgroundColor: colors.tint }]}
                                onPress={handleCreateCustomer}
                                disabled={creating}>
                                <Text style={styles.saveBtnText}>{creating ? 'Saving...' : 'Save Customer'}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                {/* Customer list */}
                <FlatList
                    data={customers}
                    renderItem={renderCustomer}
                    keyExtractor={item => item.id}
                    contentContainerStyle={styles.list}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <View style={styles.empty}>
                            <MaterialIcons name="people" size={48} color={colors.secondaryText} />
                            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>
                                {searchQuery ? 'No customers match your search' : 'No customers yet'}
                            </Text>
                        </View>
                    }
                />

                {/* Footer */}
                <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
                    <View style={styles.orderInfo}>
                        <Text style={[styles.orderInfoLabel, { color: colors.secondaryText }]}>
                            Customer: {selectedCustomer?.name ?? 'Walk-in'}
                        </Text>
                        <Text style={[styles.orderTotal, { color: colors.text }]}>
                            PKR {summary.subtotal.toFixed(0)}
                        </Text>
                    </View>
                    <TouchableOpacity
                        style={[styles.nextBtn, { backgroundColor: colors.tint }]}
                        onPress={goToPayment}
                        activeOpacity={0.85}>
                        <Text style={styles.nextBtnText}>Next: Payment</Text>
                        <MaterialIcons name="arrow-forward" size={20} color="#FFF" />
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.md,
        borderBottomWidth: 1,
    },
    iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
    stepLabel: { fontSize: FontSizes.xs, fontWeight: '600' },
    walkInRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderBottomWidth: 2,
        borderWidth: 1.5,
        margin: Spacing.md,
        borderRadius: BorderRadius.md,
        gap: Spacing.sm,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
        gap: Spacing.sm,
    },
    searchInput: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        paddingHorizontal: Spacing.sm,
        height: 40,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
    },
    searchText: { flex: 1, fontSize: FontSizes.sm },
    createBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 10,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
    },
    createBtnText: { fontWeight: '600', fontSize: FontSizes.xs },
    createForm: {
        padding: Spacing.md,
        borderBottomWidth: 1,
        gap: Spacing.sm,
    },
    createFormTitle: { fontSize: FontSizes.md, fontWeight: '700' },
    formInput: {
        borderWidth: 1,
        borderRadius: BorderRadius.sm,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        fontSize: FontSizes.sm,
    },
    createFormBtns: { flexDirection: 'row', gap: Spacing.sm },
    cancelBtn: { flex: 1, borderWidth: 1, borderRadius: BorderRadius.sm, padding: Spacing.sm, alignItems: 'center' },
    cancelBtnText: { fontWeight: '600' },
    saveBtn: { flex: 2, borderRadius: BorderRadius.sm, padding: Spacing.sm, alignItems: 'center' },
    saveBtnText: { color: '#FFF', fontWeight: '700' },
    list: { paddingHorizontal: Spacing.md, paddingBottom: 100 },
    customerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderWidth: 1.5,
        borderRadius: BorderRadius.md,
        marginBottom: Spacing.sm,
        gap: Spacing.sm,
    },
    avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    custInfo: { flex: 1 },
    custName: { fontSize: FontSizes.md, fontWeight: '600' },
    custPhone: { fontSize: FontSizes.xs, marginTop: 2 },
    custBalance: { fontSize: FontSizes.xs, fontWeight: '600', marginTop: 2 },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: Spacing.md,
        paddingBottom: Platform.OS === 'ios' ? Spacing.lg : Spacing.md,
        borderTopWidth: 1,
    },
    orderInfo: { flex: 1 },
    orderInfoLabel: { fontSize: FontSizes.xs },
    orderTotal: { fontSize: FontSizes.lg, fontWeight: '700' },
    nextBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.md,
    },
    nextBtnText: { color: '#FFF', fontWeight: '700', fontSize: FontSizes.md },
    empty: { alignItems: 'center', justifyContent: 'center', padding: Spacing.xxl, gap: Spacing.sm },
    emptyText: { fontSize: FontSizes.md, textAlign: 'center' },
});
