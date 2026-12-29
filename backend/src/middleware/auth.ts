import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
    user?: any;
}

export const verifyToken = (req: AuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers['authorization'];
    if (!authHeader) return res.sendStatus(401);

    const token = authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);

    jwt.verify(token, process.env.ACCESS_TOKEN_SECRET!, (err, decoded) => {
        // 401 (not 403) so the frontend's interceptor refreshes an expired access token.
        if (err) return res.sendStatus(401);
        req.user = decoded;
        next();
    });
};

/** Sales users and admins: orders, customer chats and enquiries. */
export const isStaff = (role?: string) => role === 'admin' || role === 'sales';

export const verifyStaff = (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!isStaff(req.user?.role)) return res.sendStatus(403);
    next();
};

export const verifyAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
    if (req.user?.role !== 'admin') return res.sendStatus(403);
    next();
};
