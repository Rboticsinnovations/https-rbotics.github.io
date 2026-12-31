import mongoose from 'mongoose';

/**
 * One conversation per customer. `system` messages are the automatic order updates
 * (accepted, rejected, shipped...), so chat and order notifications share one inbox.
 */
const messageSchema = new mongoose.Schema(
    {
        customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        sender: { type: String, enum: ['customer', 'admin', 'system'], required: true },
        text: { type: String, required: true, maxlength: 2000 },
        order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
        orderNumber: String,
        edited: { type: Boolean, default: false },
        readByCustomer: { type: Boolean, default: false },
        readByAdmin: { type: Boolean, default: false },
    },
    { timestamps: true }
);

export const Message = mongoose.model('Message', messageSchema);

export const toPublicMessage = (m: any) => ({
    id: String(m._id),
    sender: m.sender as 'customer' | 'admin' | 'system',
    text: m.text,
    orderId: m.order ? String(m.order) : undefined,
    orderNumber: m.orderNumber,
    edited: !!m.edited,
    read: m.readByCustomer,
    createdAt: m.createdAt,
});

/** Automatic message to a customer about their order. */
export const notifyCustomer = (order: { _id: any; user: any; orderNumber: string }, text: string) =>
    Message.create({
        customer: order.user,
        sender: 'system',
        text,
        order: order._id,
        orderNumber: order.orderNumber,
        readByAdmin: true,
    });
