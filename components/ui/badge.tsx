import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

interface BadgeProps {
    text: string | number;
    variant?: 'primary' | 'success' | 'danger' | 'warning' | 'info';
    style?: ViewStyle;
}

export function Badge({ text, variant = 'primary', style }: BadgeProps) {
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const bgMap: Record<string, string> = {
        primary: colors.tint,
        success: colors.success,
        danger: colors.danger,
        warning: colors.warning,
        info: colors.info,
    };

    return (
        <View style={[styles.badge, { backgroundColor: bgMap[variant] }, style]}>
            <Text style={styles.text}>{text}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    badge: {
        paddingHorizontal: Spacing.sm,
        paddingVertical: 2,
        borderRadius: BorderRadius.full,
        alignSelf: 'flex-start',
    },
    text: {
        color: '#FFFFFF',
        fontSize: FontSizes.xs,
        fontWeight: '700',
    },
});
