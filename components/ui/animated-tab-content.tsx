import React, { useEffect, useRef } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';

interface AnimatedTabContentProps {
    activeKey: string;
    children: React.ReactNode;
    style?: StyleProp<ViewStyle>;
}

/**
 * Lightweight fade + tiny slide animation when activeKey changes.
 */
export function AnimatedTabContent({ activeKey, children, style }: AnimatedTabContentProps) {
    const opacity = useRef(new Animated.Value(1)).current;
    const translateX = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        // Quick fade out → snap → fade in
        opacity.setValue(0.3);
        translateX.setValue(8);
        Animated.parallel([
            Animated.timing(opacity, {
                toValue: 1,
                duration: 180,
                useNativeDriver: true,
            }),
            Animated.timing(translateX, {
                toValue: 0,
                duration: 180,
                useNativeDriver: true,
            }),
        ]).start();
    }, [activeKey, opacity, translateX]);

    return (
        <Animated.View
            style={[
                { flex: 1, opacity, transform: [{ translateX }] },
                style,
            ]}>
            {children}
        </Animated.View>
    );
}
