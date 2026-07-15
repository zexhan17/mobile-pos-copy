import { BarcodeScanner } from '@/components/barcode-scanner';
import { AnimatedTabContent } from '@/components/ui/animated-tab-content';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useSidebar } from '@/contexts/sidebar-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useCombinedSwipe } from '@/hooks/use-swipe-navigation';
import {
    createProduct,
    adjustStock,
    deleteProduct,
    getAllCategories,
    getAllProducts,
    getLowStockProducts,
    updateProduct,
} from '@/services/products';
import type { Category, Product } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams } from 'expo-router';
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

export default function InventoryScreen() {
    const { user } = useAuth();
    const { toggle: toggleSidebar } = useSidebar();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [activeTab, setActiveTab] = useState<'all' | 'lowstock'>('all');
    const swipeHandlers = useCombinedSwipe('/(tabs)/inventory', ['all', 'lowstock'] as const, activeTab, setActiveTab);

    // Stock adjustment modal
    const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
    const [adjustDelta, setAdjustDelta] = useState('');
    const [adjustSign, setAdjustSign] = useState<'+' | '-'>('+');
    const [adjustReason, setAdjustReason] = useState<'received' | 'damaged' | 'correction' | 'expired' | 'other'>('received');

    // Jump to low-stock tab if navigated with ?tab=lowstock
    const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
    useEffect(() => {
        if (tabParam === 'lowstock') setActiveTab('lowstock');
    }, [tabParam]);

    // Form state
    const [formName, setFormName] = useState('');
    const [formSku, setFormSku] = useState('');
    const [formBarcode, setFormBarcode] = useState('');
    const [formCategory, setFormCategory] = useState('');
    const [formPurchasePrice, setFormPurchasePrice] = useState('');
    const [formSellingPrice, setFormSellingPrice] = useState('');
    const [formStock, setFormStock] = useState('');
    const [formMinStock, setFormMinStock] = useState('');
    const [formTax, setFormTax] = useState('0');
    const [formUnit, setFormUnit] = useState<'pcs' | 'kg' | 'liter' | 'box'>('pcs');
    const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);

    const loadData = useCallback(async () => {
        const [prods, cats] = await Promise.all([
            activeTab === 'lowstock' ? getLowStockProducts() : getAllProducts(),
            getAllCategories(),
        ]);
        setProducts(prods);
        setCategories(cats);
    }, [activeTab]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await loadData();
        setRefreshing(false);
    }, [loadData]);

    const filteredProducts = searchQuery
        ? products.filter(p =>
            p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase()))
        )
        : products;

    const resetForm = () => {
        setFormName('');
        setFormSku('');
        setFormBarcode('');
        setFormCategory('');
        setFormPurchasePrice('');
        setFormSellingPrice('');
        setFormStock('');
        setFormMinStock('');
        setFormTax('0');
        setFormUnit('pcs');
    };

    const openAdd = () => {
        setEditingProduct(null);
        resetForm();
        setShowAddModal(true);
    };

    const openEdit = (product: Product) => {
        setEditingProduct(product);
        setFormName(product.name);
        setFormSku(product.sku || '');
        setFormBarcode(product.barcode || '');
        setFormCategory(product.category_id || '');
        setFormPurchasePrice(String(product.purchase_price));
        setFormSellingPrice(String(product.selling_price));
        setFormStock(String(product.quantity_in_stock));
        setFormMinStock(String(product.min_stock_level));
        setFormTax(String(product.tax_percent));
        setFormUnit(product.unit_type);
        setShowAddModal(true);
    };

    const handleSave = async () => {
        if (!formName.trim()) {
            Alert.alert('Error', 'Product name is required');
            return;
        }
        if (!formSellingPrice || parseFloat(formSellingPrice) <= 0) {
            Alert.alert('Error', 'Selling price is required');
            return;
        }

        try {
            if (editingProduct) {
                await updateProduct(editingProduct.id, {
                    name: formName.trim(),
                    sku: formSku.trim() || null,
                    barcode: formBarcode.trim() || null,
                    category_id: formCategory || null,
                    purchase_price: parseFloat(formPurchasePrice) || 0,
                    selling_price: parseFloat(formSellingPrice),
                    quantity_in_stock: parseFloat(formStock) || 0,
                    min_stock_level: parseFloat(formMinStock) || 0,
                    tax_percent: parseFloat(formTax) || 0,
                    unit_type: formUnit,
                });
            } else {
                await createProduct({
                    name: formName.trim(),
                    sku: formSku.trim() || null,
                    barcode: formBarcode.trim() || null,
                    category_id: formCategory || null,
                    purchase_price: parseFloat(formPurchasePrice) || 0,
                    selling_price: parseFloat(formSellingPrice),
                    quantity_in_stock: parseFloat(formStock) || 0,
                    min_stock_level: parseFloat(formMinStock) || 0,
                    tax_percent: parseFloat(formTax) || 0,
                    unit_type: formUnit,
                    image_uri: null,
                });
            }
            setShowAddModal(false);
            resetForm();
            loadData();
        } catch (e) {
            Alert.alert('Error', 'Failed to save product');
            console.error(e);
        }
    };

    const handleDelete = (product: Product) => {
        Alert.alert('Delete Product', `Are you sure you want to delete "${product.name}"?`, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete',
                style: 'destructive',
                onPress: async () => {
                    await deleteProduct(product.id);
                    loadData();
                },
            },
        ]);
    };

    const openAdjust = (product: Product) => {
        setAdjustProduct(product);
        setAdjustDelta('');
        setAdjustSign('+');
        setAdjustReason('received');
    };

    const handleAdjust = async () => {
        if (!adjustProduct) return;
        const qty = parseFloat(adjustDelta);
        if (!qty || qty <= 0) {
            Alert.alert('Invalid', 'Enter a valid quantity.');
            return;
        }
        const delta = adjustSign === '+' ? qty : -qty;
        await adjustStock(adjustProduct.id, delta);
        setAdjustProduct(null);
        setAdjustDelta('');
        loadData();
    };

    const renderProduct = ({ item }: { item: Product }) => {
        const isLow = item.quantity_in_stock <= item.min_stock_level;
        const isOut = item.quantity_in_stock <= 0;

        return (
            <TouchableOpacity
                style={[styles.productRow, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
                onPress={() => openEdit(item)}
                activeOpacity={0.7}>
                <View style={styles.productRowLeft}>
                    <View style={[styles.productIcon, { backgroundColor: colors.tint + '15' }]}>
                        <MaterialIcons name="inventory-2" size={22} color={colors.tint} />
                    </View>
                    <View style={styles.productRowInfo}>
                        <Text style={[styles.productRowName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
                        <Text style={[styles.productRowSku, { color: colors.secondaryText }]}>
                            {item.sku || 'No SKU'} • {item.unit_type}
                        </Text>
                    </View>
                </View>
                <View style={styles.productRowRight}>
                    <Text style={[styles.productRowPrice, { color: colors.text }]}>PKR {item.selling_price.toFixed(0)}</Text>
                    <View style={styles.stockBadge}>
                        {isOut ? (
                            <Badge text="Out of Stock" variant="danger" />
                        ) : isLow ? (
                            <Badge text={`${item.quantity_in_stock} left`} variant="warning" />
                        ) : (
                            <Text style={[styles.stockCount, { color: colors.success }]}>{item.quantity_in_stock} in stock</Text>
                        )}
                    </View>
                </View>
                <TouchableOpacity onPress={() => openAdjust(item)} style={styles.adjustBtn} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                    <MaterialIcons name="tune" size={20} color={colors.tint} />
                </TouchableOpacity>
                {user?.role === 'owner' && (
                    <TouchableOpacity onPress={() => handleDelete(item)} style={styles.deleteBtn}>
                        <MaterialIcons name="delete-outline" size={22} color={colors.danger} />
                    </TouchableOpacity>
                )}
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} {...swipeHandlers}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={toggleSidebar} style={styles.menuBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <MaterialIcons name="menu" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Inventory</Text>
                <Button title="Add Product" onPress={openAdd} size="sm" icon={<MaterialIcons name="add" size={18} color="#FFF" />} />
            </View>

            {/* Tabs */}
            <View style={[styles.tabs, { backgroundColor: colors.surface }]}>
                {(['all', 'lowstock'] as const).map(tab => (
                    <TouchableOpacity
                        key={tab}
                        style={[styles.tab, activeTab === tab && { borderBottomColor: colors.tint, borderBottomWidth: 2 }]}
                        onPress={() => setActiveTab(tab)}>
                        <Text style={[styles.tabText, { color: activeTab === tab ? colors.tint : colors.secondaryText }]}>
                            {tab === 'all' ? `All (${products.length})` : 'Low Stock'}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <AnimatedTabContent activeKey={activeTab}>
                {/* Search */}
                <View style={[styles.searchBar, { backgroundColor: colors.surface }]}>
                    <MaterialIcons name="search" size={22} color={colors.secondaryText} />
                    <TextInput
                        style={[styles.searchInput, { color: colors.text }]}
                        placeholder="Search products..."
                        placeholderTextColor={colors.secondaryText}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                </View>

                {/* Product List */}
                <FlatList
                    data={filteredProducts}
                    renderItem={renderProduct}
                    keyExtractor={item => item.id}
                    contentContainerStyle={styles.list}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                    ListEmptyComponent={
                        <View style={styles.empty}>
                            <MaterialIcons name="inventory" size={48} color={colors.secondaryText} />
                            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>No products found</Text>
                        </View>
                    }
                />
            </AnimatedTabContent>

            {/* Add/Edit Product Modal */}
            <Modal visible={showAddModal} animationType="slide" presentationStyle="pageSheet">
                <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                    <View style={[styles.modalHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                        <TouchableOpacity onPress={() => setShowAddModal(false)}>
                            <MaterialIcons name="close" size={28} color={colors.text} />
                        </TouchableOpacity>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>
                            {editingProduct ? 'Edit Product' : 'Add Product'}
                        </Text>
                        <View style={{ width: 28 }} />
                    </View>
                    <ScrollView contentContainerStyle={styles.form}>
                        <Input label="Product Name *" value={formName} onChangeText={setFormName} placeholder="e.g. Rice 5kg" />
                        <Input label="SKU" value={formSku} onChangeText={setFormSku} placeholder="SKU-001" />

                        <View style={styles.row}>
                            <View style={{ flex: 1 }}>
                                <Input label="Barcode" value={formBarcode} onChangeText={setFormBarcode} placeholder="Barcode" />
                            </View>
                            <TouchableOpacity
                                style={{ paddingTop: 32 }}
                                onPress={() => setShowBarcodeScanner(true)}>
                                <MaterialIcons name="qr-code-scanner" size={28} color={colors.tint} />
                            </TouchableOpacity>
                        </View>

                        {/* Category picker */}
                        <Text style={[styles.fieldLabel, { color: colors.secondaryText }]}>Category</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                            {categories.map(cat => (
                                <TouchableOpacity
                                    key={cat.id}
                                    style={[
                                        styles.chip,
                                        { borderColor: formCategory === cat.id ? colors.tint : colors.border },
                                        formCategory === cat.id && { backgroundColor: colors.tint + '15' },
                                    ]}
                                    onPress={() => setFormCategory(formCategory === cat.id ? '' : cat.id)}>
                                    <Text style={{ color: formCategory === cat.id ? colors.tint : colors.secondaryText, fontSize: FontSizes.sm }}>
                                        {cat.name}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <View style={styles.row}>
                            <View style={{ flex: 1 }}>
                                <Input label="Purchase Price" value={formPurchasePrice} onChangeText={setFormPurchasePrice} keyboardType="numeric" placeholder="0" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Input label="Selling Price *" value={formSellingPrice} onChangeText={setFormSellingPrice} keyboardType="numeric" placeholder="0" />
                            </View>
                        </View>

                        <View style={styles.row}>
                            <View style={{ flex: 1 }}>
                                <Input label="Current Stock" value={formStock} onChangeText={setFormStock} keyboardType="numeric" placeholder="0" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Input label="Min Stock Level" value={formMinStock} onChangeText={setFormMinStock} keyboardType="numeric" placeholder="0" />
                            </View>
                        </View>

                        <View style={styles.row}>
                            <View style={{ flex: 1 }}>
                                <Input label="Tax %" value={formTax} onChangeText={setFormTax} keyboardType="numeric" placeholder="0" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.fieldLabel, { color: colors.secondaryText }]}>Unit Type</Text>
                                <View style={styles.unitRow}>
                                    {(['pcs', 'kg', 'liter', 'box'] as const).map(unit => (
                                        <TouchableOpacity
                                            key={unit}
                                            style={[
                                                styles.unitChip,
                                                { borderColor: formUnit === unit ? colors.tint : colors.border },
                                                formUnit === unit && { backgroundColor: colors.tint + '15' },
                                            ]}
                                            onPress={() => setFormUnit(unit)}>
                                            <Text style={{ color: formUnit === unit ? colors.tint : colors.secondaryText, fontSize: FontSizes.xs }}>
                                                {unit}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        </View>

                        <View style={{ height: Spacing.lg }} />
                        <Button title={editingProduct ? 'Update Product' : 'Add Product'} onPress={handleSave} fullWidth size="lg" />
                        <View style={{ height: Spacing.xxl }} />
                    </ScrollView>
                </SafeAreaView>
            </Modal>

            <BarcodeScanner
                visible={showBarcodeScanner}
                onClose={() => setShowBarcodeScanner(false)}
                onScanned={(barcode) => {
                    setFormBarcode(barcode);
                    setShowBarcodeScanner(false);
                }}
            />

            {/* Stock Adjustment Modal */}
            <Modal visible={!!adjustProduct} transparent animationType="fade" onRequestClose={() => setAdjustProduct(null)}>
                <View style={styles.adjustOverlay}>
                    <View style={[styles.adjustBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.adjustTitle, { color: colors.text }]}>Adjust Stock</Text>
                        <Text style={[styles.adjustProductName, { color: colors.secondaryText }]} numberOfLines={1}>{adjustProduct?.name}</Text>
                        <Text style={[styles.adjustCurrent, { color: colors.text }]}>
                            Current: <Text style={{ color: colors.tint, fontWeight: '700' }}>{adjustProduct?.quantity_in_stock} {adjustProduct?.unit_type}</Text>
                        </Text>

                        {/* +/- sign toggle */}
                        <View style={styles.signRow}>
                            {(['+', '-'] as const).map(s => (
                                <TouchableOpacity
                                    key={s}
                                    style={[styles.signBtn, {
                                        backgroundColor: adjustSign === s ? (s === '+' ? colors.success + '20' : colors.danger + '20') : 'transparent',
                                        borderColor: adjustSign === s ? (s === '+' ? colors.success : colors.danger) : colors.border,
                                    }]}
                                    onPress={() => setAdjustSign(s)}>
                                    <Text style={{ fontSize: 22, fontWeight: '700', color: adjustSign === s ? (s === '+' ? colors.success : colors.danger) : colors.secondaryText }}>{s}</Text>
                                    <Text style={{ fontSize: FontSizes.xs, color: adjustSign === s ? (s === '+' ? colors.success : colors.danger) : colors.secondaryText }}>
                                        {s === '+' ? 'Add' : 'Remove'}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <TextInput
                            style={[styles.adjustInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                            placeholder="Quantity"
                            placeholderTextColor={colors.secondaryText}
                            keyboardType="numeric"
                            value={adjustDelta}
                            onChangeText={setAdjustDelta}
                            autoFocus
                        />

                        {/* Reason chips */}
                        <Text style={[styles.adjustLabel, { color: colors.secondaryText }]}>Reason</Text>
                        <View style={styles.reasonRow}>
                            {(['received', 'damaged', 'correction', 'expired', 'other'] as const).map(r => (
                                <TouchableOpacity
                                    key={r}
                                    style={[styles.reasonChip, {
                                        backgroundColor: adjustReason === r ? colors.tint + '15' : 'transparent',
                                        borderColor: adjustReason === r ? colors.tint : colors.border,
                                    }]}
                                    onPress={() => setAdjustReason(r)}>
                                    <Text style={{ fontSize: 11, fontWeight: '600', color: adjustReason === r ? colors.tint : colors.secondaryText, textTransform: 'capitalize' }}>{r}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <View style={styles.adjustActions}>
                            <TouchableOpacity style={[styles.adjustActionBtn, { borderColor: colors.border }]} onPress={() => setAdjustProduct(null)}>
                                <Text style={{ color: colors.secondaryText, fontWeight: '700' }}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.adjustActionBtn, { backgroundColor: colors.tint, borderColor: colors.tint }]} onPress={handleAdjust}>
                                <Text style={{ color: '#FFF', fontWeight: '700' }}>Save</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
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
        paddingHorizontal: Spacing.md,
    },
    tab: {
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.md,
        marginRight: Spacing.md,
    },
    tabText: { fontSize: FontSizes.sm, fontWeight: '600' },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        margin: Spacing.md,
        paddingHorizontal: Spacing.md,
        height: 44,
        borderRadius: BorderRadius.md,
        gap: Spacing.sm,
    },
    searchInput: { flex: 1, fontSize: FontSizes.md },
    list: { padding: Spacing.md, paddingBottom: Spacing.xxl },
    productRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        marginBottom: Spacing.sm,
    },
    productRowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
    productIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    productRowInfo: { marginLeft: Spacing.sm, flex: 1 },
    productRowName: { fontSize: FontSizes.sm, fontWeight: '600' },
    productRowSku: { fontSize: FontSizes.xs },
    productRowRight: { alignItems: 'flex-end', marginRight: Spacing.sm },
    productRowPrice: { fontSize: FontSizes.sm, fontWeight: '700' },
    stockBadge: { marginTop: 2 },
    stockCount: { fontSize: FontSizes.xs, fontWeight: '500' },
    deleteBtn: { padding: Spacing.xs },
    adjustBtn: { padding: Spacing.xs, marginRight: 2 },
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
    row: { flexDirection: 'row', gap: Spacing.md },
    fieldLabel: { fontSize: FontSizes.sm, fontWeight: '500', marginBottom: Spacing.xs },
    chipScroll: { marginBottom: Spacing.md },
    chip: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.full,
        borderWidth: 1,
        marginRight: Spacing.sm,
    },
    unitRow: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.md },
    unitChip: {
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.xs,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
    },
    // Stock adjustment modal
    adjustOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: Spacing.lg,
    },
    adjustBox: {
        width: '100%',
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        padding: Spacing.lg,
        gap: Spacing.sm,
    },
    adjustTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
    adjustProductName: { fontSize: FontSizes.sm },
    adjustCurrent: { fontSize: FontSizes.sm },
    signRow: { flexDirection: 'row', gap: Spacing.sm },
    signBtn: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.md,
        borderWidth: 1.5,
        gap: 2,
    },
    adjustInput: {
        height: 48,
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.md,
        fontSize: FontSizes.lg,
        fontWeight: '600',
    },
    adjustLabel: { fontSize: FontSizes.xs, fontWeight: '600', textTransform: 'uppercase' },
    reasonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
    reasonChip: {
        paddingHorizontal: Spacing.sm,
        paddingVertical: 5,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
    },
    adjustActions: { flexDirection: 'row', gap: Spacing.sm, justifyContent: 'flex-end', marginTop: Spacing.xs },
    adjustActionBtn: {
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
