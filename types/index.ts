// ============ Entity Types ============

export interface User {
    id: string;
    name: string;
    pin: string;
    role: 'owner' | 'cashier';
    is_active: number;
    created_at: string;
    updated_at: string;
}

export interface Category {
    id: string;
    name: string;
    created_at: string;
}

export interface Product {
    id: string;
    name: string;
    sku: string | null;
    barcode: string | null;
    category_id: string | null;
    purchase_price: number;
    selling_price: number;
    quantity_in_stock: number;
    min_stock_level: number;
    tax_percent: number;
    unit_type: 'pcs' | 'kg' | 'liter' | 'box';
    image_uri: string | null;
    is_active: number;
    created_at: string;
    updated_at: string;
}

export interface Customer {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    opening_balance: number;
    current_balance: number;
    created_at: string;
    updated_at: string;
}

export interface Supplier {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    opening_balance: number;
    current_balance: number;
    created_at: string;
    updated_at: string;
}

export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'credit';
export type SaleStatus = 'completed' | 'cancelled' | 'refunded';

export interface Sale {
    id: string;
    invoice_number: string;
    customer_id: string | null;
    user_id: string;
    subtotal: number;
    discount_amount: number;
    discount_percent: number;
    tax_amount: number;
    grand_total: number;
    paid_amount: number;
    change_amount: number;
    payment_method: PaymentMethod;
    status: SaleStatus;
    notes: string | null;
    created_at: string;
}

export interface SaleItem {
    id: string;
    sale_id: string;
    product_id: string;
    product_name: string;
    quantity: number;
    unit_price: number;
    discount_amount: number;
    tax_percent: number;
    tax_amount: number;
    total: number;
}

export interface Purchase {
    id: string;
    reference_number: string | null;
    supplier_id: string | null;
    user_id: string;
    subtotal: number;
    tax_amount: number;
    grand_total: number;
    paid_amount: number;
    status: 'completed' | 'pending' | 'cancelled';
    payment_status: 'paid' | 'unpaid' | 'partial';
    notes: string | null;
    created_at: string;
}

export interface PurchaseItem {
    id: string;
    purchase_id: string;
    product_id: string;
    product_name: string;
    quantity: number;
    unit_price: number;
    tax_percent: number;
    tax_amount: number;
    total: number;
}

export type ExpenseCategory = 'rent' | 'electricity' | 'staff_salary' | 'transport' | 'miscellaneous';

export interface Expense {
    id: string;
    category: ExpenseCategory;
    amount: number;
    description: string | null;
    receipt_image_uri: string | null;
    user_id: string;
    created_at: string;
}

export interface LedgerTransaction {
    id: string;
    entity_type: 'customer' | 'supplier';
    entity_id: string;
    type: 'credit' | 'debit' | 'payment';
    amount: number;
    balance_after: number;
    reference_id: string | null;
    reference_type: 'sale' | 'purchase' | 'payment' | 'adjustment' | null;
    description: string | null;
    created_at: string;
}

export interface StockMovement {
    id: string;
    product_id: string;
    type: 'sale' | 'purchase' | 'adjustment' | 'return';
    quantity: number;
    quantity_before: number;
    quantity_after: number;
    reference_id: string | null;
    reference_type: string | null;
    notes: string | null;
    user_id: string;
    created_at: string;
}

export interface CashBookEntry {
    id: string;
    type: 'in' | 'out' | 'opening';
    amount: number;
    balance_after: number;
    reference_type: string | null;
    reference_id: string | null;
    description: string | null;
    user_id: string;
    created_at: string;
}

export interface Setting {
    key: string;
    value: string;
    updated_at: string;
}

// ============ Tax / Discount Config Types ============

export interface TaxConfig {
    id: string;
    name: string;
    percent: number;
    is_active: number;
    is_default: number;
    created_at: string;
}

export interface DiscountConfig {
    id: string;
    name: string;
    type: 'percent' | 'fixed';
    value: number;
    is_active: number;
    created_at: string;
}

export interface SalePaymentRecord {
    id: string;
    sale_id: string;
    amount: number;
    method: 'cash' | 'card' | 'bank_transfer';
    note: string | null;
    user_id: string;
    created_at: string;
}

export interface SaleTax {
    id: string;
    sale_id: string;
    tax_config_id: string | null;
    name: string;
    percent: number;
    amount: number;
}

export interface SaleDiscount {
    id: string;
    sale_id: string;
    discount_config_id: string | null;
    name: string;
    type: 'percent' | 'fixed';
    value: number;
    amount: number;
}

// ============ Cart Types (in-memory for POS) ============

/** A tax applied at the order level (not per-item) */
export interface OrderTax {
    id: string;
    tax_config_id: string | null;
    name: string;
    percent: number;
}

/** A discount applied at the order level */
export interface OrderDiscount {
    id: string;
    discount_config_id: string | null;
    name: string;
    type: 'percent' | 'fixed';
    value: number;
}

export interface CartItem {
    product: Product;
    quantity: number;
    discount_amount: number;
    discount_percent: number;
}

export interface CartSummary {
    items: CartItem[];
    subtotal: number;
    total_item_discount: number;
    total_item_tax: number;
    order_discount_amount: number;
    order_tax_amount: number;
    total_discount: number;
    total_tax: number;
    grand_total: number;
}

// ============ Dashboard Types ============

export interface DashboardData {
    todaySales: number;
    todayProfit: number;
    totalReceivables: number;
    totalPayables: number;
    lowStockCount: number;
    cashInHand: number;
}

// ============ Held Orders ============

export interface HeldOrder {
    id: string;
    label: string | null;
    customer_id: string | null;
    customer_name: string | null;
    items_json: string;
    taxes_json: string;
    discounts_json: string;
    subtotal: number;
    grand_total: number;
    user_id: string;
    created_at: string;
}
