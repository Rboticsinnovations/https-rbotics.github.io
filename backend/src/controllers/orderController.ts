import crypto from 'crypto';
import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest, isStaff } from '../middleware/auth';
import { NEXT_STATUSES, Order, OrderStatus, toPublicOrder } from '../models/Order';
import { notifyCustomer } from '../models/Message';
import { Product } from '../models/Product';
import { HttpError, num, str } from '../utils/input';

const FREE_SHIPPING_FROM = 999;
const SHIPPING_FEE = 60;

type Line = { sku: string; quantity: number };

const returnStock = async (items: Line[]) => {
    for (const { sku, quantity } of items) await Product.updateOne({ sku }, { $inc: { stock: quantity } });
};

/**
 * Take the items out of stock. The stock check and the decrement are one database operation,
 * so two customers can never both buy the last unit.
 */
const reserveStock = async (lines: Line[]) => {
    const reserved: Line[] = [];
    try {
        for (const line of lines) {
            const { modifiedCount } = await Product.updateOne(
                { sku: line.sku, stock: { $gte: line.quantity }, isVisible: { $ne: false } },
                { $inc: { stock: -line.quantity } }
            );
            if (!modifiedCount) {
                const p = await Product.findOne({ sku: line.sku, isVisible: { $ne: false } }).lean();
                throw new HttpError(409, p ? `Only ${p.stock} left of "${p.name}". Please update your cart.` : 'A product in your cart is no longer available.');
            }
            reserved.push(line);
        }
    } catch (error) {
        await returnStock(reserved);
        throw error;
    }
};

const readShipping = (body: any) => {
    const shipping = {
        name: str(body?.name, 120),
        mobile: str(body?.mobile, 20),
        email: str(body?.email, 200),
        address: str(body?.address, 500),
        city: str(body?.city, 100),
        state: str(body?.state, 100),
        pincode: str(body?.pincode, 6),
    };
    if (!shipping.name || !shipping.address || !shipping.city || !shipping.state) throw new HttpError(400, 'Please fill in the full delivery address');
    if (!/^\+?[\d\s-]{10,16}$/.test(shipping.mobile)) throw new HttpError(400, 'Enter a valid mobile number');
    if (!/^[1-9]\d{5}$/.test(shipping.pincode)) throw new HttpError(400, 'Enter a valid 6-digit PIN code');
    return shipping;
};

/** POST /api/orders  { items: [{ sku, quantity }], shipping, paymentMethod } - prices always come from the database. */
export const createOrder = async (req: AuthRequest, res: Response) => {
    const quantities = new Map<string, number>();
    for (const item of Array.isArray(req.body.items) ? req.body.items.slice(0, 100) : []) {
        const sku = str(item?.sku, 60);
        const quantity = num(item?.quantity);
        if (!sku || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000) throw new HttpError(400, 'Invalid item in cart');
        quantities.set(sku, (quantities.get(sku) || 0) + quantity);
    }
    if (!quantities.size) throw new HttpError(400, 'Your cart is empty');
    const lines = [...quantities].map(([sku, quantity]) => ({ sku, quantity }));
    const shipping = readShipping(req.body.shipping);
    const paymentMethod = str(req.body.paymentMethod);
    if (paymentMethod !== 'cod' && paymentMethod !== 'upi') throw new HttpError(400, 'Choose a payment method');

    await reserveStock(lines);
    try {
        const products = await Product.find({ sku: { $in: lines.map((l) => l.sku) } }).lean();
        const items = lines.map((line) => {
            const p = products.find((x) => x.sku === line.sku);
            if (!p) throw new HttpError(409, 'A product in your cart is no longer available.');
            return { ...line, name: p.name, price: p.price, image: p.images?.[0] };
        });
        const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
        const shippingFee = subtotal > FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
        const order = await Order.create({
            orderNumber: `RB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
            user: req.user.userId,
            items,
            shipping,
            paymentMethod,
            subtotal,
            shippingFee,
            total: subtotal + shippingFee,
            history: [{ status: 'pending' }],
        });
        await notifyCustomer(order, `We received your order ${order.orderNumber}. We will check it and message you here as soon as it is accepted.`)
            .catch((e) => console.error('Order message failed:', e)); // the order itself is saved
        res.status(201).json({ order: toPublicOrder(order) });
    } catch (error) {
        await returnStock(lines);
        throw error;
    }
};

export const listMyOrders = async (req: AuthRequest, res: Response) => {
    const orders = await Order.find({ user: req.user.userId }).sort({ createdAt: -1 }).lean();
    res.json({ orders: orders.map(toPublicOrder) });
};

export const listAllOrders = async (_req: AuthRequest, res: Response) => {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(500).lean();
    res.json({ orders: orders.map(toPublicOrder) });
};

export const getOrder = async (req: AuthRequest, res: Response) => {
    const id = str(req.params.id);
    const order = mongoose.isValidObjectId(id) ? await Order.findById(id).lean() : null;
    if (!order || (!isStaff(req.user.role) && String(order.user) !== req.user.userId)) throw new HttpError(404, 'Order not found');
    res.json({ order: toPublicOrder(order) });
};

/** Change status only if it is still `from`, so stock can never be returned twice. */
const moveOrder = async (id: string, from: OrderStatus, to: OrderStatus, note: string, extra: object = {}) => {
    const order = await Order.findOneAndUpdate(
        { _id: id, status: from },
        { $set: { status: to, ...extra }, $push: { history: { status: to, note, at: new Date() } } },
        { returnDocument: 'after' }
    );
    if (!order) throw new HttpError(409, 'This order was just updated. Refresh and try again.');
    if (to === 'rejected' || to === 'cancelled') await returnStock(order.items.map((i) => ({ sku: i.sku, quantity: i.quantity })));
    return order;
};

/** POST /api/orders/:id/cancel - customers can cancel until the order is accepted. */
export const cancelMyOrder = async (req: AuthRequest, res: Response) => {
    const id = str(req.params.id);
    const existing = mongoose.isValidObjectId(id) ? await Order.findOne({ _id: id, user: req.user.userId }).lean() : null;
    if (!existing) throw new HttpError(404, 'Order not found');
    if (existing.status !== 'pending') throw new HttpError(409, 'This order can no longer be cancelled here. Please message us in chat.');
    const order = await moveOrder(id, 'pending', 'cancelled', 'Cancelled by customer');
    await notifyCustomer(order, `Your order ${order.orderNumber} was cancelled as you asked.`);
    res.json({ order: toPublicOrder(order) });
};

const statusMessage = (order: any, to: OrderStatus, note: string): string => {
    const n = order.orderNumber;
    const tracking = [order.courier && `Courier: ${order.courier}.`, order.trackingId && `Tracking ID: ${order.trackingId}.`].filter(Boolean).join(' ');
    const base: Partial<Record<OrderStatus, string>> = {
        accepted: `Good news! Your order ${n} is accepted and we are preparing it.` +
            (order.paymentMethod === 'upi' ? ' We will send the UPI payment details in this chat.' : ''),
        rejected: `Sorry, we could not accept your order ${n}. Reason: ${note}`,
        packed: `Your order ${n} is packed and ready to ship.`,
        shipped: `Your order ${n} is on its way. ${tracking}`.trim(),
        out_for_delivery: `Your order ${n} is out for delivery today.`,
        delivered: `Your order ${n} was delivered. Thank you! You can now review your products from the order page.`,
        cancelled: `Your order ${n} was cancelled. Reason: ${note}`,
    };
    const needsNote = to !== 'rejected' && to !== 'cancelled' && note;
    return `${base[to]}${needsNote ? ` Note from us: ${note}` : ''}`;
};

/** PATCH /api/orders/:id/status  { status, note?, courier?, trackingId? } (sales, admin) - messages the customer every time. */
export const updateOrderStatus = async (req: AuthRequest, res: Response) => {
    const id = str(req.params.id);
    const to = str(req.body.status) as OrderStatus;
    const note = str(req.body.note, 500);
    const existing = mongoose.isValidObjectId(id) ? await Order.findById(id).lean() : null;
    if (!existing) throw new HttpError(404, 'Order not found');
    const from = existing.status as OrderStatus;
    if (!NEXT_STATUSES[from].includes(to)) throw new HttpError(409, `This order is "${from}" and cannot be changed to "${to}". Refresh and try again.`);
    if ((to === 'rejected' || to === 'cancelled') && !note) throw new HttpError(400, 'Please give the customer a reason');
    const extra = to === 'shipped' ? { courier: str(req.body.courier, 100), trackingId: str(req.body.trackingId, 100) } : {};
    const order = await moveOrder(id, from, to, note, extra);
    await notifyCustomer(order, statusMessage(order, to, note));
    res.json({ order: toPublicOrder(order) });
};
