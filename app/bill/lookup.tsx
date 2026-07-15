import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getPurchaseByReference } from '@/services/purchases';
import { getSaleByInvoice } from '@/services/sales';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function BillLookupScreen() {
    const { barcode } = useLocalSearchParams<{ barcode?: string }>();
    const router = useRouter();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [query, setQuery] = useState(barcode ?? '');
    const [loading, setLoading] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const inputRef = useRef<TextInput>(null);

    const lookup = async (value: string) => {
        const trimmed = value.trim();
        if (!trimmed) return;
        setNotFound(false);
        setLoading(true);
        try {
            const sale = await getSaleByInvoice(trimmed);
            if (sale) {
                router.replace({ pathname: '/bill/[id]', params: { id: sale.id } } as any);
                return;
            }
            const purchase = await getPurchaseByReference(trimmed);
            if (purchase) {
                router.replace({ pathname: '/purchase/[id]', params: { id: purchase.id } } as any);
                return;
            }
            setNotFound(true);
        } catch {
            Alert.alert('Error', 'Failed to search for receipt.');
        } finally {
            setLoading(false);
        }
    };

    // Auto-lookup if barcode was passed from FAB scanner
    useEffect(() => {
        if (barcode) {
            lookup(barcode);
        } else {
            setTimeout(() => inputRef.current?.focus(), 200);
        }
    }, []);

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <MaterialIcons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Find Receipt</Text>
                <View style={{ width: 40 }} />
            </View>

            <View style={styles.body}>
                <MaterialIcons name="receipt-long" size={72} color={colors.tint + '40'} style={{ marginBottom: Spacing.lg }} />
                <Text style={[styles.title, { color: colors.text }]}>Look up a Receipt</Text>
                <Text style={[styles.subtitle, { color: colors.secondaryText }]}>
                    Enter an invoice or reference number, or scan a barcode to pull up a sale or purchase receipt.
                </Text>

                <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: notFound ? colors.danger : colors.border }]}>
                    <MaterialIcons name="search" size={20} color={colors.secondaryText} style={{ marginRight: 8 }} />
                    <TextInput
                        ref={inputRef}
                        style={[styles.searchInput, { color: colors.text }]}
                        placeholder="Invoice number or barcode..."
                        placeholderTextColor={colors.secondaryText}
                        value={query}
                        onChangeText={v => { setQuery(v); setNotFound(false); }}
                        returnKeyType="search"
                        onSubmitEditing={() => lookup(query)}
                        autoCapitalize="characters"
                    />
                    {query.length > 0 && (
                        <TouchableOpacity onPress={() => { setQuery(''); setNotFound(false); }}>
                            <MaterialIcons name="close" size={18} color={colors.secondaryText} />
                        </TouchableOpacity>
                    )}
                </View>

                {notFound && (
                    <Text style={[styles.notFoundText, { color: colors.danger }]}>
                        No receipt found for "{query}"
                    </Text>
                )}

                <TouchableOpacity
                    style={[styles.searchBtn, { backgroundColor: loading ? colors.border : colors.tint }]}
                    onPress={() => lookup(query)}
                    disabled={loading || !query.trim()}>
                    {loading ? (
                        <ActivityIndicator color="#FFF" />
                    ) : (
                        <Text style={styles.searchBtnText}>Search</Text>
                    )}
                </TouchableOpacity>
            </View>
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
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
    },
    backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
    headerTitle: { fontSize: FontSizes.lg, fontWeight: '700' },
    body: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: Spacing.xl,
        paddingBottom: 80,
        gap: Spacing.sm,
    },
    title: { fontSize: FontSizes.xl, fontWeight: '700', textAlign: 'center' },
    subtitle: { fontSize: FontSizes.sm, textAlign: 'center', marginBottom: Spacing.md },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1.5,
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.md,
        height: 52,
        width: '100%',
    },
    searchInput: { flex: 1, fontSize: FontSizes.md, letterSpacing: 0.5 },
    notFoundText: { fontSize: FontSizes.sm, textAlign: 'center' },
    searchBtn: {
        width: '100%',
        height: 52,
        borderRadius: BorderRadius.md,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: Spacing.sm,
    },
    searchBtnText: { color: '#FFF', fontSize: FontSizes.md, fontWeight: '700' },
});
