import { Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { createExpense, EXPENSE_CATEGORIES, recordOtherIncome } from '@/services/expenses';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
    Animated,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarcodeScanner } from './barcode-scanner';

type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

interface SubFabProps {
    label: string;
    icon: IconName;
    bg: string;
    iconColor: string;
    onPress: () => void;
    anim: {
        scale: Animated.AnimatedInterpolation<number>;
        opacity: Animated.AnimatedInterpolation<number>;
        translateY: Animated.AnimatedInterpolation<number>;
    };
    active: boolean;
}

function SubFab({ label, icon, bg, iconColor, onPress, anim, active }: SubFabProps) {
    return (
        <Animated.View
            style={[
                styles.subFabRow,
                { transform: [{ scale: anim.scale }, { translateY: anim.translateY }], opacity: anim.opacity },
            ]}
            pointerEvents={active ? 'auto' : 'none'}>
            <Text style={styles.fabLabelBase}>{label}</Text>
            <TouchableOpacity
                style={[styles.subFab, { backgroundColor: bg }]}
                onPress={onPress}
                activeOpacity={0.8}>
                <MaterialIcons name={icon} size={22} color={iconColor} />
            </TouchableOpacity>
        </Animated.View>
    );
}

export function FloatingFabs() {
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const { user } = useAuth();

    const [scannerVisible, setScannerVisible] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const animation = useRef(new Animated.Value(0)).current;

    // Expense modal
    const [showExpenseModal, setShowExpenseModal] = useState(false);
    const [expCategory, setExpCategory] = useState('miscellaneous');
    const [expAmount, setExpAmount] = useState('');
    const [expDesc, setExpDesc] = useState('');
    const [expSaving, setExpSaving] = useState(false);

    // Income modal
    const [showIncomeModal, setShowIncomeModal] = useState(false);
    const [incDesc, setIncDesc] = useState('');
    const [incAmount, setIncAmount] = useState('');
    const [incSaving, setIncSaving] = useState(false);

    const collapse = () => {
        setExpanded(false);
        Animated.spring(animation, { toValue: 0, useNativeDriver: true, tension: 80, friction: 8 }).start();
    };

    const toggleExpand = () => {
        const toValue = expanded ? 0 : 1;
        setExpanded(!expanded);
        Animated.spring(animation, { toValue, useNativeDriver: true, tension: 80, friction: 8 }).start();
    };

    // Staggered animation: index 0 = closest to main button (appears first)
    const makeAnim = (stagger: number) => ({
        scale: animation.interpolate({
            inputRange: [0, stagger, Math.min(stagger + 0.5, 1), 1],
            outputRange: [0.3, 0.3, 1, 1],
        }),
        opacity: animation.interpolate({
            inputRange: [0, stagger, Math.min(stagger + 0.3, 1), 1],
            outputRange: [0, 0, 1, 1],
        }),
        translateY: animation.interpolate({ inputRange: [0, 1], outputRange: [15, 0] }),
    });

    const anims = [0, 0.1, 0.2, 0.3, 0.45].map(makeAnim);
    const rotation = animation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] });

    const handleScanReceipt = (barcode: string) => {
        setScannerVisible(false);
        collapse();
        router.push({ pathname: '/bill/lookup', params: { barcode } } as any);
    };

    const openExpenseModal = () => {
        collapse();
        setExpCategory('miscellaneous');
        setExpAmount('');
        setExpDesc('');
        setShowExpenseModal(true);
    };

    const saveExpense = async () => {
        if (!expAmount || parseFloat(expAmount) <= 0) return;
        setExpSaving(true);
        try {
            await createExpense({
                category: expCategory as Parameters<typeof createExpense>[0]['category'],
                amount: parseFloat(expAmount),
                description: expDesc || undefined,
                userId: user!.id,
            });
            setShowExpenseModal(false);
        } finally {
            setExpSaving(false);
        }
    };

    const openIncomeModal = () => {
        collapse();
        setIncDesc('');
        setIncAmount('');
        setShowIncomeModal(true);
    };

    const saveIncome = async () => {
        if (!incAmount || parseFloat(incAmount) <= 0) return;
        setIncSaving(true);
        try {
            await recordOtherIncome({
                amount: parseFloat(incAmount),
                description: incDesc || undefined,
                userId: user!.id,
            });
            setShowIncomeModal(false);
        } finally {
            setIncSaving(false);
        }
    };

    return (
        <>
            <View
                style={[styles.container, { bottom: insets.bottom + Spacing.lg }]}
                pointerEvents="box-none">

                {/* Sub-FABs: top = furthest from button, bottom = closest */}
                <SubFab label="Scan Receipt" icon="qr-code-scanner" bg={colors.surface} iconColor={colors.tint}
                    onPress={() => { setScannerVisible(true); }} anim={anims[4]} active={expanded} />
                <SubFab label="New Income" icon="trending-up" bg="#0D9488" iconColor="#FFF"
                    onPress={openIncomeModal} anim={anims[3]} active={expanded} />
                <SubFab label="New Expense" icon="money-off" bg={colors.danger} iconColor="#FFF"
                    onPress={openExpenseModal} anim={anims[2]} active={expanded} />
                <SubFab label="New Purchase" icon="local-shipping" bg={colors.warning} iconColor="#FFF"
                    onPress={() => { collapse(); router.push('/purchase/new' as any); }} anim={anims[1]} active={expanded} />
                <SubFab label="New Order" icon="add-shopping-cart" bg={colors.success} iconColor="#FFF"
                    onPress={() => { collapse(); router.push('/new-order' as any); }} anim={anims[0]} active={expanded} />

                {/* Main FAB */}
                <TouchableOpacity
                    style={[styles.mainFab, { backgroundColor: colors.tint }]}
                    onPress={toggleExpand}
                    activeOpacity={0.85}>
                    <Animated.View style={{ transform: [{ rotate: rotation }] }}>
                        <MaterialIcons name="add" size={28} color="#FFF" />
                    </Animated.View>
                </TouchableOpacity>
            </View>

            {/* Barcode scanner */}
            <BarcodeScanner
                visible={scannerVisible}
                onScanned={handleScanReceipt}
                onClose={() => setScannerVisible(false)}
            />

            {/* Expense Modal */}
            <Modal visible={showExpenseModal} transparent animationType="slide" onRequestClose={() => setShowExpenseModal(false)}>
                <View style={styles.overlay}>
                    <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.sheetTitle, { color: colors.text }]}>New Expense</Text>

                        <Text style={[styles.sheetLabel, { color: colors.secondaryText }]}>Category</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                            <View style={styles.chipRow}>
                                {EXPENSE_CATEGORIES.map(c => (
                                    <TouchableOpacity
                                        key={c.value}
                                        style={[styles.chip, { backgroundColor: expCategory === c.value ? colors.tint : colors.background, borderColor: expCategory === c.value ? colors.tint : colors.border }]}
                                        onPress={() => setExpCategory(c.value)}>
                                        <Text style={{ color: expCategory === c.value ? '#FFF' : colors.text, fontSize: FontSizes.sm, fontWeight: '600' }}>
                                            {c.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </ScrollView>

                        <Text style={[styles.sheetLabel, { color: colors.secondaryText }]}>Amount</Text>
                        <TextInput
                            style={[styles.sheetInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                            placeholder="0.00" placeholderTextColor={colors.secondaryText}
                            keyboardType="decimal-pad" value={expAmount} onChangeText={setExpAmount}
                        />

                        <Text style={[styles.sheetLabel, { color: colors.secondaryText }]}>Description (optional)</Text>
                        <TextInput
                            style={[styles.sheetInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                            placeholder="e.g. Electricity bill" placeholderTextColor={colors.secondaryText}
                            value={expDesc} onChangeText={setExpDesc}
                        />

                        <View style={styles.sheetActions}>
                            <TouchableOpacity style={[styles.sheetBtn, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={() => setShowExpenseModal(false)}>
                                <Text style={[styles.sheetBtnText, { color: colors.text }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.sheetBtn, { backgroundColor: expSaving || !expAmount ? colors.border : colors.danger }]} onPress={saveExpense} disabled={expSaving || !expAmount}>
                                <Text style={[styles.sheetBtnText, { color: '#FFF' }]}>Save Expense</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Income Modal */}
            <Modal visible={showIncomeModal} transparent animationType="slide" onRequestClose={() => setShowIncomeModal(false)}>
                <View style={styles.overlay}>
                    <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
                        <Text style={[styles.sheetTitle, { color: colors.text }]}>Record Other Income</Text>

                        <Text style={[styles.sheetLabel, { color: colors.secondaryText }]}>Amount</Text>
                        <TextInput
                            style={[styles.sheetInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                            placeholder="0.00" placeholderTextColor={colors.secondaryText}
                            keyboardType="decimal-pad" value={incAmount} onChangeText={setIncAmount}
                        />

                        <Text style={[styles.sheetLabel, { color: colors.secondaryText }]}>Description</Text>
                        <TextInput
                            style={[styles.sheetInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                            placeholder="e.g. Rental income, commission..." placeholderTextColor={colors.secondaryText}
                            value={incDesc} onChangeText={setIncDesc}
                        />

                        <View style={styles.sheetActions}>
                            <TouchableOpacity style={[styles.sheetBtn, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={() => setShowIncomeModal(false)}>
                                <Text style={[styles.sheetBtnText, { color: colors.text }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.sheetBtn, { backgroundColor: incSaving || !incAmount ? colors.border : '#0D9488' }]} onPress={saveIncome} disabled={incSaving || !incAmount}>
                                <Text style={[styles.sheetBtnText, { color: '#FFF' }]}>Save Income</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        right: Spacing.lg,
        alignItems: 'flex-end',
        gap: Spacing.sm,
        zIndex: 900,
    },
    subFabRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
    },
    fabLabelBase: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        fontSize: 13,
        fontWeight: '600',
        backgroundColor: 'rgba(0,0,0,0.72)',
        color: '#FFF',
        overflow: 'hidden',
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 4 },
            android: { elevation: 3 },
        }),
    },
    subFab: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.18, shadowRadius: 6 },
            android: { elevation: 5 },
        }),
    },
    mainFab: {
        width: 60,
        height: 60,
        borderRadius: 30,
        alignItems: 'center',
        justifyContent: 'center',
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8 },
            android: { elevation: 8 },
        }),
    },
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    sheet: {
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: Spacing.lg,
        paddingBottom: Spacing.xl + 8,
    },
    sheetTitle: { fontSize: FontSizes.lg, fontWeight: '700', marginBottom: Spacing.md },
    sheetLabel: { fontSize: FontSizes.xs, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.6 },
    sheetInput: { height: 48, borderWidth: 1.5, borderRadius: 10, paddingHorizontal: Spacing.md, fontSize: FontSizes.md, marginBottom: Spacing.md },
    chipScroll: { marginBottom: Spacing.md },
    chipRow: { flexDirection: 'row', gap: Spacing.sm, paddingVertical: 2 },
    chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5 },
    sheetActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
    sheetBtn: { flex: 1, height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
    sheetBtnText: { fontSize: FontSizes.md, fontWeight: '700' },
});
