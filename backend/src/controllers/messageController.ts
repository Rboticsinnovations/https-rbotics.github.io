import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest, isStaff } from '../middleware/auth';
import { Message, toPublicMessage } from '../models/Message';
import { User } from '../models/User';
import { HttpError, str } from '../utils/input';

const readText = (value: unknown) => {
    const text = str(value, 2000);
    if (!text) throw new HttpError(400, 'Type a message first');
    return text;
};

/** The newest 200 messages of one conversation, oldest first. */
const conversation = async (customer: string) =>
    (await Message.find({ customer }).sort({ createdAt: -1 }).limit(200).lean()).reverse().map(toPublicMessage);

const customerParam = async (req: AuthRequest) => {
    const id = str(req.params.userId);
    if (!mongoose.isValidObjectId(id) || !(await User.exists({ _id: id, role: 'user' }))) throw new HttpError(404, 'Customer not found');
    return id;
};

/* ---- Customer ---- */

export const myMessages = async (req: AuthRequest, res: Response) => {
    res.json({ messages: await conversation(req.user.userId) });
};

export const sendMyMessage = async (req: AuthRequest, res: Response) => {
    if (isStaff(req.user.role)) throw new HttpError(403, 'Staff reply to customers from the dashboard');
    const message = await Message.create({ customer: req.user.userId, sender: 'customer', text: readText(req.body.text), readByCustomer: true });
    res.status(201).json({ message: toPublicMessage(message) });
};

/** POST /api/messages/read  { id? } - one message, or all of them. */
export const markMyMessagesRead = async (req: AuthRequest, res: Response) => {
    const id = str(req.body.id);
    if (id && !mongoose.isValidObjectId(id)) throw new HttpError(404, 'Message not found');
    await Message.updateMany({ customer: req.user.userId, readByCustomer: false, ...(id && { _id: id }) }, { $set: { readByCustomer: true } });
    res.json({ success: true });
};

/* ---- Edit and delete: customers their own messages, staff the shop's replies. Order updates stay as they are. ---- */

const ownMessage = (req: AuthRequest) => {
    const id = str(req.params.id);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Message not found');
    return isStaff(req.user.role) ? { _id: id, sender: 'admin' as const } : { _id: id, sender: 'customer' as const, customer: req.user.userId };
};

export const editMessage = async (req: AuthRequest, res: Response) => {
    const message = await Message.findOneAndUpdate(ownMessage(req), { $set: { text: readText(req.body.text), edited: true } }, { returnDocument: 'after' });
    if (!message) throw new HttpError(404, 'Message not found');
    res.json({ message: toPublicMessage(message) });
};

export const deleteMessage = async (req: AuthRequest, res: Response) => {
    const { deletedCount } = await Message.deleteOne(ownMessage(req));
    if (!deletedCount) throw new HttpError(404, 'Message not found');
    res.json({ success: true });
};

/* ---- Staff ---- */

/** One row per customer, newest first. */
export const loadThreads = async () => {
    const threads = await Message.aggregate([
        { $sort: { createdAt: -1 } },
        {
            $group: {
                _id: '$customer',
                lastText: { $first: '$text' },
                lastSender: { $first: '$sender' },
                lastAt: { $first: '$createdAt' },
                unread: { $sum: { $cond: [{ $and: [{ $eq: ['$sender', 'customer'] }, { $eq: ['$readByAdmin', false] }] }, 1, 0] } },
            },
        },
        { $sort: { lastAt: -1 } },
        { $limit: 200 },
    ]);
    const users = await User.find({ _id: { $in: threads.map((t) => t._id) }, role: 'user' }).lean();
    return threads.flatMap((t) => {
        const user = users.find((u) => String(u._id) === String(t._id));
        if (!user) return []; // the account was deleted, or is a staff account
        return [{ userId: String(t._id), name: user.name, contact: user.email || user.phone || '', lastText: t.lastText as string, lastSender: t.lastSender, lastAt: t.lastAt as Date, unread: t.unread as number }];
    });
};

export const listThreads = async (_req: AuthRequest, res: Response) => {
    res.json({ threads: await loadThreads() });
};

/** DELETE /api/messages/threads/:userId (admin) - the whole conversation. The customer's orders are not touched. */
export const deleteThread = async (req: AuthRequest, res: Response) => {
    await Message.deleteMany({ customer: await customerParam(req) });
    res.json({ success: true });
};

export const getThread = async (req: AuthRequest, res: Response) => {
    const customer = await customerParam(req);
    await Message.updateMany({ customer, readByAdmin: false }, { $set: { readByAdmin: true } });
    res.json({ messages: await conversation(customer) });
};

export const replyToThread = async (req: AuthRequest, res: Response) => {
    const customer = await customerParam(req);
    const message = await Message.create({ customer, sender: 'admin', text: readText(req.body.text), readByAdmin: true });
    res.status(201).json({ message: toPublicMessage(message) });
};
