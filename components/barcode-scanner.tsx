import { Colors, FontSizes, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface BarcodeScannerProps {
    visible: boolean;
    onClose: () => void;
    onScanned: (barcode: string) => void;
}

export function BarcodeScanner({ visible, onClose, onScanned }: BarcodeScannerProps) {
    const colorScheme = useColorScheme() ?? 'light';
    const colors = Colors[colorScheme];
    const [permission, requestPermission] = useCameraPermissions();
    const [scanned, setScanned] = useState(false);

    const handleBarCodeScanned = (result: BarcodeScanningResult) => {
        if (scanned) return;
        setScanned(true);
        onScanned(result.data);
        onClose();
        // Reset after closing
        setTimeout(() => setScanned(false), 500);
    };

    if (!visible) return null;

    return (
        <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
            <View style={styles.container}>
                {/* Header */}
                <View style={[styles.header, { backgroundColor: colors.surface }]}>
                    <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                        <MaterialIcons name="close" size={28} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.title, { color: colors.text }]}>Scan Barcode</Text>
                    <View style={{ width: 28 }} />
                </View>

                {!permission?.granted ? (
                    <View style={[styles.permissionContainer, { backgroundColor: colors.background }]}>
                        <MaterialIcons name="camera-alt" size={64} color={colors.secondaryText} />
                        <Text style={[styles.permissionText, { color: colors.text }]}>
                            Camera permission is required to scan barcodes
                        </Text>
                        <TouchableOpacity
                            style={[styles.permissionBtn, { backgroundColor: colors.tint }]}
                            onPress={requestPermission}>
                            <Text style={styles.permissionBtnText}>Grant Permission</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <View style={styles.cameraContainer}>
                        <CameraView
                            style={StyleSheet.absoluteFillObject}
                            facing="back"
                            barcodeScannerSettings={{
                                barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'code93', 'itf14', 'codabar', 'qr'],
                            }}
                            onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
                        />
                        {/* Overlay with scanning area */}
                        <View style={styles.overlay}>
                            <View style={styles.overlayTop} />
                            <View style={styles.overlayMiddle}>
                                <View style={styles.overlaySide} />
                                <View style={styles.scanArea}>
                                    <View style={[styles.corner, styles.cornerTL]} />
                                    <View style={[styles.corner, styles.cornerTR]} />
                                    <View style={[styles.corner, styles.cornerBL]} />
                                    <View style={[styles.corner, styles.cornerBR]} />
                                </View>
                                <View style={styles.overlaySide} />
                            </View>
                            <View style={styles.overlayBottom}>
                                <Text style={styles.scanHint}>
                                    Point camera at a barcode
                                </Text>
                            </View>
                        </View>
                    </View>
                )}
            </View>
        </Modal>
    );
}

const SCAN_SIZE = 260;

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#000' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: Spacing.md,
        paddingVertical: Spacing.sm,
        paddingTop: 50,
    },
    closeBtn: { padding: 4 },
    title: { fontSize: FontSizes.lg, fontWeight: '700' },
    cameraContainer: { flex: 1 },
    overlay: { ...StyleSheet.absoluteFillObject },
    overlayTop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
    overlayMiddle: { flexDirection: 'row' },
    overlaySide: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
    scanArea: {
        width: SCAN_SIZE,
        height: SCAN_SIZE,
    },
    overlayBottom: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        alignItems: 'center',
        paddingTop: Spacing.lg,
    },
    scanHint: { color: '#fff', fontSize: FontSizes.md, fontWeight: '600' },
    corner: {
        position: 'absolute',
        width: 30,
        height: 30,
        borderColor: '#fff',
    },
    cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
    cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
    cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
    cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
    permissionContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: Spacing.md,
        padding: Spacing.xl,
    },
    permissionText: { fontSize: FontSizes.md, textAlign: 'center' },
    permissionBtn: {
        paddingHorizontal: Spacing.xl,
        paddingVertical: Spacing.md,
        borderRadius: 8,
    },
    permissionBtnText: { color: '#fff', fontSize: FontSizes.md, fontWeight: '700' },
});
