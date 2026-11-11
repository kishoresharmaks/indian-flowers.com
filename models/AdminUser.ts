import mongoose, { Document, Model, Schema } from 'mongoose';
import { AdminRole } from '@/lib/adminModules';

export interface IAdminUser extends Document {
  name?: string;
  email: string;
  passwordHash: string;
  role?: AdminRole;
  permissions?: string[];
  isActive?: boolean;
  tokenVersion?: number;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AdminUserSchema = new Schema<IAdminUser>(
  {
    name: { type: String, default: '', trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    // Intentionally omit a read-time `'staff'` default so legacy AdminUser docs
    // lacking `role` coalesce to `'admin'` when read via `.lean()`.
    role: { type: String, enum: ['admin', 'staff'] },
    permissions: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

AdminUserSchema.index({ role: 1, isActive: 1 });

const AdminUser: Model<IAdminUser> =
  mongoose.models.AdminUser || mongoose.model<IAdminUser>('AdminUser', AdminUserSchema);
export default AdminUser;
