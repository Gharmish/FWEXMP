import { documentTypesFor } from '@/features/host-applications/lib/documents';
import type { HostDocumentType, HostIdentityType } from '@/features/host-applications/types';

/**
 * Bytes the apply form will actually post: only the document slots the
 * current identity type renders. Switching individual ↔ company unmounts
 * the other type's file inputs, so their files are never sent and must
 * not count toward the submission cap.
 */
export function submittedDocumentBytes(
  docBytes: Partial<Record<HostDocumentType, number>>,
  identity: HostIdentityType,
): number {
  return documentTypesFor(identity).reduce((sum, type) => sum + (docBytes[type] ?? 0), 0);
}

/** Whether any rendered slot for `identity` holds a freshly picked file. */
export function hasSubmittedNewFile(
  filled: ReadonlySet<HostDocumentType>,
  identity: HostIdentityType,
): boolean {
  return documentTypesFor(identity).some((type) => filled.has(type));
}
