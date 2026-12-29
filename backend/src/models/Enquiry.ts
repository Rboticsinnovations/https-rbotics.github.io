import mongoose from 'mongoose';

/** Message sent from the public contact form. */
const enquirySchema = new mongoose.Schema(
    {
        name: { type: String, required: true, maxlength: 120 },
        email: { type: String, required: true, maxlength: 200 },
        mobile: { type: String, default: '', maxlength: 30 },
        subject: { type: String, required: true, maxlength: 200 },
        message: { type: String, required: true, maxlength: 5000 },
    },
    { timestamps: true }
);

export const Enquiry = mongoose.model('Enquiry', enquirySchema);
