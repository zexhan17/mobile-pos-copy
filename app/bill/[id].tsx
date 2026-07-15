import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getCustomerById } from '@/services/ledger';
import { getSaleById, getSaleDiscounts, getSaleItems, getSalePaymentRecords, getSaleTaxes, recordSalePayment } from '@/services/sales';
import { getSettings } from '@/services/settings';
import type { Customer, Sale, SaleDiscount, SaleItem, SalePaymentRecord, SaleTax } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Print from 'expo-print';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type PayMethod = 'cash' | 'card' | 'bank_transfer';

const METHOD_LABELS: Record<PayMethod, string> = { cash: 'Cash', card: 'Card', bank_transfer: 'Bank Transfer' };

export default function BillDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const { user } = useAuth();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [sale, setSale] = useState<Sale | null>(null);
    const [items, setItems] = useState<SaleItem[]>([]);
    const [taxes, setTaxes] = useState<SaleTax[]>([]);
    const [discounts, setDiscounts] = useState<SaleDiscount[]>([]);
    const [payments, setPayments] = useState<SalePaymentRecord[]>([]);
    const [customer, setCustomer] = useState<Customer | null>(null);
    const [shopName, setShopName] = useState('My Shop');
    const [shopAddress, setShopAddress] = useState('');
    const [shopPhone, setShopPhone] = useState('');
    const [loading, setLoading] = useState(true);

    // Add payment modal
    const [showAddPayment, setShowAddPayment] = useState(false);
    const [addPayAmount, setAddPayAmount] = useState('');
    const [addPayMethod, setAddPayMethod] = useState<PayMethod>('cash');
    const [addPayNote, setAddPayNote] = useState('');
    const [addingPayment, setAddingPayment] = useState(false);

    const loadData = useCallback(async () => {
        if (!id) return;
        setLoading(true);
        try {
            const [saleData, itemsData, taxesData, discountsData, paymentsData, settings] = await Promise.all([
                getSaleById(id),
                getSaleItems(id),
                getSaleTaxes(id),
                getSaleDiscounts(id),
                getSalePaymentRecords(id),
                getSettings(),
            ]);
            setSale(saleData);
            setItems(itemsData);
            setTaxes(taxesData);
            setDiscounts(discountsData);
            setPayments(paymentsData);
            setShopName(settings.shop_name || 'My Shop');
            setShopAddress(settings.shop_address || '');
            setShopPhone(settings.shop_phone || '');
            if (saleData?.customer_id) {
                const cust = await getCustomerById(saleData.customer_id);
                setCustomer(cust);
            }
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => { loadData(); }, [loadData]);

    const remainingBalance = sale ? Math.max(0, sale.grand_total - sale.paid_amount) : 0;

    const handleAddPayment = async () => {
        const amount = parseFloat(addPayAmount);
        if (!amount || amount <= 0) {
            Alert.alert('Invalid Amount', 'Enter a valid payment amount.');
            return;
        }
        if (amount > remainingBalance + 0.01) {
            Alert.alert('Over Payment', `Maximum accepted is PKR ${remainingBalance.toFixed(0)}`);
            return;
        }
        setAddingPayment(true);
        try {
            await recordSalePayment(id!, amount, addPayMethod, addPayNote.trim() || null, user!.id);
            setShowAddPayment(false);
            setAddPayAmount('');
            setAddPayNote('');
            await loadData();
        } catch {
            Alert.alert('Error', 'Failed to record payment.');
        } finally {
            setAddingPayment(false);
        }
    };

    const generateHTML = () => {
        if (!sale) return '';
        const itemsHtml = items.map(item => `
            <tr>
                <td>${item.product_name}</td>
                <td style="text-align:center">${item.quantity}</td>
                <td style="text-align:right">PKR ${item.unit_price.toFixed(0)}</td>
                <td style="text-align:right">PKR ${item.total.toFixed(0)}</td>
            </tr>
        `).join('');

        const taxesHtml = taxes.map(t => `
            <tr>
                <td colspan="3" style="text-align:right; color:#666">${t.name} (${t.percent}%)</td>
                <td style="text-align:right">+ PKR ${t.amount.toFixed(0)}</td>
            </tr>
        `).join('');

        const discountsHtml = discounts.map(d => `
            <tr>
                <td colspan="3" style="text-align:right; color:#22C55E">${d.name} (${d.type === 'percent' ? d.value + '%' : 'PKR ' + d.value})</td>
                <td style="text-align:right; color:#22C55E">- PKR ${d.amount.toFixed(0)}</td>
            </tr>
        `).join('');

        return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body{font-family:Arial,sans-serif;max-width:400px;margin:0 auto;padding:20px;font-size:14px;}
  h1{text-align:center;margin:0;font-size:20px;}
  .shop-info{text-align:center;color:#666;font-size:12px;margin-bottom:16px;}
  .invoice-info{display:flex;justify-content:space-between;margin-bottom:12px;font-size:12px;}
  table{width:100%;border-collapse:collapse;}
  th{border-bottom:2px solid #333;padding:6px 4px;text-align:left;font-size:12px;}
  td{padding:5px 4px;font-size:13px;border-bottom:1px solid #eee;}
  .total-row td{border-top:2px solid #333;font-weight:bold;font-size:15px;padding-top:8px;}
  .paid-section{margin-top:12px;font-size:13px;}
  .footer{text-align:center;font-size:11px;color:#999;margin-top:20px;}
</style>
</head>
<body>
  <h1>${shopName}</h1>
  <div class="shop-info">${shopAddress ? shopAddress + '<br>' : ''}${shopPhone || ''}</div>
  <div class="invoice-info">
    <div><strong>${sale.invoice_number}</strong></div>
    <div>${new Date(sale.created_at).toLocaleDateString('en-PK')}</div>
  </div>
  ${customer ? `<div style="margin-bottom:10px;font-size:13px;">Customer: <strong>${customer.name}</strong>${customer.phone ? ' | ' + customer.phone : ''}</div>` : ''}
  <table>
    <thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Price</th><th style="text-align:right">Total</th></tr></thead>
    <tbody>
      ${itemsHtml}
      ${discountsHtml}
      ${taxesHtml}
      <tr class="total-row">
        <td colspan="3">Grand Total</td>
        <td style="text-align:right">PKR ${sale.grand_total.toFixed(0)}</td>
      </tr>
    </tbody>
  </table>
  <div class="paid-section">
    <div>Paid: PKR ${sale.paid_amount.toFixed(0)}</div>
    ${remainingBalance > 0 ? `<div style="color:red">Balance Due: PKR ${remainingBalance.toFixed(0)}</div>` : ''}
    ${sale.paid_amount > sale.grand_total ? `<div>Change: PKR ${(sale.paid_amount - sale.grand_total).toFixed(0)}</div>` : ''}
  </div>
  <div class="footer">Thank you for your business!</div>
</body>
</html>`;
    };

    const handlePrint = async () => {
        try {
            await Print.printAsync({ html: generateHTML() });
        } catch {
            Alert.alert('Print Error', 'Could not print the receipt.');
        }
    };

    const handleShare = async () => {
        try {
            const { uri } = await Print.printToFileAsync({ html: generateHTML() });
            await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: `Receipt ${sale?.invoice_number}` });
        } catch {
            Alert.alert('Share Error', 'Could not share the receipt.');
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: colors.secondaryText }}>Loading...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!sale) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md }}>
                    <MaterialIcons name="error-outline" size={48} color={colors.danger} />
                    <Text style={{ color: colors.text, fontSize: FontSizes.lg }}>Bill not found</Text>
                    <TouchableOpacity onPress={() => router.back()}>
                        <Text style={{ color: colors.tint }}>Go back</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
                    <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <View style={styles.headerCenter}>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>{sale.invoice_number}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: sale.status === 'completed' ? colors.success + '20' : colors.danger + '20' }]}>
                        <Text style={[styles.statusText, { color: sale.status === 'completed' ? colors.success : colors.danger }]}>
                            {sale.status.toUpperCase()}
                        </Text>
                    </View>
                </View>
                <View style={styles.headerActions}>
                    <TouchableOpacity onPress={handleShare} style={styles.iconBtn}>
                        <MaterialIcons name="share" size={22} color={colors.tint} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handlePrint} style={styles.iconBtn}>
                        <MaterialIcons name="print" size={22} color={colors.tint} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                {/* Shop + Invoice info */}
                <View style={[styles.receiptHeader, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={[styles.shopName, { color: colors.text }]}>{shopName}</Text>
                    {shopAddress ? <Text style={[styles.shopDetail, { color: colors.secondaryText }]}>{shopAddress}</Text> : null}
                    {shopPhone ? <Text style={[styles.shopDetail, { color: colors.secondaryText }]}>{shopPhone}</Text> : null}
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    <View style={styles.metaRow}>
                        <Text style={[styles.metaLabel, { color: colors.secondaryText }]}>Date</Text>
                        <Text style={[styles.metaValue, { color: colors.text }]}>
                            {new Date(sale.created_at).toLocaleString('en-PK')}
                        </Text>
                    </View>
                    {customer && (
                        <View style={styles.metaRow}>
                            <Text style={[styles.metaLabel, { color: colors.secondaryText }]}>Customer</Text>
                            <Text style={[styles.metaValue, { color: colors.text }]}>
                                {customer.name}{customer.phone ? ` (${customer.phone})` : ''}
                            </Text>
                        </View>
                    )}
                </View>

                {/* Items */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>Items</Text>
                    {items.map(item => (
                        <View key={item.id} style={styles.itemRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.itemName, { color: colors.text }]}>{item.product_name}</Text>
                                <Text style={[styles.itemSub, { color: colors.secondaryText }]}>
                                    {item.quantity} × PKR {item.unit_price.toFixed(0)}
                                    {item.discount_amount > 0 ? ` − PKR ${item.discount_amount.toFixed(0)}` : ''}
                                    {item.tax_percent > 0 ? ` + ${item.tax_percent}% tax` : ''}
                                </Text>
                            </View>
                            <Text style={[styles.itemTotal, { color: colors.text }]}>PKR {item.total.toFixed(0)}</Text>
                        </View>
                    ))}
                </View>

                {/* Discounts */}
                {discounts.length > 0 && (
                    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.cardTitle, { color: colors.text }]}>Discounts Applied</Text>
                        {discounts.map(d => (
                            <View key={d.id} style={styles.summaryRow}>
                                <Text style={[styles.summaryLabel, { color: colors.success }]}>
                                    {d.name} ({d.type === 'percent' ? `${d.value}%` : `PKR ${d.value}`})
                                </Text>
                                <Text style={[styles.summaryValue, { color: colors.success }]}>- PKR {d.amount.toFixed(0)}</Text>
                            </View>
                        ))}
                    </View>
                )}

                {/* Taxes */}
                {taxes.length > 0 && (
                    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                        <Text style={[styles.cardTitle, { color: colors.text }]}>Taxes Applied</Text>
                        {taxes.map(t => (
                            <View key={t.id} style={styles.summaryRow}>
                                <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>
                                    {t.name} ({t.percent}%)
                                </Text>
                                <Text style={[styles.summaryValue, { color: colors.text }]}>+ PKR {t.amount.toFixed(0)}</Text>
                            </View>
                        ))}
                    </View>
                )}

                {/* Totals */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.summaryRow}>
                        <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>Subtotal</Text>
                        <Text style={[styles.summaryValue, { color: colors.text }]}>PKR {sale.subtotal.toFixed(0)}</Text>
                    </View>
                    {sale.discount_amount > 0 && (
                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, { color: colors.success }]}>Total Discount</Text>
                            <Text style={[styles.summaryValue, { color: colors.success }]}>- PKR {sale.discount_amount.toFixed(0)}</Text>
                        </View>
                    )}
                    {sale.tax_amount > 0 && (
                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>Total Tax</Text>
                            <Text style={[styles.summaryValue, { color: colors.text }]}>+ PKR {sale.tax_amount.toFixed(0)}</Text>
                        </View>
                    )}
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    <View style={styles.summaryRow}>
                        <Text style={[styles.totalLabel, { color: colors.text }]}>Grand Total</Text>
                        <Text style={[styles.totalValue, { color: colors.tint }]}>PKR {sale.grand_total.toFixed(0)}</Text>
                    </View>
                </View>

                {/* Payment History */}
                <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <View style={styles.cardHeader}>
                        <Text style={[styles.cardTitle, { color: colors.text }]}>Payment History</Text>
                        {remainingBalance > 0 && (
                            <TouchableOpacity
                                style={[styles.addPayBtn, { backgroundColor: colors.tint }]}
                                onPress={() => setShowAddPayment(true)}>
                                <MaterialIcons name="add" size={16} color="#FFF" />
                                <Text style={styles.addPayBtnText}>Add Payment</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {payments.length === 0 ? (
                        <Text style={[styles.emptyText, { color: colors.secondaryText }]}>No payments recorded</Text>
                    ) : (
                        payments.map(p => (
                            <View key={p.id} style={[styles.paymentRow, { borderBottomColor: colors.border }]}>
                                <View style={[styles.payIcon, { backgroundColor: colors.success + '15' }]}>
                                    <MaterialIcons name="payments" size={16} color={colors.success} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.payMethod, { color: colors.text }]}>{METHOD_LABELS[p.method as PayMethod] ?? p.method}</Text>
                                    {p.note && <Text style={[styles.payNote, { color: colors.secondaryText }]}>{p.note}</Text>}
                                    <Text style={[styles.payDate, { color: colors.secondaryText }]}>
                                        {new Date(p.created_at).toLocaleString('en-PK')}
                                    </Text>
                                </View>
                                <Text style={[styles.payAmount, { color: colors.success }]}>PKR {p.amount.toFixed(0)}</Text>
                            </View>
                        ))
                    )}

                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    <View style={styles.summaryRow}>
                        <Text style={[styles.summaryLabel, { color: colors.secondaryText }]}>Total Paid</Text>
                        <Text style={[styles.summaryValue, { color: colors.success }]}>PKR {sale.paid_amount.toFixed(0)}</Text>
                    </View>
                    {remainingBalance > 0 && (
                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, { color: colors.danger }]}>Balance Due</Text>
                            <Text style={[styles.summaryValue, { color: colors.danger }]}>PKR {remainingBalance.toFixed(0)}</Text>
                        </View>
                    )}
                    {sale.paid_amount > sale.grand_total && (
                        <View style={styles.summaryRow}>
                            <Text style={[styles.summaryLabel, { color: colors.success }]}>Change Given</Text>
                            <Text style={[styles.summaryValue, { color: colors.success }]}>PKR {sale.change_amount.toFixed(0)}</Text>
                        </View>
                    )}
                </View>

                <View style={{ height: 40 }} />
            </ScrollView>

            {/* Print / Share / Return Buttons */}
            <View style={[styles.bottomBar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
                <TouchableOpacity style={[styles.bottomBtn, { borderColor: colors.tint }]} onPress={handleShare}>
                    <MaterialIcons name="share" size={20} color={colors.tint} />
                    <Text style={[styles.bottomBtnText, { color: colors.tint }]}>Share</Text>
                </TouchableOpacity>
                {sale?.status === 'completed' && (
                    <TouchableOpacity
                        style={[styles.bottomBtn, { borderColor: colors.danger }]}
                        onPress={() => router.push({ pathname: '/return/[id]', params: { id: sale.id } } as any)}>
                        <MaterialIcons name="undo" size={20} color={colors.danger} />
                        <Text style={[styles.bottomBtnText, { color: colors.danger }]}>Return</Text>
                    </TouchableOpacity>
                )}
                <TouchableOpacity style={[styles.bottomBtnFill, { backgroundColor: colors.tint }]} onPress={handlePrint}>
                    <MaterialIcons name="print" size={20} color="#FFF" />
                    <Text style={styles.bottomBtnFillText}>Print Receipt</Text>
                </TouchableOpacity>
            </View>

            {/* Add Payment Modal */}
            <Modal visible={showAddPayment} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAddPayment(false)}>
                <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
                    <View style={[styles.modalHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                        <TouchableOpacity onPress={() => setShowAddPayment(false)}>
                            <MaterialIcons name="close" size={26} color={colors.text} />
                        </TouchableOpacity>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>Add Payment</Text>
                        <View style={{ width: 26 }} />
                    </View>
                    <ScrollView contentContainerStyle={styles.modalContent}>
                        <Text style={[styles.modalSubtitle, { color: colors.secondaryText }]}>
                            Balance Due: PKR {remainingBalance.toFixed(0)}
                        </Text>
                        <Text style={[styles.fieldLabel, { color: colors.text }]}>Payment Method</Text>
                        <View style={styles.methodRow}>
                            {(['cash', 'card', 'bank_transfer'] as PayMethod[]).map(m => (
                                <TouchableOpacity
                                    key={m}
                                    style={[styles.methodChip, { borderColor: addPayMethod === m ? colors.tint : colors.border, backgroundColor: addPayMethod === m ? colors.tint + '15' : 'transparent' }]}
                                    onPress={() => setAddPayMethod(m)}>
                                    <Text style={[styles.methodChipText, { color: addPayMethod === m ? colors.tint : colors.secondaryText }]}>
                                        {METHOD_LABELS[m]}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <Text style={[styles.fieldLabel, { color: colors.text }]}>Amount</Text>
                        <View style={[styles.amountBox, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                            <Text style={[styles.currencyText, { color: colors.secondaryText }]}>PKR</Text>
                            <TextInput
                                style={[styles.amountTextInput, { color: colors.text }]}
                                keyboardType="numeric"
                                placeholder={remainingBalance.toFixed(0)}
                                placeholderTextColor={colors.secondaryText}
                                value={addPayAmount}
                                onChangeText={setAddPayAmount}
                                autoFocus
                            />
                        </View>

                        <Text style={[styles.fieldLabel, { color: colors.text }]}>Note (optional)</Text>
                        <TextInput
                            style={[styles.noteInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.surface }]}
                            placeholder="Payment note..."
                            placeholderTextColor={colors.secondaryText}
                            value={addPayNote}
                            onChangeText={setAddPayNote}
                        />

                        <TouchableOpacity
                            style={[styles.confirmBtn, { backgroundColor: addingPayment ? colors.border : colors.tint }]}
                            onPress={handleAddPayment}
                            disabled={addingPayment}>
                            <Text style={styles.confirmBtnText}>{addingPayment ? 'Recording...' : 'Record Payment'}</Text>
                        </TouchableOpacity>
                    </ScrollView>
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
    },
    iconBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    headerCenter: { flex: 1, alignItems: 'center', gap: 4 },
    headerTitle: { fontSize: FontSizes.md, fontWeight: '700' },
    statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
    statusText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
    headerActions: { flexDirection: 'row' },
    content: { padding: Spacing.md, gap: Spacing.sm },
    receiptHeader: {
        borderRadius: BorderRadius.md,
        borderWidth: 1,
        padding: Spacing.md,
        alignItems: 'center',
        gap: 4,
    },
    shopName: { fontSize: FontSizes.lg, fontWeight: '700' },
    shopDetail: { fontSize: FontSizes.xs },
    divider: { height: 1, width: '100%', marginVertical: Spacing.xs },
    metaRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
    metaLabel: { fontSize: FontSizes.xs },
    metaValue: { fontSize: FontSizes.xs, fontWeight: '600', maxWidth: '60%', textAlign: 'right' },
    card: { borderRadius: BorderRadius.md, borderWidth: 1, padding: Spacing.md, gap: Spacing.xs },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.xs },
    cardTitle: { fontSize: FontSizes.md, fontWeight: '700' },
    itemRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: 'transparent' },
    itemName: { fontSize: FontSizes.sm, fontWeight: '600' },
    itemSub: { fontSize: 11, marginTop: 2 },
    itemTotal: { fontSize: FontSizes.sm, fontWeight: '700' },
    summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 },
    summaryLabel: { fontSize: FontSizes.sm },
    summaryValue: { fontSize: FontSizes.sm, fontWeight: '600' },
    totalLabel: { fontSize: FontSizes.lg, fontWeight: '700' },
    totalValue: { fontSize: FontSizes.lg, fontWeight: '700' },
    addPayBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: Spacing.sm,
        paddingVertical: 5,
        borderRadius: BorderRadius.sm,
    },
    addPayBtnText: { color: '#FFF', fontSize: FontSizes.xs, fontWeight: '700' },
    emptyText: { fontSize: FontSizes.sm, textAlign: 'center', paddingVertical: Spacing.sm },
    paymentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm, borderBottomWidth: 1, gap: Spacing.sm },
    payIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    payMethod: { fontSize: FontSizes.sm, fontWeight: '600' },
    payNote: { fontSize: 11 },
    payDate: { fontSize: 11, marginTop: 2 },
    payAmount: { fontSize: FontSizes.md, fontWeight: '700' },
    bottomBar: {
        flexDirection: 'row',
        gap: Spacing.sm,
        padding: Spacing.md,
        paddingBottom: Platform.OS === 'ios' ? Spacing.xl : Spacing.md,
        borderTopWidth: 1,
    },
    bottomBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.xs,
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
        borderWidth: 1.5,
    },
    bottomBtnText: { fontWeight: '700' },
    bottomBtnFill: {
        flex: 2,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.xs,
        padding: Spacing.md,
        borderRadius: BorderRadius.md,
    },
    bottomBtnFillText: { color: '#FFF', fontWeight: '700' },
    modalContainer: { flex: 1 },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: Spacing.md,
        borderBottomWidth: 1,
    },
    modalTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
    modalContent: { padding: Spacing.md, gap: Spacing.md },
    modalSubtitle: { fontSize: FontSizes.md, textAlign: 'center' },
    fieldLabel: { fontSize: FontSizes.sm, fontWeight: '600' },
    methodRow: { flexDirection: 'row', gap: Spacing.sm },
    methodChip: {
        flex: 1,
        borderWidth: 1.5,
        borderRadius: BorderRadius.sm,
        padding: Spacing.sm,
        alignItems: 'center',
    },
    methodChipText: { fontWeight: '600', fontSize: FontSizes.sm },
    amountBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.md,
        height: 56,
    },
    currencyText: { fontSize: FontSizes.lg, fontWeight: '600', marginRight: Spacing.xs },
    amountTextInput: { flex: 1, fontSize: FontSizes.xl, fontWeight: '700' },
    noteInput: {
        borderWidth: 1,
        borderRadius: BorderRadius.sm,
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        fontSize: FontSizes.sm,
    },
    confirmBtn: {
        borderRadius: BorderRadius.md,
        padding: Spacing.md,
        alignItems: 'center',
        marginTop: Spacing.sm,
    },
    confirmBtnText: { color: '#FFF', fontWeight: '700', fontSize: FontSizes.md },
});
