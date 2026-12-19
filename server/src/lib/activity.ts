import type { Request } from 'express';
import { ActivityLog } from '../models/system.js';

export async function logActivity(req: Request, action: string, entityType = '', entityId = '', summary = '') {
  try {
    await ActivityLog.create({
      userId: req.user?.id ?? null,
      userEmail: req.user?.email ?? '',
      action,
      entityType,
      entityId: String(entityId),
      summary: summary.slice(0, 500),
    });
  } catch (e) {
    console.warn('[activity] failed to log', e);
  }
}
