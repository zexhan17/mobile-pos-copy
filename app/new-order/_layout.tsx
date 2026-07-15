import { Stack } from 'expo-router';

export default function NewOrderLayout() {
    return (
        <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="customer" />
            <Stack.Screen name="payment" />
        </Stack>
    );
}
