import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useSidebar } from '@/contexts/sidebar-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useSwipeNavigation } from '@/hooks/use-swipe-navigation';
import { EXPENSE_CATEGORIES, createExpense } from '@/services/expenses';
import { getHeldOrders } from '@/services/held-orders';
import { getCashInHand } from '@/services/inventory';
import { getTotalPayables, getTotalReceivables } from '@/services/ledger';
import { getLowStockProducts } from '@/services/products';
import { getTodayProfit, getTodaySalesTotal } from '@/services/sales';
import type { DashboardData, HeldOrder, Product } from '@/types';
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

export default function DashboardScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { toggle: toggleSidebar, open: openSidebar } = useSidebar();
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const [data, setData] = useState<DashboardData>({
    todaySales: 0,
    todayProfit: 0,
    totalReceivables: 0,
    totalPayables: 0,
    lowStockCount: 0,
    cashInHand: 0,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [heldOrders, setHeldOrders] = useState<HeldOrder[]>([]);
  const [lowStockItems, setLowStockItems] = useState<Product[]>([]);

  // Expense modal
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState(EXPENSE_CATEGORIES[0]?.value ?? 'other');
  const [expenseNote, setExpenseNote] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);

  const swipeHandlers = useSwipeNavigation(
    () => router.replace('/(tabs)/inventory'),
    () => openSidebar(),
  );

  const loadData = useCallback(async () => {
    try {
      const [sales, profit, receivables, payables, lowStock, cash, held] = await Promise.all([
        getTodaySalesTotal(),
        getTodayProfit(),
        getTotalReceivables(),
        getTotalPayables(),
        getLowStockProducts(),
        getCashInHand(),
        user ? getHeldOrders(user.id) : Promise.resolve([]),
      ]);
      setData({
        todaySales: sales,
        todayProfit: profit,
        totalReceivables: receivables,
        totalPayables: payables,
        lowStockCount: lowStock.length,
        cashInHand: cash,
      });
      setHeldOrders(held);
      setLowStockItems(lowStock);
    } catch (e) {
      console.error('Failed to load dashboard:', e);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }, [loadData]);

  const formatCurrency = (amount: number) => `PKR ${amount.toLocaleString('en-PK', { minimumFractionDigits: 0 })}`;

  const handleSaveExpense = async () => {
    const amount = parseFloat(expenseAmount);
    if (!amount || amount <= 0) {
      Alert.alert('Invalid Amount', 'Enter a valid expense amount.');
      return;
    }
    setSavingExpense(true);
    try {
      await createExpense({
        category: expenseCategory as any,
        amount,
        description: expenseNote.trim() || undefined,
        userId: user!.id,
      });
      setShowExpenseModal(false);
      setExpenseAmount('');
      setExpenseNote('');
      setExpenseCategory(EXPENSE_CATEGORIES[0]?.value ?? 'other');
      await loadData();
      Alert.alert('Saved', 'Expense recorded successfully.');
    } catch {
      Alert.alert('Error', 'Failed to save expense.');
    } finally {
      setSavingExpense(false);
    }
  };

  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: colors.background }]} {...swipeHandlers}>
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={toggleSidebar} style={styles.menuBtn}>
            <MaterialIcons name="menu" size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={{ flex: 1, marginHorizontal: Spacing.sm }}>
            <Text style={[styles.greeting, { color: colors.secondaryText }]}>Welcome back,</Text>
            <Text style={[styles.userName, { color: colors.text }]}>{user?.name ?? 'User'}</Text>
          </View>
          <TouchableOpacity onPress={logout} style={[styles.logoutBtn, { backgroundColor: colors.surface }]}>
            <MaterialIcons name="logout" size={22} color={colors.danger} />
          </TouchableOpacity>
        </View>

        {/* Stat Cards */}
        <View style={styles.statsGrid}>
          {/* Non-tappable cards */}
          {[
            { title: "Today's Sales", value: formatCurrency(data.todaySales), icon: 'trending-up', color: colors.success + '15', iconColor: colors.success, route: null },
            { title: "Today's Profit", value: formatCurrency(data.todayProfit), icon: 'attach-money', color: colors.info + '15', iconColor: colors.info, route: null },
            { title: 'Receivables', value: formatCurrency(data.totalReceivables), icon: 'call-received', color: colors.warning + '15', iconColor: colors.warning, route: '/(tabs)/ledger' },
            { title: 'Payables', value: formatCurrency(data.totalPayables), icon: 'call-made', color: colors.danger + '15', iconColor: colors.danger, route: '/(tabs)/ledger' },
            { title: 'Low Stock', value: String(data.lowStockCount), icon: 'warning', color: data.lowStockCount > 0 ? colors.danger + '15' : colors.success + '15', iconColor: data.lowStockCount > 0 ? colors.danger : colors.success, route: '/(tabs)/inventory?tab=lowstock' },
            { title: 'Cash in Hand', value: formatCurrency(data.cashInHand), icon: 'account-balance-wallet', color: colors.tint + '15', iconColor: colors.tint, route: null },
          ].map((card, idx) => (
            <TouchableOpacity
              key={idx}
              style={[styles.statCard, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
              onPress={card.route ? () => router.push(card.route as any) : undefined}
              activeOpacity={card.route ? 0.7 : 1}>
              <View style={[styles.statIcon, { backgroundColor: card.color }]}>
                <MaterialIcons name={card.icon as any} size={24} color={card.iconColor} />
              </View>
              <Text style={[styles.statValue, { color: colors.text }]}>{card.value}</Text>
              <Text style={[styles.statTitle, { color: colors.secondaryText }]}>{card.title}</Text>
              {card.route && (
                <MaterialIcons name="chevron-right" size={14} color={colors.secondaryText} style={{ position: 'absolute', top: Spacing.sm, right: Spacing.sm }} />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Held Orders */}
        {heldOrders.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>On Hold ({heldOrders.length})</Text>
            <View style={[styles.heldOrdersCard, { backgroundColor: colors.surface, borderColor: colors.warning + '50' }]}>
              {heldOrders.map((ho, idx) => (
                <TouchableOpacity
                  key={ho.id}
                  style={[styles.heldOrderRow, idx < heldOrders.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
                  onPress={() => router.push('/new-order' as any)}
                  activeOpacity={0.7}>
                  <View style={[styles.heldIcon, { backgroundColor: colors.warning + '15' }]}>
                    <MaterialIcons name="pause-circle" size={20} color={colors.warning} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.heldLabel, { color: colors.text }]}>{ho.label ?? `Order #${idx + 1}`}</Text>
                    <Text style={[styles.heldSub, { color: colors.secondaryText }]}>
                      {ho.customer_name ?? 'Walk-in'} · PKR {ho.grand_total.toFixed(0)}
                    </Text>
                  </View>
                  <MaterialIcons name="play-circle" size={24} color={colors.tint} />
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* Quick Actions */}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Quick Actions</Text>
        <View style={styles.quickActions}>
          <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.push('/(tabs)/pos' as any)}
            activeOpacity={0.7}>
            <View style={[styles.quickActionIcon, { backgroundColor: colors.success + '15' }]}>
              <MaterialIcons name="add-shopping-cart" size={28} color={colors.success} />
            </View>
            <Text style={[styles.quickActionText, { color: colors.text }]}>New Sale</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => setShowExpenseModal(true)}
            activeOpacity={0.7}>
            <View style={[styles.quickActionIcon, { backgroundColor: colors.warning + '15' }]}>
              <MaterialIcons name="receipt-long" size={28} color={colors.warning} />
            </View>
            <Text style={[styles.quickActionText, { color: colors.text }]}>Add Expense</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.push('/purchase/new' as any)}
            activeOpacity={0.7}>
            <View style={[styles.quickActionIcon, { backgroundColor: colors.info + '15' }]}>
              <MaterialIcons name="local-shipping" size={28} color={colors.info} />
            </View>
            <Text style={[styles.quickActionText, { color: colors.text }]}>New Purchase</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickAction, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}
            onPress={() => router.push('/eod' as any)}
            activeOpacity={0.7}>
            <View style={[styles.quickActionIcon, { backgroundColor: colors.tint + '15' }]}>
              <MaterialIcons name="nights-stay" size={28} color={colors.tint} />
            </View>
            <Text style={[styles.quickActionText, { color: colors.text }]}>End of Day</Text>
          </TouchableOpacity>
        </View>

        {/* Low Stock Preview */}
        {lowStockItems.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Needs Reorder ({lowStockItems.length})
            </Text>
            <View style={[styles.lowStockCard, { backgroundColor: colors.danger + '08', borderColor: colors.danger + '30' }]}>
              {lowStockItems.slice(0, 5).map((p, idx) => (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.lowStockRow, idx < Math.min(lowStockItems.length, 5) - 1 && { borderBottomWidth: 1, borderBottomColor: colors.danger + '20' }]}
                  onPress={() => router.push('/purchase/new' as any)}
                  activeOpacity={0.7}>
                  <View style={[styles.lowStockDot, { backgroundColor: p.quantity_in_stock <= 0 ? colors.danger : colors.warning }]} />
                  <Text style={[styles.lowStockName, { color: colors.text }]} numberOfLines={1}>{p.name}</Text>
                  <Text style={[styles.lowStockQty, { color: p.quantity_in_stock <= 0 ? colors.danger : colors.warning }]}>
                    {p.quantity_in_stock <= 0 ? 'Out of stock' : `${p.quantity_in_stock} ${p.unit_type} left`}
                  </Text>
                </TouchableOpacity>
              ))}
              {lowStockItems.length > 5 && (
                <TouchableOpacity style={styles.lowStockMore} onPress={() => router.push('/(tabs)/inventory?tab=lowstock' as any)}>
                  <Text style={[styles.lowStockMoreText, { color: colors.danger }]}>+{lowStockItems.length - 5} more → View all</Text>
                </TouchableOpacity>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Expense Quick-Entry Modal */}
      <Modal visible={showExpenseModal} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowExpenseModal(false)}>
        <SafeAreaView style={[styles.modalContainer, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setShowExpenseModal(false)}>
              <MaterialIcons name="close" size={26} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Quick Expense</Text>
            <TouchableOpacity onPress={handleSaveExpense} disabled={savingExpense}>
              <Text style={[styles.modalSave, { color: savingExpense ? colors.secondaryText : colors.tint }]}>
                {savingExpense ? 'Saving...' : 'Save'}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            {/* Amount */}
            <Text style={[styles.fieldLabel, { color: colors.secondaryText }]}>Amount (PKR)</Text>
            <TextInput
              style={[styles.fieldInput, { borderColor: colors.border, backgroundColor: colors.surface, color: colors.text }]}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={colors.secondaryText}
              value={expenseAmount}
              onChangeText={setExpenseAmount}
              autoFocus
            />

            {/* Category */}
            <Text style={[styles.fieldLabel, { color: colors.secondaryText }]}>Category</Text>
            <View style={styles.categoryGrid}>
              {EXPENSE_CATEGORIES.map(cat => (
                <TouchableOpacity
                  key={cat.value}
                  style={[styles.categoryChip, {
                    backgroundColor: expenseCategory === cat.value ? colors.tint + '20' : colors.surface,
                    borderColor: expenseCategory === cat.value ? colors.tint : colors.border,
                  }]}
                  onPress={() => setExpenseCategory(cat.value)}>
                  <Text style={[styles.categoryChipText, { color: expenseCategory === cat.value ? colors.tint : colors.text }]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Note */}
            <Text style={[styles.fieldLabel, { color: colors.secondaryText }]}>Note (optional)</Text>
            <TextInput
              style={[styles.fieldInput, styles.fieldTextArea, { borderColor: colors.border, backgroundColor: colors.surface, color: colors.text }]}
              placeholder="Description..."
              placeholderTextColor={colors.secondaryText}
              value={expenseNote}
              onChangeText={setExpenseNote}
              multiline
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  menuBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
  greeting: {
    fontSize: FontSizes.sm,
  },
  userName: {
    fontSize: FontSizes.xl,
    fontWeight: '700',
  },
  logoutBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  statCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.md,
  },
  statIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  statValue: {
    fontSize: FontSizes.lg,
    fontWeight: '700',
  },
  statTitle: {
    fontSize: FontSizes.xs,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: FontSizes.lg,
    fontWeight: '700',
    marginBottom: Spacing.md,
  },
  heldOrdersCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginBottom: Spacing.lg,
    overflow: 'hidden',
  },
  heldOrderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  heldIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heldLabel: { fontSize: FontSizes.sm, fontWeight: '600' },
  heldSub: { fontSize: FontSizes.xs, marginTop: 2 },
  quickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  quickAction: {
    width: '48%',
    flexGrow: 1,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.md,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  quickActionIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionText: {
    fontSize: FontSizes.sm,
    fontWeight: '600',
    textAlign: 'center',
  },
  // Modal styles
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
  fieldLabel: { fontSize: FontSizes.xs, fontWeight: '600', marginTop: Spacing.sm, textTransform: 'uppercase' },
  fieldInput: {
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: FontSizes.md,
    marginTop: Spacing.xs,
  },
  fieldTextArea: { minHeight: 80, textAlignVertical: 'top' },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginTop: Spacing.xs },
  categoryChip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
  },
  categoryChipText: { fontSize: FontSizes.xs, fontWeight: '600' },
  // Low-stock preview
  lowStockCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
  },
  lowStockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  lowStockDot: { width: 8, height: 8, borderRadius: 4 },
  lowStockName: { flex: 1, fontSize: FontSizes.sm, fontWeight: '600' },
  lowStockQty: { fontSize: FontSizes.xs, fontWeight: '600' },
  lowStockMore: { paddingVertical: Spacing.sm, alignItems: 'center' },
  lowStockMoreText: { fontSize: FontSizes.xs, fontWeight: '700' },
});
