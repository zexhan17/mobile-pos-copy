/** Main tab routes in order, used for swipe navigation */
export const TAB_ROUTES = [
    '/(tabs)',
    '/(tabs)/pos',
    '/(tabs)/inventory',
    '/(tabs)/ledger',
    '/(tabs)/reports',
    '/(tabs)/settings',
] as const;

export type TabRoute = (typeof TAB_ROUTES)[number];
