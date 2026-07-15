import { Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useSidebar } from '@/contexts/sidebar-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { usePathname, useRouter } from 'expo-router';
import React from 'react';
import {
    Animated,
    Dimensions,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SIDEBAR_WIDTH = 280;

interface NavItem {
    label: string;
    icon: keyof typeof MaterialIcons.glyphMap;
    route: string;
    exact?: boolean;
}

const NAV_ITEMS: NavItem[] = [
    { label: 'Dashboard', icon: 'dashboard', route: '/(tabs)/', exact: true },
    { label: 'Inventory', icon: 'inventory', route: '/(tabs)/inventory' },
    { label: 'Ledger', icon: 'menu-book', route: '/(tabs)/ledger' },
    { label: 'Reports', icon: 'bar-chart', route: '/(tabs)/reports' },
    { label: 'Settings', icon: 'settings', route: '/(tabs)/settings' },
];

const TOOLS_ITEMS: NavItem[] = [
    { label: 'New Purchase', icon: 'local-shipping', route: '/purchase/new' },
    { label: 'End of Day', icon: 'nights-stay', route: '/eod' },
];

export function Sidebar() {
    const { isOpen, animation, close } = useSidebar();
    const { user, logout } = useAuth();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];
    const insets = useSafeAreaInsets();
    const router = useRouter();
    const pathname = usePathname();

    const screenWidth = Dimensions.get('window').width;

    const translateX = animation.interpolate({
        inputRange: [0, 1],
        outputRange: [-SIDEBAR_WIDTH - 20, 0],
    });

    const backdropOpacity = animation.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 0.5],
    });

    if (!isOpen) return null;

    const navigate = (route: string) => {
        close();
        setTimeout(() => router.push(route as any), 10);
    };

    const isActive = (item: NavItem) => {
        if (item.exact) return pathname === '/' || pathname === '/index' || pathname === '/(tabs)';
        return pathname.includes(item.route.replace('/(tabs)', ''));
    };

    return (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
            {/* Backdrop */}
            <Animated.View
                style={[styles.backdrop, { opacity: backdropOpacity }]}
                pointerEvents="auto">
                <Pressable style={StyleSheet.absoluteFillObject} onPress={close} />
            </Animated.View>

            {/* Drawer panel */}
            <Animated.View
                style={[
                    styles.drawer,
                    {
                        backgroundColor: colors.surface,
                        borderRightColor: colors.border,
                        transform: [{ translateX }],
                        paddingTop: insets.top + Spacing.md,
                        paddingBottom: insets.bottom + Spacing.md,
                        width: SIDEBAR_WIDTH,
                    },
                ]}>
                {/* Header */}
                <View style={[styles.drawerHeader, { borderBottomColor: colors.border }]}>
                    <View style={[styles.avatar, { backgroundColor: colors.tint + '20' }]}>
                        <MaterialIcons name="person" size={28} color={colors.tint} />
                    </View>
                    <View style={styles.userInfo}>
                        <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
                            {user?.name ?? 'User'}
                        </Text>
                        <Text style={[styles.userRole, { color: colors.secondaryText }]}>
                            {user?.role === 'owner' ? 'Owner' : 'Cashier'}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={close} style={styles.closeBtn}>
                        <MaterialIcons name="close" size={22} color={colors.secondaryText} />
                    </TouchableOpacity>
                </View>

                {/* Navigation */}
                <ScrollView style={styles.navScroll} showsVerticalScrollIndicator={false}>
                    {/* New Order highlight */}
                    <TouchableOpacity
                        style={[styles.newOrderBtn, { backgroundColor: colors.tint }]}
                        onPress={() => navigate('/new-order')}
                        activeOpacity={0.8}>
                        <MaterialIcons name="add-shopping-cart" size={20} color="#FFF" />
                        <Text style={styles.newOrderText}>New Order</Text>
                    </TouchableOpacity>

                    <View style={styles.navSection}>
                        <Text style={[styles.navSectionLabel, { color: colors.secondaryText }]}>NAVIGATION</Text>
                        {NAV_ITEMS.map(item => {
                            const active = isActive(item);
                            return (
                                <TouchableOpacity
                                    key={item.route}
                                    style={[
                                        styles.navItem,
                                        active && { backgroundColor: colors.tint + '15' },
                                    ]}
                                    onPress={() => navigate(item.route)}
                                    activeOpacity={0.7}>
                                    <MaterialIcons
                                        name={item.icon}
                                        size={22}
                                        color={active ? colors.tint : colors.icon}
                                    />
                                    <Text
                                        style={[
                                            styles.navLabel,
                                            { color: active ? colors.tint : colors.text },
                                            active && styles.navLabelActive,
                                        ]}>
                                        {item.label}
                                    </Text>
                                    {active && (
                                        <View style={[styles.activeIndicator, { backgroundColor: colors.tint }]} />
                                    )}
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    <View style={styles.navSection}>
                        <Text style={[styles.navSectionLabel, { color: colors.secondaryText }]}>TOOLS</Text>
                        {TOOLS_ITEMS.map(item => (
                            <TouchableOpacity
                                key={item.route}
                                style={styles.navItem}
                                onPress={() => navigate(item.route)}
                                activeOpacity={0.7}>
                                <MaterialIcons name={item.icon} size={22} color={colors.icon} />
                                <Text style={[styles.navLabel, { color: colors.text }]}>{item.label}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </ScrollView>

                {/* Footer */}
                <TouchableOpacity
                    style={[styles.logoutBtn, { borderTopColor: colors.border }]}
                    onPress={() => { close(); setTimeout(() => logout(), 200); }}
                    activeOpacity={0.7}>
                    <MaterialIcons name="logout" size={20} color={colors.danger} />
                    <Text style={[styles.logoutText, { color: colors.danger }]}>Sign Out</Text>
                </TouchableOpacity>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: '#000',
    },
    drawer: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        borderRightWidth: 1,
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 4, height: 0 }, shadowOpacity: 0.15, shadowRadius: 12 },
            android: { elevation: 16 },
        }),
    },
    drawerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingBottom: Spacing.md,
        marginBottom: Spacing.sm,
        borderBottomWidth: 1,
        gap: Spacing.sm,
    },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    userInfo: { flex: 1 },
    userName: { fontSize: FontSizes.md, fontWeight: '700' },
    userRole: { fontSize: FontSizes.xs, marginTop: 2 },
    closeBtn: { padding: Spacing.xs },
    navScroll: { flex: 1, paddingHorizontal: Spacing.sm },
    newOrderBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        marginHorizontal: Spacing.xs,
        marginBottom: Spacing.md,
        padding: Spacing.md,
        borderRadius: 12,
    },
    newOrderText: { color: '#FFF', fontWeight: '700', fontSize: FontSizes.md },
    navSection: { marginTop: Spacing.xs },
    navSectionLabel: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.8,
        marginLeft: Spacing.sm,
        marginBottom: Spacing.xs,
    },
    navItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 13,
        paddingHorizontal: Spacing.sm,
        borderRadius: 10,
        marginBottom: 2,
        gap: Spacing.sm,
        position: 'relative',
    },
    navLabel: { fontSize: FontSizes.sm, flex: 1 },
    navLabelActive: { fontWeight: '600' },
    activeIndicator: {
        position: 'absolute',
        right: 10,
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        padding: Spacing.md,
        borderTopWidth: 1,
        marginHorizontal: Spacing.sm,
    },
    logoutText: { fontSize: FontSizes.sm, fontWeight: '600' },
});
