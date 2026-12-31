import React, { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api';
import type { ProductItem } from '../data/productsData';
import { usePolling } from '../hooks/usePolling';
import type { ChatMessage, StaffAlert } from '../types';
import { useAuth } from './AuthContext';
import { ShopContext } from './useShop';

type Saved = { sku: string; quantity: number };

const readCart = (key: string): Saved[] => {
    try {
        const saved = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(saved) ? saved.filter(i => i?.sku && i.quantity > 0).map(i => ({ sku: String(i.sku), quantity: Number(i.quantity) })) : [];
    } catch {
        return [];
    }
};

const PRODUCTS_CACHE = 'rbotics_products_cache';

/** Products from the last visit, shown while the server answers. Their stock may be out of date, so it is left out. */
const cachedProducts = (): ProductItem[] => {
    try {
        const saved = JSON.parse(localStorage.getItem(PRODUCTS_CACHE) || '[]');
        return Array.isArray(saved) ? saved.map(p => ({ ...p, stock: undefined })) : [];
    } catch {
        return [];
    }
};

const GUEST_CART = 'rbotics_cart_guest';

/** Cart for one shopper. A guest's cart is carried over when they sign in. */
const loadCart = (key: string): Saved[] => {
    const cart = readCart(key);
    if (key === GUEST_CART) return cart;
    for (const item of readCart(GUEST_CART)) {
        const existing = cart.find(i => i.sku === item.sku);
        if (existing) existing.quantity = Math.max(existing.quantity, item.quantity);
        else cart.push(item);
    }
    localStorage.setItem(key, JSON.stringify(cart));
    localStorage.removeItem(GUEST_CART);
    return cart;
};

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { currentUser, isStaff } = useAuth();
    const cartKey = currentUser ? `rbotics_cart_${currentUser.email || currentUser.mobile}` : GUEST_CART;

    const [products, setProducts] = useState<ProductItem[]>(cachedProducts);
    const [live, setLive] = useState(false);
    const [cartState, setCartState] = useState(() => ({ key: cartKey, items: loadCart(cartKey) }));
    const [messageState, setMessageState] = useState<{ userId?: string; list: ChatMessage[] }>({ list: [] });
    const [chatOpen, setChatOpen] = useState(false);
    const [toasts, setToasts] = useState<{ id: number; text: string; kind: 'success' | 'error' }[]>([]);

    // Switched account: show that account's cart
    if (cartState.key !== cartKey) setCartState({ key: cartKey, items: loadCart(cartKey) });

    const refreshProducts = useCallback(async () => {
        const res = await api.get<{ products: ProductItem[] }>('/products');
        setProducts(res.data.products);
        setLive(true);
        try {
            localStorage.setItem(PRODUCTS_CACHE, JSON.stringify(res.data.products));
        } catch { /* storage is full or blocked */ }
    }, []);
    usePolling(refreshProducts, live ? 60_000 : 8_000);

    const userId = currentUser?.id;
    const hasInbox = !!userId && !isStaff;
    const refreshMessages = useCallback(async () => {
        const res = await api.get<{ messages: ChatMessage[] }>('/messages');
        setMessageState({ userId, list: res.data.messages });
    }, [userId]);
    usePolling(refreshMessages, chatOpen ? 5_000 : 20_000, hasInbox);

    const [alertState, setAlertState] = useState<{ userId?: string; list: StaffAlert[] }>({ list: [] });
    const refreshAlerts = useCallback(async () => {
        const res = await api.get<{ notifications: StaffAlert[] }>('/notifications');
        setAlertState({ userId, list: res.data.notifications });
    }, [userId]);
    usePolling(refreshAlerts, 15_000, !!userId && isStaff);

    const messages = useMemo(
        () => (hasInbox && messageState.userId === userId ? messageState.list : []),
        [hasInbox, messageState, userId],
    );

    const markMessagesRead = useCallback(async (id?: string) => {
        await api.post('/messages/read', { id });
        setMessageState(s => ({ ...s, list: s.list.map(m => (!id || m.id === id ? { ...m, read: true } : m)) }));
    }, []);

    const toast = useCallback((text: string, kind: 'success' | 'error' = 'success') => {
        const id = Date.now() + Math.random();
        setToasts(t => [...t.slice(-2), { id, text, kind }]);
        window.setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4000);
    }, []);

    const saveCart = (items: Saved[]) => {
        localStorage.setItem(cartKey, JSON.stringify(items));
        setCartState({ key: cartKey, items });
    };

    // Another tab changed the cart
    useEffect(() => {
        const onStorage = (e: StorageEvent) => {
            if (e.key === cartKey) setCartState({ key: cartKey, items: readCart(cartKey) });
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [cartKey]);

    const cart = useMemo(
        () => cartState.items.flatMap(({ sku, quantity }) => {
            const product = products.find(p => p.sku === sku);
            return product ? [{ product, quantity }] : [];
        }),
        [cartState, products],
    );

    const addToCart = (product: ProductItem, quantity = 1) => {
        const inCart = cartState.items.find(i => i.sku === product.sku)?.quantity ?? 0;
        if (product.stock !== undefined && inCart + quantity > product.stock) {
            toast(product.stock === 0 ? 'This product is out of stock' : `Only ${product.stock} in stock${inCart ? ` (${inCart} already in your cart)` : ''}`, 'error');
            return false;
        }
        saveCart(inCart
            ? cartState.items.map(i => (i.sku === product.sku ? { ...i, quantity: inCart + quantity } : i))
            : [...cartState.items, { sku: product.sku, quantity }]);
        toast('Added to cart');
        return true;
    };

    const setQuantity = (sku: string, quantity: number) =>
        saveCart(quantity < 1
            ? cartState.items.filter(i => i.sku !== sku)
            : cartState.items.map(i => (i.sku === sku ? { ...i, quantity } : i)));

    return (
        <ShopContext.Provider value={{
            products, live, refreshProducts,
            cart, cartCount: cart.reduce((n, l) => n + l.quantity, 0), addToCart, setQuantity, clearCart: () => saveCart([]),
            messages, unread: messages.filter(m => !m.read && m.sender !== 'customer').length, refreshMessages, markMessagesRead,
            alerts: isStaff && alertState.userId === userId ? alertState.list : [], refreshAlerts,
            chatOpen, setChatOpen, toast,
        }}>
            {children}
            <div className="toast-stack" role="status" aria-live="polite">
                {toasts.map(t => (
                    <div key={t.id} className={`shop-toast ${t.kind}`}>
                        <i className={`fas ${t.kind === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}`} aria-hidden="true"></i>{t.text}
                    </div>
                ))}
            </div>
        </ShopContext.Provider>
    );
};
