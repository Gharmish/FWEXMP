'use client';

import { useActionState, useId } from 'react';
import { useFormStatus } from 'react-dom';
import { Button } from '@/components/ui/button';
import { ConfirmSubmit } from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/i18n';
import { suspendHost, unsuspendHost, type AdminHostResult } from '@/features/admin/hosts/actions';
import type { HostVerificationStatus } from '@/features/admin/hosts/types';

type ErrorKey = 'forbidden' | 'no_db' | 'not_found' | 'validation' | 'server' | 'wrong_state';

interface Copy {
  suspendLabel: string;
  suspendPending: string;
  suspendConfirm: string;
  unsuspendLabel: string;
  unsuspendPending: string;
  /** The suspend note is emailed to the host as the reason — say so. */
  suspendNotesLabel: string;
  suspendNotesHint: string;
  /** The restore note is internal: status history only. */
  notesLabel: string;
  notesHint: string;
  /** Already-translated, ICU-pluralised. Empty string = hide the notice. */
  livePauseNotice: string;
  errors: Record<ErrorKey, string>;
}

const TEXTAREA_CLASS = cn(
  'rounded-input border-sarat-black/20 bg-white text-sarat-black w-full resize-y border px-4 py-3 text-base',
  'placeholder:text-sarat-black-600 disabled:pointer-events-none disabled:opacity-50',
);

export interface HostActionsProps {
  hostId: string;
  status: HostVerificationStatus;
  locale: Locale;
  copy: Copy;
}

const initialState: AdminHostResult = { success: false };

function UnsuspendSubmit({ copy }: { copy: Copy }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="primary" size="md" pending={pending}>
      {pending ? copy.unsuspendPending : copy.unsuspendLabel}
    </Button>
  );
}

function errorMessage(result: AdminHostResult, copy: Copy): string | undefined {
  if (!result.message) return undefined;
  const key = result.message as ErrorKey;
  return key in copy.errors ? copy.errors[key] : copy.errors.server;
}

export function HostActions({ hostId, status, locale, copy }: HostActionsProps) {
  const [suspendState, suspendAction] = useActionState(suspendHost, initialState);
  const [unsuspendState, unsuspendAction] = useActionState(unsuspendHost, initialState);
  const suspendError = errorMessage(suspendState, copy);
  const unsuspendError = errorMessage(unsuspendState, copy);
  const suspendNotesId = useId();
  const unsuspendNotesId = useId();

  // We don't surface lifecycle actions for `pending` hosts here — that
  // flow lives at /admin/host-applications. The detail page links over.
  if (status === 'pending') return null;

  if (status === 'verified') {
    return (
      <div className="border-sarat-black/12 rounded-card flex flex-col gap-3 border p-6">
        <p className="text-sarat-black-600 text-sm leading-relaxed">{copy.suspendConfirm}</p>
        {copy.livePauseNotice && (
          <p className="text-sarat-black-600 text-xs">{copy.livePauseNotice}</p>
        )}
        <form action={suspendAction} className="flex flex-col gap-3">
          <input type="hidden" name="hostId" value={hostId} />
          <input type="hidden" name="locale" value={locale} />
          <label htmlFor={suspendNotesId} className="text-sm font-medium">
            {copy.suspendNotesLabel}
          </label>
          <textarea
            id={suspendNotesId}
            name="reviewerNotes"
            rows={3}
            maxLength={2000}
            className={TEXTAREA_CLASS}
          />
          <p className="text-sarat-black-600 text-xs">{copy.suspendNotesHint}</p>
          {suspendError && (
            <p role="alert" className="text-al-qatt-red-800 text-sm">
              {suspendError}
            </p>
          )}
          <div className="flex justify-start">
            {/* Suspending pauses every live listing — confirm like the
                guest-suspend flow does, instead of a one-click drop. */}
            <ConfirmSubmit
              title={copy.suspendLabel}
              description={copy.suspendConfirm}
              confirmLabel={copy.suspendLabel}
              pendingLabel={copy.suspendPending}
              destructive
              variant="secondary"
              size="md"
              className="border-al-qatt-red/40 text-al-qatt-red-800"
            >
              {copy.suspendLabel}
            </ConfirmSubmit>
          </div>
        </form>
      </div>
    );
  }

  // status === 'suspended'
  return (
    <div className="border-sarat-black/12 rounded-card flex flex-col gap-3 border p-6">
      <form action={unsuspendAction} className="flex flex-col gap-3">
        <input type="hidden" name="hostId" value={hostId} />
        <input type="hidden" name="locale" value={locale} />
        <label htmlFor={unsuspendNotesId} className="text-sm font-medium">
          {copy.notesLabel}
        </label>
        <textarea
          id={unsuspendNotesId}
          name="reviewerNotes"
          rows={3}
          maxLength={2000}
          className={TEXTAREA_CLASS}
        />
        <p className="text-sarat-black-600 text-xs">{copy.notesHint}</p>
        {unsuspendError && (
          <p role="alert" className="text-al-qatt-red-800 text-sm">
            {unsuspendError}
          </p>
        )}
        <div className="flex justify-start">
          <UnsuspendSubmit copy={copy} />
        </div>
      </form>
    </div>
  );
}
