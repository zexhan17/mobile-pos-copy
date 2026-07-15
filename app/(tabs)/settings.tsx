import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useSidebar } from '@/contexts/sidebar-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useMainTabSwipe } from '@/hooks/use-swipe-navigation';
import { createUser, getAllUsers } from '@/services/auth';
import { getSettings, setSetting } from '@/services/settings';
import type { User } from '@/types';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function SettingsScreen() {
    const { user, logout } = useAuth();
    const { toggle: toggleSidebar } = useSidebar();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [, setSettings] = useState<Record<string, string>>({});
    const [users, setUsers] = useState<User[]>([]);
    const [shopName, setShopName] = useState('');
    const [shopAddress, setShopAddress] = useState('');
    const [shopPhone, setShopPhone] = useState('');
    const [taxEnabled, setTaxEnabled] = useState(false);
    const [defaultTax, setDefaultTax] = useState('0');

    // Add user form
    const [showAddUser, setShowAddUser] = useState(false);
    const [newUserName, setNewUserName] = useState('');
    const [newUserPin, setNewUserPin] = useState('');
    const [newUserRole, setNewUserRole] = useState<'owner' | 'cashier'>('cashier');

    const loadData = useCallback(async () => {
        const [s, u] = await Promise.all([getSettings(), getAllUsers()]);
        setSettings(s);
        setUsers(u);
        setShopName(s.shop_name || '');
        setShopAddress(s.shop_address || '');
        setShopPhone(s.shop_phone || '');
        setTaxEnabled(s.tax_enabled === 'true');
        setDefaultTax(s.default_tax_percent || '0');
    }, []);

    useEffect(() => { loadData(); }, [loadData]);

    const saveBusinessSettings = async () => {
        await setSetting('shop_name', shopName);
        await setSetting('shop_address', shopAddress);
        await setSetting('shop_phone', shopPhone);
        await setSetting('tax_enabled', String(taxEnabled));
        await setSetting('default_tax_percent', defaultTax);
        Alert.alert('Saved', 'Business settings updated successfully.');
    };

    const handleAddUser = async () => {
        if (!newUserName.trim() || !newUserPin.trim()) {
            Alert.alert('Error', 'Name and PIN are required');
            return;
        }
        if (newUserPin.length < 4) {
            Alert.alert('Error', 'PIN must be at least 4 digits');
            return;
        }
        await createUser(newUserName.trim(), newUserPin.trim(), newUserRole);
        setShowAddUser(false);
        setNewUserName('');
        setNewUserPin('');
        loadData();
        Alert.alert('Success', 'User added successfully');
    };

    const isOwner = user?.role === 'owner';
    const swipeHandlers = useMainTabSwipe('/(tabs)/settings');

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} {...swipeHandlers}>
            {/* Header */}
            <View style={[styles.settingsHeader, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={toggleSidebar} style={styles.menuBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <MaterialIcons name="menu" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.settingsTitle, { color: colors.text }]}>Settings</Text>
                <View style={{ width: 36 }} />
            </View>
            <ScrollView contentContainerStyle={styles.content}>
                {/* Business Settings */}
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Business Settings</Text>
                <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                    <Input label="Shop Name" value={shopName} onChangeText={setShopName} placeholder="My Shop" />
                    <Input label="Address" value={shopAddress} onChangeText={setShopAddress} placeholder="Shop address" />
                    <Input label="Phone" value={shopPhone} onChangeText={setShopPhone} keyboardType="phone-pad" placeholder="Phone number" />
                    <View style={styles.switchRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.switchLabel, { color: colors.text }]}>Enable Tax</Text>
                            <Text style={[styles.switchDesc, { color: colors.secondaryText }]}>Apply tax on sales</Text>
                        </View>
                        <Switch value={taxEnabled} onValueChange={setTaxEnabled} trackColor={{ true: colors.tint }} />
                    </View>
                    {taxEnabled && (
                        <Input
                            label="Default Tax %"
                            value={defaultTax}
                            onChangeText={setDefaultTax}
                            keyboardType="numeric"
                            placeholder="0"
                        />
                    )}
                    <Button title="Save Settings" onPress={saveBusinessSettings} fullWidth />
                </View>

                {/* Currency */}
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Currency</Text>
                <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                    <View style={styles.row}>
                        <MaterialIcons name="attach-money" size={24} color={colors.tint} />
                        <Text style={[styles.currencyText, { color: colors.text }]}>PKR (Pakistani Rupee)</Text>
                    </View>
                </View>

                {/* User Management (Owner only) */}
                {isOwner && (
                    <>
                        <View style={styles.sectionHeader}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>Users</Text>
                            <TouchableOpacity onPress={() => setShowAddUser(!showAddUser)}>
                                <MaterialIcons name={showAddUser ? 'close' : 'person-add'} size={24} color={colors.tint} />
                            </TouchableOpacity>
                        </View>

                        {showAddUser && (
                            <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                                <Input label="Name" value={newUserName} onChangeText={setNewUserName} placeholder="User name" />
                                <Input label="PIN" value={newUserPin} onChangeText={setNewUserPin} keyboardType="numeric" placeholder="4-6 digit PIN" secureTextEntry />
                                <View style={styles.roleRow}>
                                    <Text style={[styles.switchLabel, { color: colors.text }]}>Role:</Text>
                                    {(['cashier', 'owner'] as const).map(role => (
                                        <TouchableOpacity
                                            key={role}
                                            style={[
                                                styles.roleChip,
                                                { borderColor: newUserRole === role ? colors.tint : colors.border },
                                                newUserRole === role && { backgroundColor: colors.tint + '15' },
                                            ]}
                                            onPress={() => setNewUserRole(role)}>
                                            <Text style={{
                                                color: newUserRole === role ? colors.tint : colors.secondaryText,
                                                fontWeight: '600',
                                                textTransform: 'capitalize',
                                            }}>{role}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                                <Button title="Add User" onPress={handleAddUser} fullWidth />
                            </View>
                        )}

                        <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
                            {users.map(u => (
                                <View key={u.id} style={[styles.userRow, { borderBottomColor: colors.border }]}>
                                    <View style={[styles.userAvatar, { backgroundColor: u.role === 'owner' ? colors.warning + '15' : colors.tint + '15' }]}>
                                        <MaterialIcons
                                            name={u.role === 'owner' ? 'admin-panel-settings' : 'person'}
                                            size={20}
                                            color={u.role === 'owner' ? colors.warning : colors.tint}
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.userName, { color: colors.text }]}>{u.name}</Text>
                                        <Text style={[styles.userRole, { color: colors.secondaryText }]}>{u.role}</Text>
                                    </View>
                                    {u.id === user?.id && (
                                        <Text style={[styles.youBadge, { color: colors.tint }]}>You</Text>
                                    )}
                                </View>
                            ))}
                        </View>
                    </>
                )}

                {/* Logout */}
                <View style={{ marginTop: Spacing.md }}>
                    <Button title="Logout" variant="danger" onPress={logout} fullWidth size="lg" />
                </View>

                <View style={{ height: Spacing.xxl }} />
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    settingsHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.md,
        borderBottomWidth: 1,
    },
    settingsTitle: { fontSize: FontSizes.xl, fontWeight: '700', flex: 1, textAlign: 'center' },
    menuBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
    content: { padding: Spacing.md },
    sectionTitle: { fontSize: FontSizes.lg, fontWeight: '700', marginBottom: Spacing.sm, marginTop: Spacing.md },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: Spacing.md,
        marginBottom: Spacing.sm,
    },
    card: {
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        padding: Spacing.md,
        marginBottom: Spacing.sm,
    },
    switchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: Spacing.md,
    },
    switchLabel: { fontSize: FontSizes.md, fontWeight: '500' },
    switchDesc: { fontSize: FontSizes.xs },
    row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    currencyText: { fontSize: FontSizes.md, fontWeight: '600' },
    roleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        marginBottom: Spacing.md,
    },
    roleChip: {
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        borderRadius: BorderRadius.md,
        borderWidth: 1,
    },
    userRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
        gap: Spacing.sm,
    },
    userAvatar: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    userName: { fontSize: FontSizes.sm, fontWeight: '600' },
    userRole: { fontSize: FontSizes.xs, textTransform: 'capitalize' },
    youBadge: { fontSize: FontSizes.xs, fontWeight: '700' },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: Spacing.sm,
        borderBottomWidth: 1,
    },
    infoLabel: { fontSize: FontSizes.sm },
    infoValue: { fontSize: FontSizes.sm, fontWeight: '600' },
});
