import { SITE_URL } from '@/lib/site';

/**
 * What a newly approved host still has to do before a guest can book
 * them (2026-12 host recruiter). Pure: the tool reads the rows, this
 * decides. Approval is the start of onboarding, not the end — with no
 * live listing that has bookable days, an approved host earns nothing.
 */

export interface HostOnboardingInput {
  verified: boolean;
  hasPhoto: boolean;
  listings: ReadonlyArray<{ status: string; availabilityWeekdays: readonly number[] }>;
}

export type OnboardingStep =
  | 'profile_photo'
  | 'create_listing'
  | 'finish_draft'
  | 'apply_requested_changes'
  | 'wait_for_review'
  | 'add_available_days'
  | 'ready';

export interface HostOnboardingStatus {
  account_verified: boolean;
  profile_photo: boolean;
  listings: {
    draft: number;
    changes_requested: number;
    in_review: number;
    live: number;
    live_with_bookable_days: number;
  };
  /** Everything still open, most useful first. `ready` alone means a guest can book. */
  next_steps: OnboardingStep[];
  links: Record<'dashboard' | 'profile' | 'listings' | 'new_listing', string>;
}

export function hostOnboardingStatus(
  input: HostOnboardingInput,
  locale: 'en' | 'ar',
): HostOnboardingStatus {
  const count = (status: string) => input.listings.filter((l) => l.status === status).length;
  const live = input.listings.filter((l) => l.status === 'live');
  const bookable = live.filter((l) => l.availabilityWeekdays.length > 0).length;
  const listings = {
    draft: count('draft'),
    changes_requested: count('changes_requested'),
    in_review: count('pending_review'),
    live: live.length,
    live_with_bookable_days: bookable,
  };

  const next: OnboardingStep[] = [];
  if (listings.changes_requested > 0) next.push('apply_requested_changes');
  if (live.length > 0 && bookable === 0) next.push('add_available_days');
  if (listings.draft > 0) next.push('finish_draft');
  if (live.length + listings.draft + listings.changes_requested + listings.in_review === 0) {
    next.push('create_listing');
  }
  if (!input.hasPhoto) next.push('profile_photo');
  if (next.length === 0) next.push(bookable > 0 ? 'ready' : 'wait_for_review');

  const base = `${SITE_URL}/${locale}/host`;
  return {
    account_verified: input.verified,
    profile_photo: input.hasPhoto,
    listings,
    next_steps: next,
    links: {
      dashboard: base,
      profile: `${base}/profile`,
      listings: `${base}/experiences`,
      new_listing: `${base}/experiences/new`,
    },
  };
}
