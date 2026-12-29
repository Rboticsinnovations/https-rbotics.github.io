import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Enquiry } from '../models/Enquiry';
import { HttpError, str } from '../utils/input';

export const createEnquiry = async (req: Request, res: Response) => {
    const enquiry = {
        name: str(req.body.name, 120),
        email: str(req.body.email, 200),
        mobile: str(req.body.mobile, 30),
        subject: str(req.body.subject, 200),
        message: str(req.body.message, 5000),
    };
    if (!enquiry.name || !enquiry.subject || !enquiry.message) throw new HttpError(400, 'Please fill in your name, subject and message');
    if (!/^\S+@\S+\.\S+$/.test(enquiry.email)) throw new HttpError(400, 'Enter a valid email address');
    await Enquiry.create(enquiry);
    res.status(201).json({ success: true });
};

export const listEnquiries = async (_req: Request, res: Response) => {
    const enquiries = await Enquiry.find().sort({ createdAt: -1 }).limit(500).lean();
    res.json({ enquiries: enquiries.map(({ _id, name, email, mobile, subject, message, createdAt }) => ({ id: String(_id), name, email, mobile, subject, message, createdAt })) });
};

export const deleteEnquiry = async (req: Request, res: Response) => {
    const id = str(req.params.id);
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Enquiry not found');
    await Enquiry.deleteOne({ _id: id });
    res.json({ success: true });
};
