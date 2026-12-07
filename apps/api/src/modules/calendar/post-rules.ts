import {
  ErrorCode,
  POST_LATE_AFTER_MS,
  type AssetKind,
  type PostApproval,
  type PostFormat,
  type PostStatus,
  type TargetStatus,
  type WorkspaceRole,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';

const EDIT_ROLES: ReadonlySet<WorkspaceRole> = new Set(['owner', 'admin', 'manager', 'creator']);
const APPROVE_ROLES: ReadonlySet<WorkspaceRole> = new Set(['owner', 'admin', 'manager', 'approver']);

export const canApprove = (role: WorkspaceRole): boolean => APPROVE_ROLES.has(role);

export function assertCanEdit(role: WorkspaceRole): void {
  if (!EDIT_ROLES.has(role)) throw new DomainError(ErrorCode.Forbidden, 'Your role cannot change posts', 403);
}

export function assertCanApprove(role: WorkspaceRole): void {
  if (!canApprove(role)) throw new DomainError(ErrorCode.Forbidden, 'Your role cannot approve posts', 403);
}

export function formatFor(kinds: AssetKind[]): PostFormat {
  if (kinds.length === 1) return kinds[0] === 'video' ? 'reel' : 'image';
  if (kinds.every((kind) => kind === 'image')) return 'carousel';
  throw new DomainError(ErrorCode.Validation, 'Pick one video, or only pictures', 400, {
    fields: { assetIds: 'Pick one video, or only pictures' },
  });
}

export interface StatusInput {
  scheduledAt: Date | null;
  approval: PostApproval;
  targets: { status: TargetStatus }[];
}

export function postStatus({ scheduledAt, approval, targets }: StatusInput, now: Date): PostStatus {
  const has = (status: TargetStatus) => targets.some((t) => t.status === status);
  if (has('publishing') || has('verifying')) return 'publishing';
  if (targets.length > 0 && targets.every((t) => t.status === 'published')) return 'published';
  if (has('published')) return 'partial';
  if (has('failed')) return 'failed';
  if (has('missed')) return 'missed';
  if (!scheduledAt) return 'ready';
  if (now.getTime() - scheduledAt.getTime() > POST_LATE_AFTER_MS) return 'missed';
  if (approval === 'rejected') return 'rejected';
  return approval === 'approved' ? 'scheduled' : 'needs_approval';
}

// A post that is going out, or has gone out anywhere, is a record and no longer a draft.
export function assertChangeable(targets: { status: TargetStatus }[]): void {
  if (targets.some((t) => t.status === 'publishing' || t.status === 'verifying' || t.status === 'published')) {
    throw new DomainError(ErrorCode.Conflict, 'This post is going out or already posted, so it cannot change', 409);
  }
}

export interface ApprovalState {
  approval: PostApproval;
  approvedByUserId: string | null;
  approvedAt: Date | null;
  approvedVersion: number | null;
  rejectionNote: string | null;
}

export const pendingApproval: ApprovalState = {
  approval: 'pending',
  approvedByUserId: null,
  approvedAt: null,
  approvedVersion: null,
  rejectionNote: null,
};

export function approvedBy(userId: string, version: number, now: Date): ApprovalState {
  return { approval: 'approved', approvedByUserId: userId, approvedAt: now, approvedVersion: version, rejectionNote: null };
}
