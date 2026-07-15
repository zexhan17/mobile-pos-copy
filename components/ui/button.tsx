import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import React from 'react';
import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TouchableOpacity,
    type TextStyle,
    type ViewStyle,
} from 'react-native';

interface ButtonProps {
    title: string;
    onPress: () => void;
    variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'outline' | 'ghost';
    size?: 'sm' | 'md' | 'lg';
    disabled?: boolean;
    loading?: boolean;
    icon?: React.ReactNode;
    style?: ViewStyle;
    textStyle?: TextStyle;
    fullWidth?: boolean;
}

export function Button({
    title,
    onPress,
    variant = 'primary',
    size = 'md',
    disabled = false,
    loading = false,
    icon,
    style,
    textStyle,
    fullWidth = false,
}: ButtonProps) {
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const bgColors: Record<string, string> = {
        primary: colors.tint,
        secondary: colors.surface,
        danger: colors.danger,
        success: colors.success,
        outline: 'transparent',
        ghost: 'transparent',
    };

    const textColors: Record<string, string> = {
        primary: '#FFFFFF',
        secondary: colors.text,
        danger: '#FFFFFF',
        success: '#FFFFFF',
        outline: colors.tint,
        ghost: colors.tint,
    };

    const heights: Record<string, number> = { sm: 36, md: 48, lg: 56 };
    const fontSizes: Record<string, number> = { sm: FontSizes.sm, md: FontSizes.md, lg: FontSizes.lg };

    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={disabled || loading}
            activeOpacity={0.7}
            style={[
                styles.button,
                {
                    backgroundColor: bgColors[variant],
                    height: heights[size],
                    borderColor: variant === 'outline' ? colors.tint : 'transparent',
                    borderWidth: variant === 'outline' ? 1.5 : 0,
                    opacity: disabled ? 0.5 : 1,
                },
                fullWidth && styles.fullWidth,
                style,
            ]}>
            {loading ? (
                <ActivityIndicator color={textColors[variant]} />
            ) : (
                <>
                    {icon}
                    <Text
                        style={[
                            styles.text,
                            { color: textColors[variant], fontSize: fontSizes[size] },
                            textStyle,
                        ]}>
                        {title}
                    </Text>
                </>
            )}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.lg,
        gap: Spacing.sm,
    },
    fullWidth: {
        width: '100%',
    },
    text: {
        fontWeight: '600',
    },
});
