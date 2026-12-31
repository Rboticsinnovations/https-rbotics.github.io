export type OrderStatus = 'pending' | 'accepted' | 'packed' | 'shipped' | 'out_for_delivery' | 'delivered' | 'rejected' | 'cancelled';

export interface Shipping {
    name: string;
    mobile: string;
    email: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
}

export interface Order {
    id: string;
    orderNumber: string;
    userId: string;
    items: { sku: string; name: string; price: number; quantity: number; image?: string }[];
    shipping: Shipping;
    paymentMethod: 'cod' | 'upi';
    subtotal: number;
    shippingFee: number;
    total: number;
    status: OrderStatus;
    nextStatuses: OrderStatus[];
    history: { status: OrderStatus; note?: string; at: string }[];
    courier?: string;
    trackingId?: string;
    createdAt: string;
}

export interface Review {
    id: string;
    sku: string;
    userId: string;
    userName: string;
    rating: number;
    text: string;
    photos: string[];
    createdAt: string;
}

export interface ChatMessage {
    id: string;
    sender: 'customer' | 'admin' | 'system';
    text: string;
    orderId?: string;
    orderNumber?: string;
    edited: boolean;
    read: boolean;
    createdAt: string;
}

/** Something staff should look at: an order to approve or an unread chat. */
export interface StaffAlert {
    id: string;
    kind: 'order' | 'chat';
    title: string;
    text: string;
    at: string;
    count: number;
    userId?: string;
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
    pending: 'Waiting for approval',
    accepted: 'Accepted',
    packed: 'Packed',
    shipped: 'Shipped',
    out_for_delivery: 'Out for delivery',
    delivered: 'Delivered',
    rejected: 'Not accepted',
    cancelled: 'Cancelled',
};

export const PAYMENT_LABEL = { cod: 'Cash on delivery', upi: 'UPI after we accept the order' } as const;

export const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const formatDate = (iso: string, withTime = false) =>
    new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime && { hour: 'numeric', minute: '2-digit' }) });
