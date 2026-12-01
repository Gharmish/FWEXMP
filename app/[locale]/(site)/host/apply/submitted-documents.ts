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

/**
 * The slots that unmount when the identity type changes from `from` to
 * `to`. A file input cannot be restored once unmounted, so the state kept
 * for those slots (bytes, "has a new file", pre-upload error) is stale and
 * must go with them; otherwise a round trip individual -> company ->
 * individual counts a file nothing will post (#465 review, 2026-12-01).
 */
export function unmountedDocumentTypes(
  from: HostIdentityType,
  to: HostIdentityType,
): readonly HostDocumentType[] {
  const kept = new Set(documentTypesFor(to));
  return documentTypesFor(from).filter((type) => !kept.has(type));
}

/** `record` without the keys in `types`; the same object when none is present. */
export function withoutDocumentTypes<T>(
  record: Partial<Record<HostDocumentType, T>>,
  types: readonly HostDocumentType[],
): Partial<Record<HostDocumentType, T>> {
  if (!types.some((type) => type in record)) return record;
  const next = { ...record };
  for (const type of types) delete next[type];
  return next;
}
