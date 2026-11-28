import mongoose from 'mongoose';

const bookingPaymentSchema = new mongoose.Schema(
  {
    receiptNo: { type: String, required: true },
    amount: { type: Number, default: 200, required: true },
    currency: { type: String, default: 'INR' },
    purpose: {
      type: String,
      enum: ['college_booking', 'course_booking', 'brochure_download', 'seat_booking'],
      default: 'college_booking'
    },
    status: { type: String, default: 'paid' },
    paymentMethod: { type: String, default: 'UPI' },
    paidTo: { type: String, default: 'Unity' },
    studentName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, default: '' },
    collegeName: { type: String, default: '' },
    collegeSlug: { type: String, default: '' },
    programId: { type: String, default: '' },
    programName: { type: String, default: '' },
    brochureUrl: { type: String, default: '' }
  },
  { timestamps: true }
);

export const BookingPayment = mongoose.models.BookingPayment || mongoose.model('BookingPayment', bookingPaymentSchema);
