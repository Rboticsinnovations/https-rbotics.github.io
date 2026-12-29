import express, { Router } from 'express';
import { requireDb } from '../controllers/authController';
import { verifyAdmin, verifyStaff, verifyToken } from '../middleware/auth';
import * as products from '../controllers/productController';
import * as orders from '../controllers/orderController';
import * as reviews from '../controllers/reviewController';
import * as messages from '../controllers/messageController';
import * as enquiries from '../controllers/enquiryController';

/** Everything the shop needs: products, orders, reviews, chat and contact enquiries. */
const router = Router();
const user = [verifyToken];
const staff = [verifyToken, verifyStaff]; // sales users and admins
const admin = [verifyToken, verifyAdmin];

// Reviews carry up to 3 photos, so only this route accepts a large body.
router.use('/reviews', express.json({ limit: '4mb' }));
router.use(express.json());
router.use((req, _res, next) => {
    req.body ??= {}; // requests without a body
    next();
});
router.use(requireDb);

router.get('/products', products.listProducts);
router.get('/products/all', admin, products.listAllProducts);
router.post('/products', admin, products.createProduct);
router.put('/products/:sku', admin, products.updateProduct);
router.patch('/products/:sku', admin, products.patchProduct);
router.delete('/products/:sku', admin, products.deleteProduct);

router.get('/orders', staff, orders.listAllOrders);
router.get('/orders/mine', user, orders.listMyOrders);
router.post('/orders', user, orders.createOrder);
router.get('/orders/:id', user, orders.getOrder);
router.post('/orders/:id/cancel', user, orders.cancelMyOrder);
router.patch('/orders/:id/status', staff, orders.updateOrderStatus);

router.get('/reviews', reviews.listReviews);
router.get('/reviews/all', admin, reviews.listAllReviews);
router.get('/reviews/can-review', user, reviews.canReview);
router.get('/reviews/:id/photos/:index', reviews.getPhoto);
router.post('/reviews', user, reviews.createReview);
router.delete('/reviews/:id', user, reviews.deleteReview);

router.get('/messages', user, messages.myMessages);
router.post('/messages', user, messages.sendMyMessage);
router.post('/messages/read', user, messages.markMyMessagesRead);
router.get('/messages/threads', staff, messages.listThreads);
router.get('/messages/threads/:userId', staff, messages.getThread);
router.post('/messages/threads/:userId', staff, messages.replyToThread);

router.post('/enquiries', enquiries.createEnquiry);
router.get('/enquiries', staff, enquiries.listEnquiries);
router.delete('/enquiries/:id', admin, enquiries.deleteEnquiry);

export default router;
