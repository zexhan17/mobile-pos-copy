import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getAllSuppliers } from '@/services/ledger';
import { createPurchase } from '@/services/purchases';
import { getAllProducts } from '@/services/products';
import type { Product, Supplier } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    FlatList,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface PurchaseLine {
    product: Product;
    quantity: string;
    unitPrice: string;
    taxPercent: string;
}

const PAYMENT_STATUS = [
    { value: 'paid', label: 'Paid' },
    { value: 'unpaid', label: 'Unpaid' },
    { value: 'partial', label: 'Partial' },
] as const;

export default function NewPurchaseScreen() {
    const router = useRouter();
    const { user } = useAuth();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [suppliers, setSuppliers] = useState<Supplier[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
    const [lines, setLines] = useState<PurchaseLine[]>([]);
    const [paymentStatus, setPaymentStatus] = useState<'paid' | 'unpaid' | 'partial'>('paid');
    const [paidAmount, setPaidAmount] = useState('');
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);

    // Modals
    const [showSupplierPicker, setShowSupplierPicker] = useState(false);
    const [showProductPicker, setShowProductPicker] = useState(false);
    const [productSearch, setProductSearch] = useState('');

    useEffect(() => {
        Promise.all([getAllSuppliers(), getAllProducts()]).then(([s, p]) => {
            setSuppliers(s);
            setProducts(p);
        });
    }, []);

    const filteredProducts = products.filter(p =>
        p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
        (p.sku ?? '').toLowerCase().includes(productSearch.toLowerCase())
    );

    const addProduct = (product: Product) => {
        if (lines.some(l => l.product.id === product.id)) return;
        setLines(prev => [...prev, {
            product,
            quantity: '1',
            unitPrice: product.purchase_price.toFixed(2),
            taxPercent: '0',
        }]);
        setShowProductPicker(false);
    };

    const removeLine = (productId: string) => {
        setLines(prev => prev.filter(l => l.product.id !== productId));
    };

    const updateLine = (productId: string, field: keyof Omit<PurchaseLine, 'product'>, value: string) => {
        setLines(prev => prev.map(l => l.product.id === productId ? { ...l, [field]: value } : l));
    };

    const grandTotal = lines.reduce((sum, l) => {
        const qty = parseFloat(l.quantity) || 0;
        const price = parseFloat(l.unitPrice) || 0;
        const tax = parseFloat(l.taxPercent) || 0;
        return sum + qty * price * (1 + tax / 100);
    }, 0);

    const handleSave = async () => {
        if (lines.length === 0) {
            Alert.alert('No Items', 'Add at least one product to the purchase.');
            return;
        }
        for (const l of lines) {
            if (!parseFloat(l.quantity) || !parseFloat(l.unitPrice)) {
                Alert.alert('Invalid Data', `Check quantity/price for "${l.product.name}".`);
                return;
            }
        }
        const paid = parseFloat(paidAmount) || (paymentStatus === 'paid' ? grandTotal : 0);

        setSaving(true);
        try {
            await createPurchase({
                supplierId: selectedSupplier?.id ?? null,
                userId: user!.id,
                items: lines.map(l => ({
                    productId: l.product.id,
                    productName: l.product.name,
                    quantity: parseFloat(l.quantity),
                    unitPrice: parseFloat(l.unitPrice),
                    taxPercent: parseFloat(l.taxPercent) || 0,
                })),
                paidAmount: paid,
                paymentStatus,
                notes: notes.trim() || undefined,
            });
            Alert.alert('Saved', 'Purchase recorded and stock updated.', [
                { text: 'OK', onPress: () => router.back() },
            ]);
        } catch {
            Alert.alert('Error', 'Failed to save purchase.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
                    <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>New Purchase</Text>
                <TouchableOpacity onPress={handleSave} disabled={saving} style={[styles.saveBtn, { backgroundColor: saving ? colors.border : colors.tint }]}>
                    <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save'}</Text>
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                {/* Supplier */}
                <Text style={[styles.label, { color: colors.secondaryText }]}>Supplier (optional)</Text>
                <TouchableOpacity
                    style={[styles.selectBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
                    onPress={() => setShowSupplierPicker(true)}>
                    <Text style={{ color: selectedSupplier ? colors.text : colors.secondaryText }}>
                        {selectedSupplier?.name ?? 'Select supplier...'}
                    </Text>
                    <MaterialIcons name="expand-more" size={20} color={colors.secondaryText} />
                </TouchableOpacity>

                {/* Products */}
                <View style={styles.sectionRow}>
                    <Text style={[styles.label, { color: colors.secondaryText }]}>Items</Text>
                    <TouchableOpacity
                        style={[styles.addLineBtn, { backgroundColor: colors.tint + '15', borderColor: colors.tint }]}
                        onPress={() => setShowProductPicker(true)}>
                        <MaterialIcons name="add" size={16} color={colors.tint} />
                        <Text style={[styles.addLineBtnText, { color: colors.tint }]}>Add Item</Text>
                    </TouchableOpacity>
                </View>

                {lines.length === 0 ? (
                    <View style={[styles.emptyItems, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.emptyText, { color: colors.secondaryText }]}>No items added</Text>
                    </View>
                ) : (
                    lines.map(line => (
                        <View key={line.product.id} style={[styles.lineCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                            <View style={styles.lineHeader}>
                                <Text style={[styles.lineName, { color: colors.text }]} numberOfLines={1}>{line.product.name}</Text>
                                <TouchableOpacity onPress={() => removeLine(line.product.id)}>
                                    <MaterialIcons name="close" size={18} color={colors.danger} />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.lineFields}>
                                <View style={styles.lineField}>
                                    <Text style={[styles.lineFieldLabel, { color: colors.secondaryText }]}>Qty</Text>
                                    <TextInput
                                        style={[styles.lineFieldInput, { borderColor: colors.border, color: colors.text }]}
                                        keyboardType="numeric"
                                        value={line.quantity}
                                        onChangeText={v => updateLine(line.product.id, 'quantity', v)}
                                    />
                                </View>
                                <View style={styles.lineField}>
                                    <Text style={[styles.lineFieldLabel, { color: colors.secondaryText }]}>Unit Price</Text>
                                    <TextInput
                                        style={[styles.lineFieldInput, { borderColor: colors.border, color: colors.text }]}
                                        keyboardType="numeric"
                                        value={line.unitPrice}
                                        onChangeText={v => updateLine(line.product.id, 'unitPrice', v)}
                                    />
                                </View>
                                <View style={styles.lineField}>
                                    <Text style={[styles.lineFieldLabel, { color: colors.secondaryText }]}>Tax %</Text>
                                    <TextInput
                                        style={[styles.lineFieldInput, { borderColor: colors.border, color: colors.text }]}
                                        keyboardType="numeric"
                                        value={line.taxPercent}
                                        onChangeText={v => updateLine(line.product.id, 'taxPercent', v)}
                                    />
                                </View>
                            </View>
                            <Text style={[styles.lineTotal, { color: colors.tint }]}>
                                PKR {((parseFloat(line.quantity) || 0) * (parseFloat(line.unitPrice) || 0) * (1 + (parseFloat(line.taxPercent) || 0) / 100)).toFixed(0)}
                            </Text>
                        </View>
                    ))
                )}

                {/* Grand Total */}
                {lines.length > 0 && (
                    <View style={[styles.totalRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.totalLabel, { color: colors.text }]}>Grand Total</Text>
                        <Text style={[styles.totalValue, { color: colors.tint }]}>PKR {grandTotal.toFixed(0)}</Text>
                    </View>
                )}

                {/* Payment Status */}
                <Text style={[styles.label, { color: colors.secondaryText }]}>Payment Status</Text>
                <View style={styles.payStatusRow}>
                    {PAYMENT_STATUS.map(opt => (
                        <TouchableOpacity
                            key={opt.value}
                            style={[styles.payStatusChip, {
                                backgroundColor: paymentStatus === opt.value ? colors.tint + '15' : colors.surface,
                                borderColor: paymentStatus === opt.value ? colors.tint : colors.border,
                            }]}
                            onPress={() => {
                                setPaymentStatus(opt.value);
                                if (opt.value === 'paid') setPaidAmount(grandTotal.toFixed(0));
                                else if (opt.value === 'unpaid') setPaidAmount('0');
                            }}>
                            <Text style={{ color: paymentStatus === opt.value ? colors.tint : colors.text, fontWeight: '600' }}>
                                {opt.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {(paymentStatus === 'partial') && (
                    <>
                        <Text style={[styles.label, { color: colors.secondaryText }]}>Amount Paid</Text>
                        <TextInput
                            style={[styles.textInput, { borderColor: colors.border, backgroundColor: colors.surface, color: colors.text }]}
                            keyboardType="numeric"
                            placeholder={`Max: PKR ${grandTotal.toFixed(0)}`}
                            placeholderTextColor={colors.secondaryText}
                            value={paidAmount}
                            onChangeText={setPaidAmount}
                        />
                    </>
                )}

                {/* Notes */}
                <Text style={[styles.label, { color: colors.secondaryText }]}>Notes (optional)</Text>
                <TextInput
                    style={[styles.textInput, styles.textArea, { borderColor: colors.border, backgroundColor: colors.surface, color: colors.text }]}
                    placeholder="Supplier note, invoice #, etc."
                    placeholderTextColor={colors.secondaryText}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                />

                <View style={{ height: 40 }} />
            </ScrollView>

            {/* Supplier Picker Modal */}
            <Modal visible={showSupplierPicker} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowSupplierPicker(false)}>
                <SafeAreaView style={[styles.pickerContainer, { backgroundColor: colors.background }]}>
                    <View style={[styles.pickerHeader, { borderBottomColor: colors.border }]}>
                        <Text style={[styles.pickerTitle, { color: colors.text }]}>Select Supplier</Text>
                        <TouchableOpacity onPress={() => setShowSupplierPicker(false)}>
                            <MaterialIcons name="close" size={24} color={colors.text} />
                        </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                        style={[styles.pickerItem, { borderBottomColor: colors.border }]}
                        onPress={() => { setSelectedSupplier(null); setShowSupplierPicker(false); }}>
                        <Text style={{ color: colors.secondaryText }}>No Supplier</Text>
                    </TouchableOpacity>
                    <FlatList
                        data={suppliers}
                        keyExtractor={s => s.id}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={[styles.pickerItem, { borderBottomColor: colors.border }]}
                                onPress={() => { setSelectedSupplier(item); setShowSupplierPicker(false); }}>
                                <Text style={{ color: colors.text, fontWeight: '600' }}>{item.name}</Text>
                                {item.phone ? <Text style={{ color: colors.secondaryText }}>{item.phone}</Text> : null}
                            </TouchableOpacity>
                        )}
                    />
                </SafeAreaView>
            </Modal>

            {/* Product Picker Modal */}
            <Modal visible={showProductPicker} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowProductPicker(false)}>
                <SafeAreaView style={[styles.pickerContainer, { backgroundColor: colors.background }]}>
                    <View style={[styles.pickerHeader, { borderBottomColor: colors.border }]}>
                        <Text style={[styles.pickerTitle, { color: colors.text }]}>Add Product</Text>
                        <TouchableOpacity onPress={() => setShowProductPicker(false)}>
                            <MaterialIcons name="close" size={24} color={colors.text} />
                        </TouchableOpacity>
                    </View>
                    <View style={[styles.searchBox, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                        <MaterialIcons name="search" size={18} color={colors.secondaryText} />
                        <TextInput
                            style={[styles.searchBoxInput, { color: colors.text }]}
                            placeholder="Search products..."
                            placeholderTextColor={colors.secondaryText}
                            value={productSearch}
                            onChangeText={setProductSearch}
                        />
                    </View>
                    <FlatList
                        data={filteredProducts}
                        keyExtractor={p => p.id}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={[styles.pickerItem, { borderBottomColor: colors.border, opacity: lines.some(l => l.product.id === item.id) ? 0.4 : 1 }]}
                                onPress={() => addProduct(item)}>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: colors.text, fontWeight: '600' }}>{item.name}</Text>
                                    <Text style={{ color: colors.secondaryText, fontSize: FontSizes.xs }}>
                                        Stock: {item.quantity_in_stock} · Buy: PKR {item.purchase_price.toFixed(0)}
                                    </Text>
                                </View>
                                <MaterialIcons name="add-circle" size={24} color={colors.tint} />
                            </TouchableOpacity>
                        )}
                        ListEmptyComponent={<Text style={[styles.emptyText, { color: colors.secondaryText, textAlign: 'center', padding: Spacing.xl }]}>No products found</Text>}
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
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
        gap: Spacing.sm,
    },
    iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { flex: 1, fontSize: FontSizes.md, fontWeight: '700' },
    saveBtn: { paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: BorderRadius.sm },
    saveBtnText: { color: '#FFF', fontWeight: '700', fontSize: FontSizes.sm },
    content: { padding: Spacing.md, gap: Spacing.xs },
    label: { fontSize: FontSizes.xs, fontWeight: '700', textTransform: 'uppercase', marginTop: Spacing.md, marginBottom: Spacing.xs },
    selectBtn: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
    },
    sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.md },
    addLineBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 6,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
    },
    addLineBtnText: { fontSize: FontSizes.xs, fontWeight: '700' },
    emptyItems: {
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        padding: Spacing.lg,
        alignItems: 'center',
        marginTop: Spacing.xs,
    },
    emptyText: { fontSize: FontSizes.sm },
    lineCard: {
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        padding: Spacing.sm,
        marginTop: Spacing.xs,
        gap: 6,
    },
    lineHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    lineName: { flex: 1, fontSize: FontSizes.sm, fontWeight: '600' },
    lineFields: { flexDirection: 'row', gap: Spacing.sm },
    lineField: { flex: 1 },
    lineFieldLabel: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase', marginBottom: 2 },
    lineFieldInput: {
        borderWidth: 1,
        borderRadius: BorderRadius.sm,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 4,
        fontSize: FontSizes.sm,
        textAlign: 'center',
    },
    lineTotal: { fontSize: FontSizes.sm, fontWeight: '700', textAlign: 'right' },
    totalRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        padding: Spacing.md,
        marginTop: Spacing.sm,
    },
    totalLabel: { fontSize: FontSizes.md, fontWeight: '700' },
    totalValue: { fontSize: FontSizes.lg, fontWeight: '700' },
    payStatusRow: { flexDirection: 'row', gap: Spacing.sm },
    payStatusChip: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
    },
    textInput: {
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        fontSize: FontSizes.md,
    },
    textArea: { minHeight: 70, textAlignVertical: 'top' },
    pickerContainer: { flex: 1 },
    pickerHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: Spacing.md,
        borderBottomWidth: 1,
    },
    pickerTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
    pickerItem: {
        padding: Spacing.md,
        borderBottomWidth: 1,
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        margin: Spacing.sm,
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.xs,
        borderWidth: 1,
        borderRadius: BorderRadius.md,
    },
    searchBoxInput: { flex: 1, fontSize: FontSizes.sm },
});
