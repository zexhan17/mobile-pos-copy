import type { CartItem, CartSummary, Customer, OrderDiscount, OrderTax, Product } from '@/types';
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

interface CartContextType {
    items: CartItem[];
    summary: CartSummary;
    selectedCustomer: Customer | null;
    orderTaxes: OrderTax[];
    orderDiscounts: OrderDiscount[];
    addItem: (product: Product, quantity?: number) => void;
    removeItem: (productId: string) => void;
    updateQuantity: (productId: string, quantity: number) => void;
    setItemDiscount: (productId: string, amount: number, percent: number) => void;
    setSelectedCustomer: (customer: Customer | null) => void;
    addOrderTax: (tax: OrderTax) => void;
    removeOrderTax: (taxId: string) => void;
    addOrderDiscount: (discount: OrderDiscount) => void;
    removeOrderDiscount: (discountId: string) => void;
    clearCart: () => void;
}

const CartContext = createContext<CartContextType>({
    items: [],
    summary: {
        items: [], subtotal: 0,
        total_item_discount: 0, total_item_tax: 0,
        order_discount_amount: 0, order_tax_amount: 0,
        total_discount: 0, total_tax: 0, grand_total: 0,
    },
    selectedCustomer: null,
    orderTaxes: [],
    orderDiscounts: [],
    addItem: () => { },
    removeItem: () => { },
    updateQuantity: () => { },
    setItemDiscount: () => { },
    setSelectedCustomer: () => { },
    addOrderTax: () => { },
    removeOrderTax: () => { },
    addOrderDiscount: () => { },
    removeOrderDiscount: () => { },
    clearCart: () => { },
});

export function CartProvider({ children }: { children: React.ReactNode }) {
    const [items, setItems] = useState<CartItem[]>([]);
    const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
    const [orderTaxes, setOrderTaxes] = useState<OrderTax[]>([]);
    const [orderDiscounts, setOrderDiscounts] = useState<OrderDiscount[]>([]);

    const addItem = useCallback((product: Product, quantity = 1) => {
        setItems(prev => {
            const existing = prev.find(i => i.product.id === product.id);
            if (existing) {
                return prev.map(i =>
                    i.product.id === product.id
                        ? { ...i, quantity: i.quantity + quantity }
                        : i
                );
            }
            return [...prev, { product, quantity, discount_amount: 0, discount_percent: 0 }];
        });
    }, []);

    const removeItem = useCallback((productId: string) => {
        setItems(prev => prev.filter(i => i.product.id !== productId));
    }, []);

    const updateQuantity = useCallback((productId: string, quantity: number) => {
        if (quantity <= 0) {
            setItems(prev => prev.filter(i => i.product.id !== productId));
            return;
        }
        setItems(prev =>
            prev.map(i => (i.product.id === productId ? { ...i, quantity } : i))
        );
    }, []);

    const setItemDiscount = useCallback((productId: string, amount: number, percent: number) => {
        setItems(prev =>
            prev.map(i =>
                i.product.id === productId
                    ? { ...i, discount_amount: amount, discount_percent: percent }
                    : i
            )
        );
    }, []);

    const clearCart = useCallback(() => {
        setItems([]);
        setSelectedCustomer(null);
        setOrderTaxes([]);
        setOrderDiscounts([]);
    }, []);

    const addOrderTax = useCallback((tax: OrderTax) => {
        setOrderTaxes(prev => [...prev.filter(t => t.id !== tax.id), tax]);
    }, []);

    const removeOrderTax = useCallback((taxId: string) => {
        setOrderTaxes(prev => prev.filter(t => t.id !== taxId));
    }, []);

    const addOrderDiscount = useCallback((discount: OrderDiscount) => {
        setOrderDiscounts(prev => [...prev.filter(d => d.id !== discount.id), discount]);
    }, []);

    const removeOrderDiscount = useCallback((discountId: string) => {
        setOrderDiscounts(prev => prev.filter(d => d.id !== discountId));
    }, []);

    const summary = useMemo<CartSummary>(() => {
        let subtotal = 0;
        let totalItemDiscount = 0;
        let totalItemTax = 0;

        for (const item of items) {
            const lineSubtotal = item.product.selling_price * item.quantity;
            const lineDiscount = item.discount_amount || (item.discount_percent / 100) * lineSubtotal;
            const taxable = lineSubtotal - lineDiscount;
            const lineTax = (item.product.tax_percent / 100) * taxable;

            subtotal += lineSubtotal;
            totalItemDiscount += lineDiscount;
            totalItemTax += lineTax;
        }

        const afterItemAdjustments = subtotal - totalItemDiscount + totalItemTax;

        // Order-level discounts
        let orderDiscountAmount = 0;
        for (const d of orderDiscounts) {
            if (d.type === 'percent') {
                orderDiscountAmount += (d.value / 100) * afterItemAdjustments;
            } else {
                orderDiscountAmount += d.value;
            }
        }

        const afterOrderDiscount = afterItemAdjustments - orderDiscountAmount;

        // Order-level taxes
        let orderTaxAmount = 0;
        for (const t of orderTaxes) {
            orderTaxAmount += (t.percent / 100) * afterOrderDiscount;
        }

        return {
            items,
            subtotal,
            total_item_discount: totalItemDiscount,
            total_item_tax: totalItemTax,
            order_discount_amount: orderDiscountAmount,
            order_tax_amount: orderTaxAmount,
            total_discount: totalItemDiscount + orderDiscountAmount,
            total_tax: totalItemTax + orderTaxAmount,
            grand_total: afterOrderDiscount + orderTaxAmount,
        };
    }, [items, orderTaxes, orderDiscounts]);

    return (
        <CartContext.Provider
            value={{
                items, summary,
                selectedCustomer, orderTaxes, orderDiscounts,
                addItem, removeItem, updateQuantity, setItemDiscount,
                setSelectedCustomer,
                addOrderTax, removeOrderTax,
                addOrderDiscount, removeOrderDiscount,
                clearCart,
            }}>
            {children}
        </CartContext.Provider>
    );
}

export const useCart = () => useContext(CartContext);
