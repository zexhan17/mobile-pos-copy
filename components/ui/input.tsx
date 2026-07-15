import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import React from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

interface InputProps extends TextInputProps {
    label?: string;
    error?: string;
    leftIcon?: React.ReactNode;
}

export function Input({ label, error, leftIcon, style, ...props }: InputProps) {
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    return (
        <View style={styles.container}>
            {label && <Text style={[styles.label, { color: colors.secondaryText }]}>{label}</Text>}
            <View
                style={[
                    styles.inputWrapper,
                    {
                        backgroundColor: colors.surface,
                        borderColor: error ? colors.danger : colors.border,
                    },
                ]}>
                {leftIcon && <View style={styles.iconWrapper}>{leftIcon}</View>}
                <TextInput
                    style={[
                        styles.input,
                        { color: colors.text },
                        leftIcon ? { paddingLeft: 0 } : null,
                        style,
                    ]}
                    placeholderTextColor={colors.secondaryText}
                    {...props}
                />
            </View>
            {error && <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        marginBottom: Spacing.md,
    },
    label: {
        fontSize: FontSizes.sm,
        fontWeight: '500',
        marginBottom: Spacing.xs,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.md,
        height: 48,
    },
    iconWrapper: {
        marginRight: Spacing.sm,
    },
    input: {
        flex: 1,
        fontSize: FontSizes.md,
        height: '100%',
    },
    error: {
        fontSize: FontSizes.xs,
        marginTop: Spacing.xs,
    },
});
