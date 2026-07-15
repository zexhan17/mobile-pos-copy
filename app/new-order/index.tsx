import { Badge } from '@/components/ui/badge';
import { InlineBarcodeScanner } from '@/components/inline-barcode-scanner';
import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useCart } from '@/contexts/cart-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { holdOrder } from '@/services/held-orders';
import { getPinnedProducts, pinProduct, unpinProduct } from '@/services/pinned-products';
import { getProductByBarcode, searchProducts, getAllProducts } from '@/services/products';
import type { Product } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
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

export default function NewOrderItemsScreen() {
    const router = useRouter();
    const { user } = useAuth();
    const { items, summary, orderTaxes, orderDiscounts, selectedCustomer, addItem, updateQuantity, setItemDiscount, clearCart } = useCart();

    const cancelOrder = () => {
        clearCart();
        router.replace('/(tabs)/' as any);
    };
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [products, setProducts] = useState<Product[]>([]);
    const [pinnedProducts, setPinnedProducts] = useState<Product[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [inputMode, setInputMode] = useState<'camera' | 'search'>('search');
    const [showCart, setShowCart] = useState(false);

    // Hold Order modal
    const [showHoldModal, setShowHoldModal] = useState(false);
    const [holdLabel, setHoldLabel] = useState('');

    // Per-item discount modal
    const [discountProduct, setDiscountProduct] = useState<Product | null>(null);
    const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
    const [discountValue, setDiscountValue] = useState('');

    useEffect(() => {
        clearCart();
        loadProducts();
        if (user) loadPinned();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const loadProducts = async () => {
        const prods = await getAllProducts();
        setProducts(prods);
    };

    const loadPinned = async () => {
        if (!user) return;
        const pinned = await getPinnedProducts(user.id);
        setPinnedProducts(pinned);
    };

    const handleBarcodeScan = useCallback(async (barcode: string) => {
        setInputMode('search');
        const product = await getProductByBarcode(barcode);
        if (product) {
            addItem(product);
        } else {
            const results = await searchProducts(barcode);
            setProducts(results);
            setSearchQuery(barcode);
            if (results.length === 0) {
                Alert.alert('Not Found', `No product found for: ${barcode}`);
            }
        }
    }, [addItem]);

    const handleSearch = useCallback(async (text: string) => {
        setSearchQuery(text);
        if (!text.trim()) {
            loadProducts();
            return;
        }
        const results = await searchProducts(text.trim());
        setProducts(results);
    }, []);

    const handleTogglePin = async (product: Product) => {
        if (!user) return;
        const currentlyPinned = pinnedProducts.some(p => p.id === product.id);
        if (currentlyPinned) {
            await unpinProduct(product.id, user.id);
        } else {
            await pinProduct(product.id, user.id);
        }
        await loadPinned();
    };

    const handleHoldOrder = () => {
        if (!user || items.length === 0) return;
        setHoldLabel('');
        setShowHoldModal(true);
    };

    const confirmHold = async () => {
        if (!user || items.length === 0) return;
        try {
            await holdOrder({
                label: holdLabel.trim() || null,
                customer: selectedCustomer ?? null,
                items,
                orderTaxes,
                orderDiscounts,
                subtotal: summary.subtotal,
                grandTotal: summary.grand_total,
                userId: user.id,
            });
            setShowHoldModal(false);
            clearCart();
            router.replace('/(tabs)/' as any);
        } catch {
            Alert.alert('Error', 'Failed to hold order.');
        }
    };

    const openDiscountModal = (product: Product) => {
        const existing = items.find(i => i.product.id === product.id);
        if (!existing) return;
        setDiscountProduct(product);
        setDiscountType(existing.discount_percent > 0 ? 'percent' : 'fixed');
        setDiscountValue(existing.discount_percent > 0 ? String(existing.discount_percent) : existing.discount_amount > 0 ? String(existing.discount_amount) : '');
    };

    const applyItemDiscount = () => {
        if (!discountProduct) return;
        const val = parseFloat(discountValue) || 0;
        if (discountType === 'percent') {
            const capped = Math.min(val, 100);
            const price = discountProduct.selling_price;
            setItemDiscount(discountProduct.id, parseFloat(((price * capped) / 100).toFixed(2)), capped);
        } else {
            const capped = Math.min(val, discountProduct.selling_price);
            setItemDiscount(discountProduct.id, capped, parseFloat(((capped / discountProduct.selling_price) * 100).toFixed(2)));
        }
        setDiscountProduct(null);
        setDiscountValue('');
    };

    const renderProduct = ({ item }: { item: Product }) => {
        const isOutOfStock = item.quantity_in_stock <= 0;
        const isLow = item.quantity_in_stock > 0 && item.quantity_in_stock <= item.min_stock_level;
        const cartItem = items.find(i => i.product.id === item.id);

        return (
            <TouchableOpacity
                style={[styles.productCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
                onPress={() => !isOutOfStock && addItem(item)}
                disabled={isOutOfStock}
                activeOpacity={0.7}>
                <View style={styles.productInfo}>
                    <Text style={[styles.productName, { color: colors.text }]} numberOfLines={2}>
                        {item.name}
                    </Text>
                    <Text style={[styles.productPrice, { color: colors.tint }]}>
                        PKR {item.selling_price.toFixed(0)}
                    </Text>
                    <View style={styles.productMeta}>
                        <Text style={[styles.stockText, { color: isLow ? colors.warning : colors.secondaryText }]}>
                            {item.quantity_in_stock} {item.unit_type}
                        </Text>
                        {isLow && <Badge text="Low" variant="warning" />}
                        {isOutOfStock && <Badge text="Out" variant="danger" />}
                    </View>
                </View>
                {cartItem ? (
                    <View style={styles.qtyControl}>
                        <TouchableOpacity onPress={() => openDiscountModal(item)} style={styles.qtyBtn}>
                            <MaterialIcons name="percent" size={15} color={cartItem.discount_amount > 0 ? colors.success : colors.secondaryText} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => updateQuantity(item.id, cartItem.quantity - 1)} style={styles.qtyBtn}>
                            <MaterialIcons name="remove" size={18} color={colors.danger} />
                        </TouchableOpacity>
                        <Text style={[styles.qtyText, { color: colors.text }]}>{cartItem.quantity}</Text>
                        <TouchableOpacity onPress={() => addItem(item)} style={styles.qtyBtn}>
                            <MaterialIcons name="add" size={18} color={colors.success} />
                        </TouchableOpacity>
                    </View>
                ) : (
                    <View style={[styles.addBtn, { backgroundColor: isOutOfStock ? colors.border : colors.tint }]}>
                        <MaterialIcons name="add" size={20} color="#FFF" />
                    </View>
                )}
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={cancelOrder} style={styles.iconBtn}>
                    <MaterialIcons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>New Order</Text>
                <Text style={[styles.stepLabel, { color: colors.secondaryText }]}>Step 1/3</Text>
            </View>

            {/* Pinned Products */}
            {pinnedProducts.length > 0 && (
                <View style={[styles.pinnedSection, { borderBottomColor: colors.border }]}>
                    <Text style={[styles.pinnedLabel, { color: colors.secondaryText }]}>Pinned</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pinnedScroll}>
                        {pinnedProducts.map(prod => {
                            const isOos = prod.quantity_in_stock <= 0;
                            return (
                                <TouchableOpacity
                                    key={prod.id}
                                    style={[styles.pinnedChip, { backgroundColor: colors.surface, borderColor: isOos ? colors.border : colors.tint + '40' }]}
                                    onPress={() => !isOos && addItem(prod)}
                                    onLongPress={() => handleTogglePin(prod)}
                                    disabled={isOos}
                                    activeOpacity={0.7}>
                                    <Text style={[styles.pinnedChipName, { color: isOos ? colors.secondaryText : colors.text }]} numberOfLines={1}>{prod.name}</Text>
                                    <Text style={[styles.pinnedChipPrice, { color: colors.tint }]}>PKR {prod.selling_price.toFixed(0)}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>
            )}

            {/* Scan / Search Bar */}
            <View style={[styles.searchSection, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity
                    style={[styles.modeToggle, { backgroundColor: inputMode === 'camera' ? colors.tint + '15' : 'transparent', borderColor: colors.border }]}
                    onPress={() => setInputMode(m => m === 'camera' ? 'search' : 'camera')}>
                    <MaterialIcons name={inputMode === 'camera' ? 'search' : 'qr-code-scanner'} size={20} color={colors.tint} />
                    <Text style={[styles.modeToggleText, { color: colors.tint }]}>
                        {inputMode === 'camera' ? 'Search' : 'Scan'}
                    </Text>
                </TouchableOpacity>

                <View style={[styles.searchInput, { borderColor: colors.border, backgroundColor: colors.background }]}>
                    <MaterialIcons name="search" size={18} color={colors.secondaryText} />
                    <TextInput
                        style={[styles.searchText, { color: colors.text }]}
                        placeholder="Search by name, SKU, barcode..."
                        placeholderTextColor={colors.secondaryText}
                        value={searchQuery}
                        onChangeText={handleSearch}
                        editable={inputMode === 'search'}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity onPress={() => handleSearch('')}>
                            <MaterialIcons name="close" size={18} color={colors.secondaryText} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* Camera Scanner */}
            {inputMode === 'camera' && (
                <InlineBarcodeScanner
                    onScanned={handleBarcodeScan}
                    onSwitchToSearch={() => setInputMode('search')}
                />
            )}

            {/* Product Grid */}
            {inputMode === 'search' && (
                <FlatList
                    data={products}
                    renderItem={renderProduct}
                    keyExtractor={item => item.id}
                    numColumns={2}
                    columnWrapperStyle={styles.productRow}
                    contentContainerStyle={[styles.productList, { paddingBottom: items.length > 0 ? 110 : 20 }]}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <View style={styles.empty}>
                            <MaterialIcons name="inventory-2" size={48} color={colors.secondaryText} />
                            <Text style={[styles.emptyText, { color: colors.secondaryText }]}>No products found</Text>
                        </View>
                    }
                />
            )}

            {/* Cart Summary Bar */}
            {items.length > 0 && (
                <View style={[styles.cartBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
                    <View style={styles.cartSummary}>
                        <Text style={[styles.cartCount, { color: colors.secondaryText }]}>
                            {items.reduce((s, i) => s + i.quantity, 0)} items
                        </Text>
                        <Text style={[styles.cartTotal, { color: colors.text }]}>
                            PKR {summary.subtotal.toFixed(0)}
                        </Text>
                    </View>
                    <TouchableOpacity
                        style={[styles.holdBtn, { borderColor: colors.warning }]}
                        onPress={handleHoldOrder}
                        activeOpacity={0.85}>
                        <MaterialIcons name="pause" size={18} color={colors.warning} />
                        <Text style={[styles.holdBtnText, { color: colors.warning }]}>Hold</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.nextBtn, { backgroundColor: colors.tint }]}
                        onPress={() => router.push('/new-order/customer' as any)}
                        activeOpacity={0.85}>
                        <Text style={styles.nextBtnText}>Next: Customer</Text>
                        <MaterialIcons name="arrow-forward" size={20} color="#FFF" />
                    </TouchableOpacity>
                </View>
            )}

            {/* Hold Order Modal (cross-platform, replaces Alert.prompt) */}
            <Modal visible={showHoldModal} transparent animationType="fade" onRequestClose={() => setShowHoldModal(false)}>
                <View style={styles.overlay}>
                    <View style={[styles.dialogBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.dialogTitle, { color: colors.text }]}>Hold Order</Text>
                        <Text style={[styles.dialogSub, { color: colors.secondaryText }]}>Give this order a label (optional)</Text>
                        <TextInput
                            style={[styles.dialogInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                            placeholder="e.g. Table 3, Ahmed..."
                            placeholderTextColor={colors.secondaryText}
                            value={holdLabel}
                            onChangeText={setHoldLabel}
                            autoFocus
                        />
                        <View style={styles.dialogActions}>
                            <TouchableOpacity style={[styles.dialogBtn, { borderColor: colors.border }]} onPress={() => setShowHoldModal(false)}>
                                <Text style={[styles.dialogBtnText, { color: colors.secondaryText }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.dialogBtn, { backgroundColor: colors.warning, borderColor: colors.warning }]} onPress={confirmHold}>
                                <MaterialIcons name="pause" size={16} color="#FFF" />
                                <Text style={[styles.dialogBtnText, { color: '#FFF' }]}>Hold</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Per-Item Discount Modal */}
            <Modal visible={!!discountProduct} transparent animationType="fade" onRequestClose={() => setDiscountProduct(null)}>
                <View style={styles.overlay}>
                    <View style={[styles.dialogBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.dialogTitle, { color: colors.text }]}>Item Discount</Text>
                        <Text style={[styles.dialogSub, { color: colors.secondaryText }]} numberOfLines={1}>{discountProduct?.name}</Text>
                        <View style={styles.discTypeRow}>
                            {(['percent', 'fixed'] as const).map(t => (
                                <TouchableOpacity
                                    key={t}
                                    style={[styles.discTypeBtn, { borderColor: discountType === t ? colors.tint : colors.border, backgroundColor: discountType === t ? colors.tint + '15' : 'transparent' }]}
                                    onPress={() => setDiscountType(t)}>
                                    <Text style={{ color: discountType === t ? colors.tint : colors.secondaryText, fontWeight: '600' }}>
                                        {t === 'percent' ? '% Percent' : 'PKR Fixed'}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <TextInput
                            style={[styles.dialogInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.background }]}
                            placeholder={discountType === 'percent' ? 'e.g. 10 (for 10%)' : 'e.g. 50 (PKR)'}
                            placeholderTextColor={colors.secondaryText}
                            keyboardType="numeric"
                            value={discountValue}
                            onChangeText={setDiscountValue}
                            autoFocus
                        />
                        <View style={styles.dialogActions}>
                            <TouchableOpacity style={[styles.dialogBtn, { borderColor: colors.border }]} onPress={() => { setItemDiscount(discountProduct!.id, 0, 0); setDiscountProduct(null); setDiscountValue(''); }}>
                                <Text style={[styles.dialogBtnText, { color: colors.danger }]}>Remove</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.dialogBtn, { backgroundColor: colors.tint, borderColor: colors.tint }]} onPress={applyItemDiscount}>
                                <Text style={[styles.dialogBtnText, { color: '#FFF' }]}>Apply</Text>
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
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.md,
        borderBottomWidth: 1,
    },
    iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
    stepLabel: { fontSize: FontSizes.xs, fontWeight: '600' },
    searchSection: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.sm,
        borderBottomWidth: 1,
        gap: Spacing.sm,
    },
    modeToggle: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 8,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
    },
    modeToggleText: { fontSize: FontSizes.xs, fontWeight: '600' },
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
    productRow: { gap: Spacing.sm, paddingHorizontal: Spacing.sm },
    productList: { paddingVertical: Spacing.sm },
    productCard: {
        flex: 1,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        padding: Spacing.sm,
        marginBottom: Spacing.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
    },
    productInfo: { flex: 1 },
    productName: { fontSize: 13, fontWeight: '600', marginBottom: 2 },
    productPrice: { fontSize: FontSizes.sm, fontWeight: '700', marginBottom: 2 },
    productMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    stockText: { fontSize: 11 },
    addBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    qtyControl: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    qtyBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
    qtyText: { fontSize: FontSizes.sm, fontWeight: '700', minWidth: 20, textAlign: 'center' },
    pinnedSection: {
        borderBottomWidth: 1,
        paddingVertical: Spacing.xs,
        paddingLeft: Spacing.md,
    },
    pinnedLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4 },
    pinnedScroll: { gap: Spacing.xs, paddingRight: Spacing.md },
    pinnedChip: {
        paddingHorizontal: Spacing.sm,
        paddingVertical: 6,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        minWidth: 80,
        alignItems: 'center',
    },
    pinnedChipName: { fontSize: 12, fontWeight: '600' },
    pinnedChipPrice: { fontSize: 11, fontWeight: '700' },
    cartBar: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderTopWidth: 1,
    },
    cartSummary: { flex: 1 },
    cartCount: { fontSize: FontSizes.xs },
    cartTotal: { fontSize: FontSizes.lg, fontWeight: '700' },
    holdBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
        marginRight: Spacing.xs,
    },
    holdBtnText: { fontSize: FontSizes.xs, fontWeight: '700' },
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
    emptyText: { fontSize: FontSizes.md },
    // Hold & Discount modals
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: Spacing.lg,
    },
    dialogBox: {
        width: '100%',
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        padding: Spacing.lg,
        gap: Spacing.sm,
    },
    dialogTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
    dialogSub: { fontSize: FontSizes.sm },
    dialogInput: {
        height: 48,
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.md,
        fontSize: FontSizes.md,
        marginTop: 4,
    },
    dialogActions: { flexDirection: 'row', gap: Spacing.sm, justifyContent: 'flex-end', marginTop: 4 },
    dialogBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
    },
    dialogBtnText: { fontWeight: '700', fontSize: FontSizes.sm },
    discTypeRow: { flexDirection: 'row', gap: Spacing.sm },
    discTypeBtn: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
    },
});
