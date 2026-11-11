import mongoose, { Document, Model, Schema } from 'mongoose';
import { ALL_ADMIN_MODULE_KEYS, AdminModuleKey, AdminRole } from '@/lib/adminModules';

export const AUDIT_MODULES = [...ALL_ADMIN_MODULE_KEYS, 'auth', 'system'] as const;
export type AuditModule = AdminModuleKey | 'auth' | 'system';

export interface IAdminAuditLog extends Document {
  actorId: string;
  actorEmail: string;
  actorName: string;
  actorRole: AdminRole;
  action: string;
  module: AuditModule;
  targetId?: string;
  summary: string;
  requestId: string;
  ip: string;
  createdAt: Date;
}

const AdminAuditLogSchema = new Schema<IAdminAuditLog>(
  {
    actorId: { type: String, required: true, trim: true },
    actorEmail: { type: String, required: true, lowercase: true, trim: true },
    actorName: { type: String, default: '', trim: true },
    actorRole: { type: String, enum: ['admin', 'staff'], required: true },
    action: { type: String, required: true, trim: true },
    module: { type: String, enum: AUDIT_MODULES, required: true },
    targetId: { type: String, default: '', trim: true },
    summary: { type: String, default: '', maxlength: 500 },
    requestId: { type: String, required: true, trim: true },
    ip: { type: String, default: 'unknown', trim: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// 365-day retention + fast query patterns for Staff Management Audit Log tab
AdminAuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 31536000 });
AdminAuditLogSchema.index({ actorId: 1, createdAt: -1 });
AdminAuditLogSchema.index({ module: 1, createdAt: -1 });
AdminAuditLogSchema.index({ action: 1, createdAt: -1 });

const AdminAuditLog: Model<IAdminAuditLog> =
  mongoose.models.AdminAuditLog ||
  mongoose.model<IAdminAuditLog>('AdminAuditLog', AdminAuditLogSchema);

export default AdminAuditLog;
