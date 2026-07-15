import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Animated } from 'react-native';

interface SidebarContextType {
    isOpen: boolean;
    animation: Animated.Value;
    open: () => void;
    close: () => void;
    toggle: () => void;
}

const SidebarContext = createContext<SidebarContextType>({
    isOpen: false,
    animation: new Animated.Value(0),
    open: () => { },
    close: () => { },
    toggle: () => { },
});

export function SidebarProvider({ children }: { children: React.ReactNode }) {
    const [isOpen, setIsOpen] = useState(false);
    const animation = useRef(new Animated.Value(0)).current;

    const open = useCallback(() => {
        setIsOpen(true);
        Animated.timing(animation, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    }, [animation]);

    const close = useCallback(() => {
        Animated.timing(animation, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => {
            setIsOpen(false);
        });
    }, [animation]);

    const toggle = useCallback(() => {
        if (isOpen) close();
        else open();
    }, [isOpen, open, close]);

    return (
        <SidebarContext.Provider value={{ isOpen, animation, open, close, toggle }}>
            {children}
        </SidebarContext.Provider>
    );
}

export const useSidebar = () => useContext(SidebarContext);
