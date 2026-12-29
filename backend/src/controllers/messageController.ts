import { Response } from 'express';
import mongoose from 'mongoose';
import { AuthRequest } from '../middleware/auth';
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
    if (!mongoose.isValidObjectId(id) || !(await User.exists({ _id: id }))) throw new HttpError(404, 'Customer not found');
    return id;
};

/* ---- Customer ---- */

export const myMessages = async (req: AuthRequest, res: Response) => {
    res.json({ messages: await conversation(req.user.userId) });
};

export const sendMyMessage = async (req: AuthRequest, res: Response) => {
    const message = await Message.create({ customer: req.user.userId, sender: 'customer', text: readText(req.body.text), readByCustomer: true });
    res.status(201).json({ message: toPublicMessage(message) });
};

export const markMyMessagesRead = async (req: AuthRequest, res: Response) => {
    await Message.updateMany({ customer: req.user.userId, readByCustomer: false }, { $set: { readByCustomer: true } });
    res.json({ success: true });
};

/* ---- Admin ---- */

export const listThreads = async (_req: AuthRequest, res: Response) => {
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
    const users = await User.find({ _id: { $in: threads.map((t) => t._id) } }).lean();
    res.json({
        threads: threads.flatMap((t) => {
            const user = users.find((u) => String(u._id) === String(t._id));
            if (!user) return []; // customer account was deleted
            return [{ userId: String(t._id), name: user.name, contact: user.email || user.phone || '', lastText: t.lastText, lastSender: t.lastSender, lastAt: t.lastAt, unread: t.unread }];
        }),
    });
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
