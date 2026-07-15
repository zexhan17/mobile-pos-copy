import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, type ViewStyle } from 'react-native';

interface CardProps {
    children: React.ReactNode;
    style?: ViewStyle;
    onPress?: () => void;
    title?: string;
    subtitle?: string;
}

export function Card({ children, style, onPress, title, subtitle }: CardProps) {
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const content = (
        <View style={[styles.card, { backgroundColor: colors.cardBackground, borderColor: colors.border }, style]}>
            {(title || subtitle) && (
                <View style={styles.header}>
                    {title && <Text style={[styles.title, { color: colors.text }]}>{title}</Text>}
                    {subtitle && <Text style={[styles.subtitle, { color: colors.secondaryText }]}>{subtitle}</Text>}
                </View>
            )}
            {children}
        </View>
    );

    if (onPress) {
        return (
            <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
                {content}
            </TouchableOpacity>
        );
    }

    return content;
}

const styles = StyleSheet.create({
    card: {
        borderRadius: BorderRadius.lg,
        borderWidth: 1,
        padding: Spacing.md,
        marginBottom: Spacing.md,
    },
    header: {
        marginBottom: Spacing.sm,
    },
    title: {
        fontSize: FontSizes.lg,
        fontWeight: '700',
    },
    subtitle: {
        fontSize: FontSizes.sm,
        marginTop: 2,
    },
});
