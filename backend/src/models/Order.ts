import mongoose from 'mongoose';

export const ORDER_STATUSES = [
    'pending', // placed, waiting for the admin
    'accepted',
    'packed',
    'shipped',
    'out_for_delivery',
    'delivered',
    'rejected',
    'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Which status an admin may move an order to next. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
    pending: ['accepted', 'rejected'],
    accepted: ['packed', 'cancelled'],
    packed: ['shipped', 'cancelled'],
    shipped: ['out_for_delivery', 'delivered'],
    out_for_delivery: ['delivered'],
    delivered: [],
    rejected: [],
    cancelled: [],
};

const orderSchema = new mongoose.Schema(
    {
        orderNumber: { type: String, required: true, unique: true },
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        // Name and price are copied so later product edits don't change past orders.
        items: [
            {
                _id: false,
                sku: { type: String, required: true },
                name: { type: String, required: true },
                price: { type: Number, required: true },
                quantity: { type: Number, required: true, min: 1 },
                image: String,
            },
        ],
        shipping: {
            name: String,
            mobile: String,
            email: String,
            address: String,
            city: String,
            state: String,
            pincode: String,
        },
        paymentMethod: { type: String, enum: ['cod', 'upi'], required: true },
        subtotal: Number,
        shippingFee: Number,
        total: Number,
        status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
        history: [{ _id: false, status: String, note: String, at: { type: Date, default: Date.now } }],
        courier: String,
        trackingId: String,
    },
    { timestamps: true }
);

export const Order = mongoose.model('Order', orderSchema);

export const toPublicOrder = (o: any) => ({
    id: String(o._id),
    orderNumber: o.orderNumber,
    userId: String(o.user),
    items: o.items.map((i: any) => ({ sku: i.sku, name: i.name, price: i.price, quantity: i.quantity, image: i.image })),
    shipping: o.shipping,
    paymentMethod: o.paymentMethod,
    subtotal: o.subtotal,
    shippingFee: o.shippingFee,
    total: o.total,
    status: o.status as OrderStatus,
    nextStatuses: NEXT_STATUSES[o.status as OrderStatus],
    history: o.history.map((h: any) => ({ status: h.status, note: h.note, at: h.at })),
    courier: o.courier,
    trackingId: o.trackingId,
    createdAt: o.createdAt,
});
