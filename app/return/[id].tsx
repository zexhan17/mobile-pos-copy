import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getSaleById, getSaleItems, returnSaleItems } from '@/services/sales';
import type { Sale, SaleItem } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface ReturnLine {
    saleItem: SaleItem;
    returnQty: string;
    selected: boolean;
}

export default function ReturnScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const { user } = useAuth();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [sale, setSale] = useState<Sale | null>(null);
    const [lines, setLines] = useState<ReturnLine[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        (async () => {
            const [s, items] = await Promise.all([getSaleById(id!), getSaleItems(id!)]);
            setSale(s);
            setLines(items.map(i => ({ saleItem: i, returnQty: String(i.quantity), selected: false })));
            setLoading(false);
        })();
    }, [id]);

    const toggle = (idx: number) => {
        setLines(prev => prev.map((l, i) => i === idx ? { ...l, selected: !l.selected } : l));
    };

    const setQty = (idx: number, val: string) => {
        setLines(prev => prev.map((l, i) => i === idx ? { ...l, returnQty: val } : l));
    };

    const selectedLines = lines.filter(l => l.selected);

    const refundAmount = selectedLines.reduce((sum, l) => {
        const qty = Math.min(parseFloat(l.returnQty) || 0, l.saleItem.quantity);
        const perUnit = l.saleItem.total / l.saleItem.quantity;
        return sum + qty * perUnit;
    }, 0);

    const handleSubmit = async () => {
        if (selectedLines.length === 0) {
            Alert.alert('Select Items', 'Please select at least one item to return.');
            return;
        }
        for (const l of selectedLines) {
            const qty = parseFloat(l.returnQty);
            if (!qty || qty <= 0 || qty > l.saleItem.quantity) {
                Alert.alert('Invalid Quantity', `Invalid return quantity for "${l.saleItem.product_name}".`);
                return;
            }
        }

        Alert.alert(
            'Confirm Return',
            `Return ${selectedLines.length} item(s) and refund PKR ${refundAmount.toFixed(0)}?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Confirm',
                    onPress: async () => {
                        setSubmitting(true);
                        try {
                            await returnSaleItems(
                                id!,
                                selectedLines.map(l => ({
                                    saleItemId: l.saleItem.id,
                                    quantity: parseFloat(l.returnQty),
                                })),
                                refundAmount,
                                user!.id
                            );
                            Alert.alert('Done', 'Return processed successfully.', [
                                { text: 'OK', onPress: () => router.replace({ pathname: '/bill/[id]', params: { id: id! } } as any) },
                            ]);
                        } catch {
                            Alert.alert('Error', 'Failed to process return.');
                        } finally {
                            setSubmitting(false);
                        }
                    },
                },
            ]
        );
    };

    if (loading || !sale) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: colors.secondaryText }}>Loading...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
                    <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Return Items</Text>
                    <Text style={[styles.headerSub, { color: colors.secondaryText }]}>{sale.invoice_number}</Text>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <Text style={[styles.hint, { color: colors.secondaryText }]}>
                    Select items to return. Adjust quantity if returning partial amount.
                </Text>

                {lines.map((line, idx) => (
                    <TouchableOpacity
                        key={line.saleItem.id}
                        style={[styles.lineCard, {
                            backgroundColor: colors.surface,
                            borderColor: line.selected ? colors.tint : colors.border,
                        }]}
                        onPress={() => toggle(idx)}
                        activeOpacity={0.8}>
                        <View style={[styles.checkbox, {
                            backgroundColor: line.selected ? colors.tint : 'transparent',
                            borderColor: line.selected ? colors.tint : colors.border,
                        }]}>
                            {line.selected && <MaterialIcons name="check" size={14} color="#FFF" />}
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.itemName, { color: colors.text }]}>{line.saleItem.product_name}</Text>
                            <Text style={[styles.itemDetail, { color: colors.secondaryText }]}>
                                Sold: {line.saleItem.quantity} × PKR {line.saleItem.unit_price.toFixed(0)}
                            </Text>
                        </View>
                        {line.selected && (
                            <View style={[styles.qtyBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
                                <Text style={[styles.qtyLabel, { color: colors.secondaryText }]}>Qty</Text>
                                <TextInput
                                    style={[styles.qtyInput, { color: colors.text }]}
                                    keyboardType="numeric"
                                    value={line.returnQty}
                                    onChangeText={v => setQty(idx, v)}
                                    onPress={e => e.stopPropagation()}
                                />
                            </View>
                        )}
                    </TouchableOpacity>
                ))}

                <View style={{ height: 100 }} />
            </ScrollView>

            {selectedLines.length > 0 && (
                <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.footerLabel, { color: colors.secondaryText }]}>
                            {selectedLines.length} item(s) selected
                        </Text>
                        <Text style={[styles.footerAmount, { color: colors.danger }]}>
                            Refund: PKR {refundAmount.toFixed(0)}
                        </Text>
                    </View>
                    <TouchableOpacity
                        style={[styles.submitBtn, { backgroundColor: submitting ? colors.border : colors.danger }]}
                        onPress={handleSubmit}
                        disabled={submitting}>
                        <MaterialIcons name="undo" size={20} color="#FFF" />
                        <Text style={styles.submitBtnText}>{submitting ? 'Processing...' : 'Process Return'}</Text>
                    </TouchableOpacity>
                </View>
            )}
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
    content: { padding: Spacing.md, gap: Spacing.sm },
    hint: { fontSize: FontSizes.sm, marginBottom: Spacing.sm },
    lineCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
        borderWidth: 1.5,
    },
    checkbox: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    itemName: { fontSize: FontSizes.sm, fontWeight: '600' },
    itemDetail: { fontSize: FontSizes.xs, marginTop: 2 },
    qtyBox: {
        borderWidth: 1,
        borderRadius: BorderRadius.sm,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 4,
        alignItems: 'center',
        minWidth: 70,
    },
    qtyLabel: { fontSize: 10 },
    qtyInput: { fontSize: FontSizes.md, fontWeight: '700', textAlign: 'center' },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: Spacing.md,
        borderTopWidth: 1,
        gap: Spacing.md,
    },
    footerLabel: { fontSize: FontSizes.xs },
    footerAmount: { fontSize: FontSizes.lg, fontWeight: '700' },
    submitBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.md,
        borderRadius: BorderRadius.md,
    },
    submitBtnText: { color: '#FFF', fontWeight: '700', fontSize: FontSizes.sm },
});
