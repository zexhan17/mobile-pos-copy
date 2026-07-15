import { TAB_ROUTES, type TabRoute } from '@/constants/tabs';
import { useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { type GestureResponderEvent, PanResponder } from 'react-native';

const SWIPE_THRESHOLD = 40;
const SWIPE_VELOCITY = 0.2;

/**
 * Core swipe hook using refs so callbacks are always fresh.
 */
export function useSwipeNavigation(onSwipeLeft: () => void, onSwipeRight: () => void) {
    const leftRef = useRef(onSwipeLeft);
    const rightRef = useRef(onSwipeRight);
    leftRef.current = onSwipeLeft;
    rightRef.current = onSwipeRight;

    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => false,
            onMoveShouldSetPanResponder: (_evt: GestureResponderEvent, gs) => {
                return Math.abs(gs.dx) > Math.abs(gs.dy) * 1.5 && Math.abs(gs.dx) > 15;
            },
            onMoveShouldSetPanResponderCapture: (_evt: GestureResponderEvent, gs) => {
                return Math.abs(gs.dx) > Math.abs(gs.dy) * 2 && Math.abs(gs.dx) > 25;
            },
            onPanResponderRelease: (_evt, gs) => {
                if (gs.dx < -SWIPE_THRESHOLD && Math.abs(gs.vx) > SWIPE_VELOCITY) {
                    leftRef.current();
                } else if (gs.dx > SWIPE_THRESHOLD && Math.abs(gs.vx) > SWIPE_VELOCITY) {
                    rightRef.current();
                }
            },
        })
    ).current;

    return panResponder.panHandlers;
}

/**
 * Hook for swiping between main tabs only (screens without sub-tabs).
 */
export function useMainTabSwipe(currentRoute: TabRoute) {
    const router = useRouter();
    const idx = TAB_ROUTES.indexOf(currentRoute);

    const onSwipeLeft = useCallback(() => {
        if (idx < TAB_ROUTES.length - 1) router.replace(TAB_ROUTES[idx + 1]);
    }, [idx, router]);

    const onSwipeRight = useCallback(() => {
        if (idx > 0) router.replace(TAB_ROUTES[idx - 1]);
    }, [idx, router]);

    return useSwipeNavigation(onSwipeLeft, onSwipeRight);
}

/**
 * Hook for sub-tabs only (no main tab swipe).
 */
export function useSubTabSwipe<T extends string>(
    tabs: readonly T[],
    activeTab: T,
    setActiveTab: (tab: T) => void
) {
    const idx = tabs.indexOf(activeTab);

    const onSwipeLeft = useCallback(() => {
        if (idx < tabs.length - 1) setActiveTab(tabs[idx + 1]);
    }, [idx, tabs, setActiveTab]);

    const onSwipeRight = useCallback(() => {
        if (idx > 0) setActiveTab(tabs[idx - 1]);
    }, [idx, tabs, setActiveTab]);

    return useSwipeNavigation(onSwipeLeft, onSwipeRight);
}

/**
 * Combined hook: swipe sub-tabs first, fall through to main tabs at edges.
 */
export function useCombinedSwipe<T extends string>(
    currentRoute: TabRoute,
    subTabs: readonly T[],
    activeSubTab: T,
    setActiveSubTab: (tab: T) => void
) {
    const router = useRouter();
    const mainIdx = TAB_ROUTES.indexOf(currentRoute);
    const subIdx = subTabs.indexOf(activeSubTab);

    const onSwipeLeft = useCallback(() => {
        if (subIdx < subTabs.length - 1) {
            setActiveSubTab(subTabs[subIdx + 1]);
        } else if (mainIdx < TAB_ROUTES.length - 1) {
            router.replace(TAB_ROUTES[mainIdx + 1]);
        }
    }, [subIdx, subTabs, setActiveSubTab, mainIdx, router]);

    const onSwipeRight = useCallback(() => {
        if (subIdx > 0) {
            setActiveSubTab(subTabs[subIdx - 1]);
        } else if (mainIdx > 0) {
            router.replace(TAB_ROUTES[mainIdx - 1]);
        }
    }, [subIdx, subTabs, setActiveSubTab, mainIdx, router]);

    return useSwipeNavigation(onSwipeLeft, onSwipeRight);
}
