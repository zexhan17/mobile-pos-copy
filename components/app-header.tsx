import { Colors, FontSizes, Spacing } from '@/constants/theme';
import { useSidebar } from '@/contexts/sidebar-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface AppHeaderProps {
    title: string;
    rightElement?: React.ReactNode;
    showBack?: boolean;
    onBack?: () => void;
}

export function AppHeader({ title, rightElement, showBack, onBack }: AppHeaderProps) {
    const { toggle } = useSidebar();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];
    const insets = useSafeAreaInsets();

    return (
        <View
            style={[
                styles.header,
                {
                    backgroundColor: colors.surface,
                    borderBottomColor: colors.border,
                    paddingTop: insets.top + Spacing.xs,
                },
            ]}>
            <TouchableOpacity
                style={styles.iconBtn}
                onPress={showBack ? onBack : toggle}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <MaterialIcons
                    name={showBack ? 'arrow-back' : 'menu'}
                    size={24}
                    color={colors.text}
                />
            </TouchableOpacity>

            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {title}
            </Text>

            <View style={styles.right}>
                {rightElement ?? <View style={{ width: 40 }} />}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.md,
        paddingBottom: Spacing.md,
        borderBottomWidth: 1,
        gap: Spacing.sm,
        ...Platform.select({
            ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4 },
            android: { elevation: 2 },
        }),
    },
    iconBtn: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 20,
    },
    title: {
        flex: 1,
        fontSize: FontSizes.lg,
        fontWeight: '700',
        textAlign: 'center',
        marginHorizontal: Spacing.xs,
    },
    right: {
        width: 40,
        alignItems: 'flex-end',
    },
});
