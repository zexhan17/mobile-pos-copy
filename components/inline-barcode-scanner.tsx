import { Colors, FontSizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import React, { useCallback, useRef, useState } from 'react';
import { Dimensions, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const SCREEN_HEIGHT = Dimensions.get('window').height;
const CAMERA_HEIGHT = SCREEN_HEIGHT * 0.25;

interface InlineBarcodeScannerProps {
    onScanned: (barcode: string) => void;
    onSwitchToSearch: () => void;
}

export function InlineBarcodeScanner({ onScanned, onSwitchToSearch }: InlineBarcodeScannerProps) {
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];
    const [permission, requestPermission] = useCameraPermissions();
    const lastScannedRef = useRef<string>('');
    const lastScannedTimeRef = useRef<number>(0);

    const handleBarCodeScanned = useCallback((result: BarcodeScanningResult) => {
        const now = Date.now();
        // Debounce: ignore same barcode within 1.5 seconds
        if (result.data === lastScannedRef.current && now - lastScannedTimeRef.current < 1500) {
            return;
        }
        lastScannedRef.current = result.data;
        lastScannedTimeRef.current = now;
        onScanned(result.data);
    }, [onScanned]);

    if (!permission?.granted) {
        return (
            <View style={[styles.container, { backgroundColor: colors.surface }]}>
                <View style={styles.permissionContainer}>
                    <MaterialIcons name="camera-alt" size={36} color={colors.secondaryText} />
                    <Text style={[styles.permissionText, { color: colors.text }]}>
                        Camera permission required
                    </Text>
                    <TouchableOpacity
                        style={[styles.permissionBtn, { backgroundColor: colors.tint }]}
                        onPress={requestPermission}>
                        <Text style={styles.permissionBtnText}>Grant</Text>
                    </TouchableOpacity>
                </View>
                <TouchableOpacity style={styles.switchBtn} onPress={onSwitchToSearch}>
                    <MaterialIcons name="search" size={22} color="#FFF" />
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: '#000' }]}>
            <CameraView
                style={StyleSheet.absoluteFillObject}
                facing="back"
                barcodeScannerSettings={{
                    barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'code93', 'itf14', 'codabar', 'qr'],
                }}
                onBarcodeScanned={handleBarCodeScanned}
            />
            {/* Scan line overlay */}
            <View style={styles.overlay}>
                <View style={styles.scanLineContainer}>
                    <View style={styles.scanLine} />
                </View>
                <Text style={styles.scanHint}>Point at barcode to scan</Text>
            </View>
            {/* Switch to search button */}
            <TouchableOpacity
                style={[styles.switchBtn, { backgroundColor: 'rgba(0,0,0,0.5)' }]}
                onPress={onSwitchToSearch}>
                <MaterialIcons name="search" size={22} color="#FFF" />
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        height: CAMERA_HEIGHT,
        width: '100%',
        position: 'relative',
        overflow: 'hidden',
    },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
    },
    scanLineContainer: {
        width: '70%',
        height: 2,
        backgroundColor: 'rgba(255,255,255,0.15)',
        borderRadius: 1,
    },
    scanLine: {
        width: '100%',
        height: 2,
        backgroundColor: '#EF4444',
        borderRadius: 1,
    },
    scanHint: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: FontSizes.xs,
        fontWeight: '600',
        marginTop: Spacing.sm,
    },
    switchBtn: {
        position: 'absolute',
        top: Spacing.sm,
        right: Spacing.sm,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    permissionContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.sm,
        padding: Spacing.md,
    },
    permissionText: { fontSize: FontSizes.sm, textAlign: 'center' },
    permissionBtn: {
        paddingHorizontal: Spacing.lg,
        paddingVertical: Spacing.sm,
        borderRadius: 8,
    },
    permissionBtnText: { color: '#fff', fontSize: FontSizes.sm, fontWeight: '700' },
});
