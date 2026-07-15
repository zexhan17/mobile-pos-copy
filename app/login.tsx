import { BorderRadius, Colors, FontSizes, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getUserById } from '@/services/auth';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as LocalAuthentication from 'expo-local-authentication';
import { Redirect } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    StyleSheet,
    Text,
    TouchableOpacity,
    Vibration,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function LoginScreen() {
    const { login, loginByUser, getLastUserId, user } = useAuth();
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];

    const [pin, setPin] = useState('');
    const [error, setError] = useState('');
    const [, setLoading] = useState(false);
    const [biometricAvailable, setBiometricAvailable] = useState(false);

    useEffect(() => {
        (async () => {
            const hasHardware = await LocalAuthentication.hasHardwareAsync();
            const enrolled = await LocalAuthentication.isEnrolledAsync();
            const lastId = await getLastUserId();
            setBiometricAvailable(hasHardware && enrolled && !!lastId);
        })();
    }, [getLastUserId]);

    if (user) {
        return <Redirect href="/(tabs)" />;
    }

    const handlePress = async (digit: string) => {
        if (pin.length >= 4) return;
        const newPin = pin + digit;
        setPin(newPin);
        setError('');

        if (newPin.length === 4) {
            setLoading(true);
            const success = await login(newPin);
            if (!success) {
                setError('Invalid PIN');
                setPin('');
                Vibration.vibrate(200);
            }
            setLoading(false);
        }
    };

    const handleDelete = () => {
        setPin(prev => prev.slice(0, -1));
        setError('');
    };

    const handleBiometric = async () => {
        setError('');
        const result = await LocalAuthentication.authenticateAsync({
            promptMessage: 'Scan fingerprint to login',
            cancelLabel: 'Use PIN instead',
            disableDeviceFallback: true,
        });
        if (result.success) {
            const lastId = await getLastUserId();
            if (lastId) {
                const u = await getUserById(lastId);
                if (u) {
                    loginByUser(u);
                    return;
                }
            }
            setError('Could not find last user. Use PIN.');
        } else if (result.error !== 'user_cancel' && result.error !== 'system_cancel') {
            setError('Fingerprint failed. Use PIN.');
        }
    };

    const renderDots = () => {
        const dots = [];
        for (let i = 0; i < 4; i++) {
            dots.push(
                <View
                    key={i}
                    style={[
                        styles.dot,
                        {
                            backgroundColor: i < pin.length ? colors.tint : 'transparent',
                            borderColor: error ? colors.danger : colors.border,
                        },
                    ]}
                />
            );
        }
        return dots;
    };

    const renderKey = (value: string, onPressKey: () => void, idx: number) => (
        <TouchableOpacity
            key={idx}
            style={[styles.key, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={onPressKey}
            activeOpacity={0.6}>
            <Text style={[styles.keyText, { color: colors.text }]}>{value}</Text>
        </TouchableOpacity>
    );

    const keys = [
        ['1', '2', '3'],
        ['4', '5', '6'],
        ['7', '8', '9'],
        ['', '0', 'del'],
    ];

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.content}>
                <MaterialIcons name="store" size={64} color={colors.tint} style={styles.icon} />
                <Text style={[styles.title, { color: colors.text }]}>Mobile POS</Text>
                <Text style={[styles.subtitle, { color: colors.secondaryText }]}>Enter PIN to continue</Text>

                <View style={styles.dotsContainer}>{renderDots()}</View>

                {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}

                <View style={styles.keypad}>
                    {keys.map((row, rowIdx) => (
                        <View key={rowIdx} style={styles.keyRow}>
                            {row.map((key, keyIdx) => {
                                if (key === '') {
                                    if (biometricAvailable && rowIdx === keys.length - 1 && keyIdx === 0) {
                                        return (
                                            <TouchableOpacity
                                                key={keyIdx}
                                                style={styles.key}
                                                onPress={handleBiometric}
                                                activeOpacity={0.6}>
                                                <MaterialIcons name="fingerprint" size={32} color={colors.tint} />
                                            </TouchableOpacity>
                                        );
                                    }
                                    return <View key={keyIdx} style={styles.key} />;
                                }
                                if (key === 'del') {
                                    return (
                                        <TouchableOpacity
                                            key={keyIdx}
                                            style={[styles.key]}
                                            onPress={handleDelete}
                                            activeOpacity={0.6}>
                                            <MaterialIcons name="backspace" size={28} color={colors.secondaryText} />
                                        </TouchableOpacity>
                                    );
                                }
                                return renderKey(key, () => handlePress(key), keyIdx);
                            })}
                        </View>
                    ))}
                </View>

                <Text style={[styles.hint, { color: colors.secondaryText }]}>
                    Default PIN: 1234
                </Text>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: Spacing.xl,
    },
    icon: {
        marginBottom: Spacing.md,
    },
    title: {
        fontSize: FontSizes.xxl,
        fontWeight: '700',
        marginBottom: Spacing.xs,
    },
    subtitle: {
        fontSize: FontSizes.md,
        marginBottom: Spacing.xl,
    },
    dotsContainer: {
        flexDirection: 'row',
        gap: Spacing.md,
        marginBottom: Spacing.lg,
    },
    dot: {
        width: 16,
        height: 16,
        borderRadius: 8,
        borderWidth: 2,
    },
    error: {
        fontSize: FontSizes.sm,
        marginBottom: Spacing.md,
        fontWeight: '500',
    },
    keypad: {
        width: '100%',
        maxWidth: 300,
        gap: Spacing.sm,
    },
    keyRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: Spacing.sm,
    },
    key: {
        width: 80,
        height: 60,
        borderRadius: BorderRadius.md,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'transparent',
    },
    keyText: {
        fontSize: FontSizes.xl,
        fontWeight: '600',
    },
    hint: {
        fontSize: FontSizes.sm,
        marginTop: Spacing.lg,
    },
});
