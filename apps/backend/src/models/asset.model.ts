import mongoose, { Schema } from 'mongoose';

const uploadedAssetSchema = new Schema(
  {
    filename: { type: String, required: true, unique: true, index: true },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
    size: { type: Number, required: true },
  },
  { timestamps: true }
);

export const UploadedAsset = mongoose.model('UploadedAsset', uploadedAssetSchema);
