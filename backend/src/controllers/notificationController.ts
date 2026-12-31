import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { Order } from '../models/Order';
import { loadThreads } from './messageController';

/** GET /api/notifications (sales, admin) - what needs attention now: orders to approve and unread chats. */
export const listNotifications = async (_req: AuthRequest, res: Response) => {
    const [orders, threads] = await Promise.all([
        Order.find({ status: 'pending' }).sort({ createdAt: -1 }).limit(100).lean(),
        loadThreads(),
    ]);
    const notifications = [
        ...orders.map((o) => ({ id: `order-${o._id}`, kind: 'order', title: `New order ${o.orderNumber}`, text: `${o.shipping?.name || 'Customer'} is waiting for approval`, at: o.createdAt, count: 1 })),
        ...threads.filter((t) => t.unread > 0).map((t) => ({ id: `chat-${t.userId}`, kind: 'chat', title: `Message from ${t.name}`, text: t.lastText, at: t.lastAt, count: t.unread, userId: t.userId })),
    ].sort((a, b) => +new Date(b.at) - +new Date(a.at));
    res.json({ notifications });
};
