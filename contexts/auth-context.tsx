import { getDatabase } from '@/db/database';
import { authenticateUser, getUserById } from '@/services/auth';
import type { User } from '@/types';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

const LAST_USER_KEY = 'pos_last_user_id';

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    isDbReady: boolean;
    login: (pin: string) => Promise<boolean>;
    loginByUser: (u: User) => void;
    getLastUserId: () => Promise<string | null>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
    user: null,
    isLoading: true,
    isDbReady: false,
    login: async () => false,
    loginByUser: () => { },
    getLastUserId: async () => null,
    logout: () => { },
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isDbReady, setIsDbReady] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                await getDatabase();
                setIsDbReady(true);
            } catch (e) {
                console.error('Failed to initialize database:', e);
            } finally {
                setIsLoading(false);
            }
        })();
    }, []);

    const login = useCallback(async (pin: string): Promise<boolean> => {
        try {
            const u = await authenticateUser(pin);
            if (u) {
                setUser(u);
                await SecureStore.setItemAsync(LAST_USER_KEY, u.id);
                return true;
            }
            return false;
        } catch {
            return false;
        }
    }, []);

    const loginByUser = useCallback((u: User) => {
        setUser(u);
    }, []);

    const getLastUserId = useCallback(async (): Promise<string | null> => {
        try {
            return await SecureStore.getItemAsync(LAST_USER_KEY);
        } catch {
            return null;
        }
    }, []);

    const logout = useCallback(() => {
        setUser(null);
    }, []);

    return (
        <AuthContext.Provider value={{ user, isLoading, isDbReady, login, loginByUser, getLastUserId, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
