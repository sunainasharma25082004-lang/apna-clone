import mongoose from 'mongoose';

const uploadedFileSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    fileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, default: 0 },
    category: { type: String, default: 'image' }, // 'image' | 'brochure'
    dataBase64: { type: String, required: true }
  },
  { timestamps: true }
);

export const UploadedFile = mongoose.models.UploadedFile || mongoose.model('UploadedFile', uploadedFileSchema);
