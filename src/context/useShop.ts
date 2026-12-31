import { createContext, useContext } from 'react';
import type { ProductItem } from '../data/productsData';
import type { ChatMessage, StaffAlert } from '../types';

export interface CartLine {
    product: ProductItem;
    quantity: number;
}

export interface ShopContextType {
    products: ProductItem[];
    /** True once products and stock come from the server. */
    live: boolean;
    refreshProducts: () => Promise<void>;
    cart: CartLine[];
    cartCount: number;
    addToCart: (product: ProductItem, quantity?: number) => boolean;
    setQuantity: (sku: string, quantity: number) => void;
    clearCart: () => void;
    /** Chat and order updates of the signed-in customer. */
    messages: ChatMessage[];
    unread: number;
    refreshMessages: () => Promise<void>;
    /** Mark one message as read, or all of them. */
    markMessagesRead: (id?: string) => Promise<void>;
    /** New orders and unread chats, for sales and admin. */
    alerts: StaffAlert[];
    refreshAlerts: () => Promise<void>;
    chatOpen: boolean;
    setChatOpen: (open: boolean) => void;
    toast: (text: string, kind?: 'success' | 'error') => void;
}

export const ShopContext = createContext<ShopContextType | null>(null);

export const useShop = () => {
    const ctx = useContext(ShopContext);
    if (!ctx) throw new Error('useShop must be used within ShopProvider');
    return ctx;
};
