import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useCart } from '@/contexts/cart-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getAllDiscountConfigs, getAllTaxConfigs, createDiscountConfig, createTaxConfig } from '@/services/taxes';
import { createSale } from '@/services/sales';
import type { DiscountConfig, OrderDiscount, OrderTax, TaxConfig } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import * as Crypto from 'expo-crypto';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type PaymentEntry = {
    id: string;
    method: 'cash' | 'card' | 'bank_transfer';
    amount: string;
    note: string;
};

const METHODS: Array<{ key: 'cash' | 'card' | 'bank_transfer'; label: string; icon: string }> = [
    { key: 'cash', label: 'Cash', icon: 'payments' },
    { key: 'card', label: 'Card', icon: 'credit-card' },
    { key: 'bank_transfer', label: 'Bank', icon: 'account-balance' },
];

export default function NewOrderPaymentScreen() {
    const router = useRouter();
    const { user } = useAuth();
    const { items, summary, selectedCustomer, orderTaxes, orderDiscounts, addOrderTax, removeOrderTax, addOrderDiscount, removeOrderDiscount, clearCart } = useCart();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [taxConfigs, setTaxConfigs] = useState<TaxConfig[]>([]);
    const [discountConfigs, setDiscountConfigs] = useState<DiscountConfig[]>([]);
    const [processing, setProcessing] = useState(false);

    // Payments
    const [payments, setPayments] = useState<PaymentEntry[]>([
        { id: Crypto.randomUUID(), method: 'cash', amount: '', note: '' },
    ]);

    // Add new tax inline
    const [showAddTax, setShowAddTax] = useState(false);
    const [newTaxName, setNewTaxName] = useState('');
    const [newTaxPercent, setNewTaxPercent] = useState('');
    const [saveTaxConfig, setSaveTaxConfig] = useState(true);

    // Add new discount inline
    const [showAddDiscount, setShowAddDiscount] = useState(false);
    const [newDiscName, setNewDiscName] = useState('');
    const [newDiscType, setNewDiscType] = useState<'percent' | 'fixed'>('percent');
    const [newDiscValue, setNewDiscValue] = useState('');
    const [saveDiscConfig, setSaveDiscConfig] = useState(false);

    // Notes for the sale
    const [notes, setNotes] = useState('');

    useEffect(() => {
        loadConfigs();
    }, []);

    const loadConfigs = async () => {
        const [taxes, discounts] = await Promise.all([getAllTaxConfigs(), getAllDiscountConfigs()]);
        setTaxConfigs(taxes);
        setDiscountConfigs(discounts);
    };

    const toggleTax = useCallback((config: TaxConfig) => {
        const existing = orderTaxes.find(t => t.tax_config_id === config.id);
        if (existing) {
            removeOrderTax(existing.id);
        } else {
            addOrderTax({ id: Crypto.randomUUID(), tax_config_id: config.id, name: config.name, percent: config.percent });
        }
    }, [orderTaxes, addOrderTax, removeOrderTax]);

    const toggleDiscount = useCallback((config: DiscountConfig) => {
        const existing = orderDiscounts.find(d => d.discount_config_id === config.id);
        if (existing) {
            removeOrderDiscount(existing.id);
        } else {
            addOrderDiscount({ id: Crypto.randomUUID(), discount_config_id: config.id, name: config.name, type: config.type, value: config.value });
        }
    }, [orderDiscounts, addOrderDiscount, removeOrderDiscount]);

    const handleAddTax = async () => {
        const pct = parseFloat(newTaxPercent);
        if (!newTaxName.trim() || isNaN(pct) || pct <= 0) {
            Alert.alert('Validation', 'Enter a valid tax name and percent.');
            return;
        }
        const id = Crypto.randomUUID();
        addOrderTax({ id, tax_config_id: saveTaxConfig ? null : null, name: newTaxName.trim(), percent: pct });
        if (saveTaxConfig) {
            const saved = await createTaxConfig(newTaxName.trim(), pct);
            // Update the cart tax to reference the saved config
            removeOrderTax(id);
            addOrderTax({ id: Crypto.randomUUID(), tax_config_id: saved.id, name: saved.name, percent: saved.percent });
            await loadConfigs();
        }
        setNewTaxName('');
        setNewTaxPercent('');
        setShowAddTax(false);
    };

    const handleAddDiscount = async () => {
        const val = parseFloat(newDiscValue);
        if (!newDiscName.trim() || isNaN(val) || val <= 0) {
            Alert.alert('Validation', 'Enter a valid discount name and value.');
            return;
        }
        const id = Crypto.randomUUID();
        addOrderDiscount({ id, discount_config_id: null, name: newDiscName.trim(), type: newDiscType, value: val });
        if (saveDiscConfig) {
            const saved = await createDiscountConfig(newDiscName.trim(), newDiscType, val);
            removeOrderDiscount(id);
            addOrderDiscount({ id: Crypto.randomUUID(), discount_config_id: saved.id, name: saved.name, type: saved.type, value: saved.value });
            await loadConfigs();
        }
        setNewDiscName('');
        setNewDiscValue('');
        setShowAddDiscount(false);
    };

    const addPaymentEntry = () => {
        setPayments(prev => [...prev, { id: Crypto.randomUUID(), method: 'cash', amount: '', note: '' }]);
    };

    const removePaymentEntry = (id: string) => {
        if (payments.length <= 1) return;
        setPayments(prev => prev.filter(p => p.id !== id));
    };

    const updatePayment = (id: string, field: keyof PaymentEntry, val: string) => {
        setPayments(prev => prev.map(p => p.id === id ? { ...p, [field]: val } : p));
    };

    const totalPaid = payments.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
    const grandTotal = summary.grand_total;
    const remaining = Math.max(0, grandTotal - totalPaid);
    const change = Math.max(0, totalPaid - grandTotal);

    const handleCompleteSale = async () => {
        if (items.length === 0) {
            Alert.alert('Empty Cart', 'Add items first.');
            return;
        }
        const hasPayment = payments.some(p => parseFloat(p.amount) > 0);
        if (!hasPayment && !selectedCustomer) {
            Alert.alert('Payment Required', 'Enter a payment amount or select a customer for credit.');
            return;
        }

        setProcessing(true);
        try {
            const paymentEntries = payments
                .filter(p => parseFloat(p.amount) > 0)
                .map(p => ({ method: p.method, amount: parseFloat(p.amount), note: p.note || undefined }));

            const sale = await createSale({
                customerId: selectedCustomer?.id ?? null,
                userId: user!.id,
                items,
                orderTaxes,
                orderDiscounts,
                payments: paymentEntries,
                notes: notes.trim() || undefined,
            });

            clearCart();
            router.replace({ pathname: '/bill/[id]', params: { id: sale.id } } as any);
        } catch (e) {
            console.error(e);
            Alert.alert('Error', 'Failed to complete sale. Please try again.');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                {/* Header */}
                <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
                        <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Payment</Text>
                    <TouchableOpacity onPress={() => { clearCart(); router.replace('/(tabs)/' as any); }} style={styles.iconBtn}>
                        <MaterialIcons name="close" size={24} color={colors.text} />
                    </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    {/* Customer outstanding balance warning */}
                    {selectedCustomer && selectedCustomer.current_balance > 0 && (
                        <View style={[styles.balanceBanner, { backgroundColor: colors.danger + '12', borderColor: colors.danger + '40' }]}>
                            <MaterialIcons name="warning" size={18} color={colors.danger} />
                            <Text style={[styles.balanceBannerText, { color: colors.danger }]}>
                                {selectedCustomer.name} has PKR {selectedCustomer.current_balance.toFixed(0)} outstanding balance
                            </Text>
                        </View>
                    )}
                    {/* Order Summary */}
                    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.cardTitle, { color: colors.text }]}>Order Summary</Text>
                        {items.map(item => (
                            <View key={item.product.id} style={styles.itemRow}>
                                <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={1}>
                                    {item.quantity}x {item.product.name}
                                </Text>
                                <Text style={[styles.itemTotal, { color: colors.text }]}>
                                    PKR {(item.product.selling_price * item.quantity).toFixed(0)}
                                </Text>
                            </View>
                        ))}
                        <View style={[styles.divider, { backgroundColor: colors.border }]} />
                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>Subtotal</Text>
                            <Text style={[styles.summaryValue, { color: colors.text }]}>PKR {summary.subtotal.toFixed(0)}</Text>
                        </View>
                    </View>

                    {/* Taxes */}
                    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.cardHeader}>
                            <Text style={[styles.cardTitle, { color: colors.text }]}>Taxes</Text>
                            <TouchableOpacity
                                style={[styles.addChip, { borderColor: colors.tint }]}
                                onPress={() => setShowAddTax(!showAddTax)}>
                                <MaterialIcons name="add" size={16} color={colors.tint} />
                                <Text style={[styles.addChipText, { color: colors.tint }]}>Add Tax</Text>
                            </TouchableOpacity>
                        </View>

                        {taxConfigs.map(tc => {
                            const active = orderTaxes.some(t => t.tax_config_id === tc.id);
                            return (
                                <TouchableOpacity key={tc.id} style={styles.configRow} onPress={() => toggleTax(tc)} activeOpacity={0.7}>
                                    <View style={[styles.checkbox, { borderColor: active ? colors.tint : colors.border, backgroundColor: active ? colors.tint : 'transparent' }]}>
                                        {active && <MaterialIcons name="check" size={14} color="#FFF" />}
                                    </View>
                                    <Text style={[styles.configName, { color: colors.text }]}>{tc.name}</Text>
                                    <Text style={[styles.configValue, { color: colors.secondaryText }]}>{tc.percent}%</Text>
                                </TouchableOpacity>
                            );
                        })}

                        {/* Custom taxes applied */}
                        {orderTaxes.filter(t => !t.tax_config_id).map(t => (
                            <View key={t.id} style={styles.configRow}>
                                <View style={[styles.checkbox, { borderColor: colors.tint, backgroundColor: colors.tint }]}>
                                    <MaterialIcons name="check" size={14} color="#FFF" />
                                </View>
                                <Text style={[styles.configName, { color: colors.text }]}>{t.name}</Text>
                                <Text style={[styles.configValue, { color: colors.secondaryText }]}>{t.percent}%</Text>
                                <TouchableOpacity onPress={() => removeOrderTax(t.id)} style={{ marginLeft: 4 }}>
                                    <MaterialIcons name="close" size={16} color={colors.danger} />
                                </TouchableOpacity>
                            </View>
                        ))}

                        {showAddTax && (
                            <View style={[styles.addForm, { borderColor: colors.border, backgroundColor: colors.background }]}>
                                <TextInput
                                    style={[styles.addFormInput, { borderColor: colors.border, color: colors.text }]}
                                    placeholder="Tax name (e.g. Sales Tax)"
                                    placeholderTextColor={colors.secondaryText}
                                    value={newTaxName}
                                    onChangeText={setNewTaxName}
                                />
                                <TextInput
                                    style={[styles.addFormInput, { borderColor: colors.border, color: colors.text }]}
                                    placeholder="Percent (%)"
                                    placeholderTextColor={colors.secondaryText}
                                    value={newTaxPercent}
                                    onChangeText={setNewTaxPercent}
                                    keyboardType="numeric"
                                />
                                <TouchableOpacity
                                    style={styles.saveToggle}
                                    onPress={() => setSaveTaxConfig(!saveTaxConfig)}>
                                    <View style={[styles.checkbox, { borderColor: saveTaxConfig ? colors.tint : colors.border, backgroundColor: saveTaxConfig ? colors.tint : 'transparent' }]}>
                                        {saveTaxConfig && <MaterialIcons name="check" size={12} color="#FFF" />}
                                    </View>
                                    <Text style={[styles.saveToggleText, { color: colors.secondaryText }]}>Save for future use</Text>
                                </TouchableOpacity>
                                <View style={styles.addFormBtns}>
                                    <TouchableOpacity onPress={() => setShowAddTax(false)} style={[styles.formCancelBtn, { borderColor: colors.border }]}>
                                        <Text style={{ color: colors.text }}>Cancel</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={handleAddTax} style={[styles.formSaveBtn, { backgroundColor: colors.tint }]}>
                                        <Text style={{ color: '#FFF', fontWeight: '700' }}>Apply</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {orderTaxes.length > 0 && (
                            <View style={styles.summaryRow}>
                                <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>Total Tax</Text>
                                <Text style={[styles.summaryValue, { color: colors.text }]}>+ PKR {summary.order_tax_amount.toFixed(0)}</Text>
                            </View>
                        )}
                    </View>

                    {/* Discounts */}
                    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.cardHeader}>
                            <Text style={[styles.cardTitle, { color: colors.text }]}>Discounts</Text>
                            <TouchableOpacity
                                style={[styles.addChip, { borderColor: colors.success }]}
                                onPress={() => setShowAddDiscount(!showAddDiscount)}>
                                <MaterialIcons name="add" size={16} color={colors.success} />
                                <Text style={[styles.addChipText, { color: colors.success }]}>Add Discount</Text>
                            </TouchableOpacity>
                        </View>

                        {discountConfigs.map(dc => {
                            const active = orderDiscounts.some(d => d.discount_config_id === dc.id);
                            return (
                                <TouchableOpacity key={dc.id} style={styles.configRow} onPress={() => toggleDiscount(dc)} activeOpacity={0.7}>
                                    <View style={[styles.checkbox, { borderColor: active ? colors.success : colors.border, backgroundColor: active ? colors.success : 'transparent' }]}>
                                        {active && <MaterialIcons name="check" size={14} color="#FFF" />}
                                    </View>
                                    <Text style={[styles.configName, { color: colors.text }]}>{dc.name}</Text>
                                    <Text style={[styles.configValue, { color: colors.secondaryText }]}>
                                        {dc.type === 'percent' ? `${dc.value}%` : `PKR ${dc.value.toFixed(0)}`}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}

                        {/* Custom discounts applied */}
                        {orderDiscounts.filter(d => !d.discount_config_id).map(d => (
                            <View key={d.id} style={styles.configRow}>
                                <View style={[styles.checkbox, { borderColor: colors.success, backgroundColor: colors.success }]}>
                                    <MaterialIcons name="check" size={14} color="#FFF" />
                                </View>
                                <Text style={[styles.configName, { color: colors.text }]}>{d.name}</Text>
                                <Text style={[styles.configValue, { color: colors.secondaryText }]}>
                                    {d.type === 'percent' ? `${d.value}%` : `PKR ${d.value.toFixed(0)}`}
                                </Text>
                                <TouchableOpacity onPress={() => removeOrderDiscount(d.id)} style={{ marginLeft: 4 }}>
                                    <MaterialIcons name="close" size={16} color={colors.danger} />
                                </TouchableOpacity>
                            </View>
                        ))}

                        {showAddDiscount && (
                            <View style={[styles.addForm, { borderColor: colors.border, backgroundColor: colors.background }]}>
                                <TextInput
                                    style={[styles.addFormInput, { borderColor: colors.border, color: colors.text }]}
                                    placeholder="Discount name"
                                    placeholderTextColor={colors.secondaryText}
                                    value={newDiscName}
                                    onChangeText={setNewDiscName}
                                />
                                <View style={styles.typeToggle}>
                                    {(['percent', 'fixed'] as const).map(t => (
                                        <TouchableOpacity
                                            key={t}
                                            style={[styles.typeBtn, { borderColor: newDiscType === t ? colors.tint : colors.border, backgroundColor: newDiscType === t ? colors.tint + '15' : 'transparent' }]}
                                            onPress={() => setNewDiscType(t)}>
                                            <Text style={[styles.typeBtnText, { color: newDiscType === t ? colors.tint : colors.secondaryText }]}>
                                                {t === 'percent' ? '% Percent' : 'PKR Fixed'}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                                <TextInput
                                    style={[styles.addFormInput, { borderColor: colors.border, color: colors.text }]}
                                    placeholder={newDiscType === 'percent' ? 'Value (%)' : 'Amount (PKR)'}
                                    placeholderTextColor={colors.secondaryText}
                                    value={newDiscValue}
                                    onChangeText={setNewDiscValue}
                                    keyboardType="numeric"
                                />
                                <TouchableOpacity style={styles.saveToggle} onPress={() => setSaveDiscConfig(!saveDiscConfig)}>
                                    <View style={[styles.checkbox, { borderColor: saveDiscConfig ? colors.tint : colors.border, backgroundColor: saveDiscConfig ? colors.tint : 'transparent' }]}>
                                        {saveDiscConfig && <MaterialIcons name="check" size={12} color="#FFF" />}
                                    </View>
                                    <Text style={[styles.saveToggleText, { color: colors.secondaryText }]}>Save for future use</Text>
                                </TouchableOpacity>
                                <View style={styles.addFormBtns}>
                                    <TouchableOpacity onPress={() => setShowAddDiscount(false)} style={[styles.formCancelBtn, { borderColor: colors.border }]}>
                                        <Text style={{ color: colors.text }}>Cancel</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={handleAddDiscount} style={[styles.formSaveBtn, { backgroundColor: colors.success }]}>
                                        <Text style={{ color: '#FFF', fontWeight: '700' }}>Apply</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {orderDiscounts.length > 0 && (
                            <View style={styles.summaryRow}>
                                <Text style={[styles.summaryLabel, { color: colors.success }]}>Total Discount</Text>
                                <Text style={[styles.summaryValue, { color: colors.success }]}>- PKR {summary.order_discount_amount.toFixed(0)}</Text>
                            </View>
                        )}
                    </View>

                    {/* Grand Total */}
                    <View style={[styles.totalCard, { backgroundColor: colors.tint + '10', borderColor: colors.tint }]}>
                        <Text style={[styles.totalLabel, { color: colors.text }]}>Grand Total</Text>
                        <Text style={[styles.totalValue, { color: colors.tint }]}>PKR {grandTotal.toFixed(0)}</Text>
                    </View>

                    {/* Customer info */}
                    <View style={[styles.customerInfo, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <MaterialIcons name={selectedCustomer ? 'person' : 'person-outline'} size={18} color={colors.secondaryText} />
                        <Text style={[styles.customerInfoText, { color: colors.secondaryText }]}>
                            {selectedCustomer ? selectedCustomer.name : 'Walk-in Customer'}
                        </Text>
                    </View>

                    {/* Payment entries */}
                    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <View style={styles.cardHeader}>
                            <Text style={[styles.cardTitle, { color: colors.text }]}>Payment</Text>
                            <TouchableOpacity
                                style={[styles.addChip, { borderColor: colors.info }]}
                                onPress={addPaymentEntry}>
                                <MaterialIcons name="add" size={16} color={colors.info} />
                                <Text style={[styles.addChipText, { color: colors.info }]}>Split</Text>
                            </TouchableOpacity>
                        </View>

                        {payments.map((p, idx) => (
                            <View key={p.id} style={[styles.paymentEntry, { borderColor: colors.border }]}>
                                <View style={styles.paymentMethods}>
                                    {METHODS.map(m => (
                                        <TouchableOpacity
                                            key={m.key}
                                            style={[styles.methodBtn, { borderColor: p.method === m.key ? colors.tint : colors.border, backgroundColor: p.method === m.key ? colors.tint + '12' : 'transparent' }]}
                                            onPress={() => updatePayment(p.id, 'method', m.key)}>
                                            <MaterialIcons name={m.icon as any} size={16} color={p.method === m.key ? colors.tint : colors.secondaryText} />
                                            <Text style={[styles.methodBtnText, { color: p.method === m.key ? colors.tint : colors.secondaryText }]}>{m.label}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                                <View style={styles.paymentAmountRow}>
                                    <View style={[styles.amountInput, { borderColor: colors.border, backgroundColor: colors.background }]}>
                                        <Text style={[styles.currency, { color: colors.secondaryText }]}>PKR</Text>
                                        <TextInput
                                            style={[styles.amountText, { color: colors.text }]}
                                            keyboardType="numeric"
                                            placeholder={idx === 0 ? grandTotal.toFixed(0) : '0'}
                                            placeholderTextColor={colors.secondaryText}
                                            value={p.amount}
                                            onChangeText={v => updatePayment(p.id, 'amount', v)}
                                        />
                                    </View>
                                    {payments.length > 1 && (
                                        <TouchableOpacity onPress={() => removePaymentEntry(p.id)} style={styles.removeBtn}>
                                            <MaterialIcons name="remove-circle" size={22} color={colors.danger} />
                                        </TouchableOpacity>
                                    )}
                                </View>
                                <TextInput
                                    style={[styles.noteInput, { borderColor: colors.border, color: colors.text }]}
                                    placeholder="Note (optional)"
                                    placeholderTextColor={colors.secondaryText}
                                    value={p.note}
                                    onChangeText={v => updatePayment(p.id, 'note', v)}
                                />
                            </View>
                        ))}

                        {/* Payment summary */}
                        <View style={[styles.divider, { backgroundColor: colors.border }]} />
                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>Total Paid</Text>
                            <Text style={[styles.summaryValue, { color: colors.success }]}>PKR {totalPaid.toFixed(0)}</Text>
                        </View>
                        {remaining > 0 && (
                            <View style={styles.summaryRow}>
                                <Text style={[styles.summaryLabel, { color: colors.danger }]}>Remaining (Credit)</Text>
                                <Text style={[styles.summaryValue, { color: colors.danger }]}>PKR {remaining.toFixed(0)}</Text>
                            </View>
                        )}
                        {change > 0 && (
                            <View style={styles.summaryRow}>
                                <Text style={[styles.summaryLabel, { color: colors.success }]}>Change to Return</Text>
                                <Text style={[styles.summaryValue, { color: colors.success }]}>PKR {change.toFixed(0)}</Text>
                            </View>
                        )}
                    </View>

                    {/* Notes */}
                    <TextInput
                        style={[styles.notesInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
                        placeholder="Order notes (optional)"
                        placeholderTextColor={colors.secondaryText}
                        value={notes}
                        onChangeText={setNotes}
                        multiline
                        numberOfLines={2}
                    />

                    <View style={{ height: 100 }} />
                </ScrollView>

                {/* Complete button */}
                <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
                    <TouchableOpacity
                        style={[styles.completeBtn, { backgroundColor: processing ? colors.border : colors.tint }]}
                        onPress={handleCompleteSale}
                        disabled={processing}
                        activeOpacity={0.85}>
                        <MaterialIcons name={processing ? 'hourglass-empty' : 'check-circle'} size={22} color="#FFF" />
                        <Text style={styles.completeBtnText}>
                            {processing ? 'Processing...' : `Complete Sale • PKR ${grandTotal.toFixed(0)}`}
                        </Text>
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
    content: { padding: Spacing.md, gap: Spacing.sm },
    card: { borderRadius: BorderRadius.md, borderWidth: 1, padding: Spacing.md, gap: Spacing.sm },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardTitle: { fontSize: FontSizes.md, fontWeight: '700' },
    addChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 5,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
    },
    addChipText: { fontSize: FontSizes.xs, fontWeight: '600' },
    itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 },
    itemName: { fontSize: FontSizes.sm, flex: 1 },
    itemTotal: { fontSize: FontSizes.sm, fontWeight: '600' },
    divider: { height: 1, marginVertical: Spacing.xs },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    summaryLabel: { fontSize: FontSizes.sm },
    summaryValue: { fontSize: FontSizes.sm, fontWeight: '600' },
    configRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: Spacing.sm },
    checkbox: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    configName: { flex: 1, fontSize: FontSizes.sm },
    configValue: { fontSize: FontSizes.sm },
    addForm: {
        borderWidth: 1,
        borderRadius: BorderRadius.sm,
        padding: Spacing.sm,
        gap: Spacing.sm,
        marginTop: Spacing.xs,
    },
    addFormInput: {
        borderWidth: 1,
        borderRadius: BorderRadius.sm,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 8,
        fontSize: FontSizes.sm,
    },
    saveToggle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
    saveToggleText: { fontSize: FontSizes.xs },
    addFormBtns: { flexDirection: 'row', gap: Spacing.sm },
    formCancelBtn: { flex: 1, borderWidth: 1, borderRadius: BorderRadius.sm, padding: 8, alignItems: 'center' },
    formSaveBtn: { flex: 2, borderRadius: BorderRadius.sm, padding: 8, alignItems: 'center' },
    typeToggle: { flexDirection: 'row', gap: Spacing.sm },
    typeBtn: { flex: 1, borderWidth: 1, borderRadius: BorderRadius.sm, padding: 7, alignItems: 'center' },
    typeBtnText: { fontSize: FontSizes.xs, fontWeight: '600' },
    totalCard: {
        borderRadius: BorderRadius.md,
        borderWidth: 1.5,
        padding: Spacing.md,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    totalLabel: { fontSize: FontSizes.lg, fontWeight: '700' },
    totalValue: { fontSize: FontSizes.xl, fontWeight: '700' },
    customerInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        padding: Spacing.md,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
    },
    customerInfoText: { fontSize: FontSizes.sm },
    paymentEntry: {
        borderWidth: 1,
        borderRadius: BorderRadius.sm,
        padding: Spacing.sm,
        gap: Spacing.sm,
        marginBottom: Spacing.sm,
    },
    paymentMethods: { flexDirection: 'row', gap: Spacing.xs },
    methodBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        padding: 7,
        borderRadius: BorderRadius.sm,
        borderWidth: 1,
    },
    methodBtnText: { fontSize: 11, fontWeight: '600' },
    paymentAmountRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    amountInput: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BorderRadius.sm,
        paddingHorizontal: Spacing.sm,
        height: 48,
    },
    currency: { fontSize: FontSizes.md, fontWeight: '600', marginRight: Spacing.xs },
    amountText: { flex: 1, fontSize: FontSizes.xl, fontWeight: '700' },
    removeBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    noteInput: {
        borderWidth: 1,
        borderRadius: BorderRadius.sm,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 6,
        fontSize: FontSizes.xs,
    },
    notesInput: {
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        padding: Spacing.md,
        fontSize: FontSizes.sm,
        minHeight: 60,
    },
    footer: {
        padding: Spacing.md,
        paddingBottom: Platform.OS === 'ios' ? Spacing.xl : Spacing.md,
        borderTopWidth: 1,
    },
    completeBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.sm,
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
    },
    completeBtnText: { color: '#FFF', fontSize: FontSizes.md, fontWeight: '700' },
    balanceBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.xs,
        padding: Spacing.sm,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        marginBottom: Spacing.xs,
    },
    balanceBannerText: { flex: 1, fontSize: FontSizes.sm, fontWeight: '600' },
});
