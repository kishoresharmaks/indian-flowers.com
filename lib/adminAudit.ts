import AdminAuditLog, { AuditModule } from '@/models/AdminAuditLog';
import { AdminRole } from '@/lib/adminModules';
import { sanitizeRequestId } from '@/lib/adminConstants';
import { getClientIp } from '@/lib/rateLimit';

const SECRET_FIELD_NAMES = new Set([
  'password',
  'currentPassword',
  'newPassword',
  'passwordHash',
  'razorpayKeySecret',
  'fedexSecretKey',
  'fedexAuthKey',
  'bankAccountNo',
  'bankRoutingNo',
  'bankHolder',
  'bankName',
  'companyTaxId',
  'stateTaxPermitId',
  'msg91AuthKey',
  'brevoApiKey',
  'smtpPass',
  'admin_token',
  'admin_pos_unlocked',
]);

export function redactSensitiveKeys(keys: readonly string[]): string[] {
  return keys.filter((k) => !SECRET_FIELD_NAMES.has(k));
}

export interface AuditActorInput {
  id: string;
  email: string;
  name?: string;
  role: AdminRole;
  requestId?: string;
}

export interface RecordAdminAuditParams {
  req?: Request;
  actor: AuditActorInput;
  action: string;
  module: AuditModule;
  targetId?: string;
  summary: string;
}

/**
 * Writes an audit record in fail-open mode so transient logging errors
 * never block storefront or billing operations.
 */
export async function recordAdminAudit(params: RecordAdminAuditParams): Promise<void> {
  try {
    const requestId =
      params.actor.requestId ||
      sanitizeRequestId(params.req?.headers?.get('x-request-id'));
    const ip = params.req ? getClientIp(params.req) : 'internal';
    const actorName = params.actor.name?.trim() || params.actor.email.split('@')[0] || 'Admin';

    await AdminAuditLog.create({
      actorId: String(params.actor.id || 'unknown'),
      actorEmail: String(params.actor.email || 'unknown@local').toLowerCase(),
      actorName,
      actorRole: params.actor.role,
      action: params.action,
      module: params.module,
      targetId: params.targetId ? String(params.targetId) : '',
      summary: String(params.summary || '').slice(0, 500),
      requestId,
      ip,
    });
  } catch (err) {
    console.warn('[AdminAudit] Failed to persist audit log:', err);
  }
}
