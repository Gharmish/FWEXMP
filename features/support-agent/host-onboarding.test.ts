import { describe, expect, it } from 'vitest';
import { hostOnboardingStatus } from './host-onboarding';

const live = (weekdays: number[]) => ({ status: 'live', availabilityWeekdays: weekdays });

describe('hostOnboardingStatus', () => {
  it('sends a newly approved host to create a listing and add a photo', () => {
    const status = hostOnboardingStatus({ verified: true, hasPhoto: false, listings: [] }, 'ar');
    expect(status.next_steps).toEqual(['create_listing', 'profile_photo']);
    expect(status.links.new_listing).toBe('https://gharmish.com/ar/host/experiences/new');
  });

  it('puts requested changes first, then unbookable live listings, then drafts', () => {
    const status = hostOnboardingStatus(
      {
        verified: true,
        hasPhoto: true,
        listings: [
          { status: 'draft', availabilityWeekdays: [] },
          { status: 'changes_requested', availabilityWeekdays: [] },
          live([]),
        ],
      },
      'en',
    );
    expect(status.next_steps).toEqual([
      'apply_requested_changes',
      'add_available_days',
      'finish_draft',
    ]);
    expect(status.listings).toEqual({
      draft: 1,
      changes_requested: 1,
      in_review: 0,
      live: 1,
      live_with_bookable_days: 0,
    });
  });

  it('says a live listing with no days cannot be booked', () => {
    const status = hostOnboardingStatus(
      { verified: true, hasPhoto: true, listings: [live([])] },
      'en',
    );
    expect(status.next_steps).toEqual(['add_available_days']);
  });

  it('is ready only with a live listing that has bookable days', () => {
    expect(
      hostOnboardingStatus({ verified: true, hasPhoto: true, listings: [live([4, 5])] }, 'en')
        .next_steps,
    ).toEqual(['ready']);
  });

  it('tells a host whose only listing is in review to wait', () => {
    expect(
      hostOnboardingStatus(
        {
          verified: true,
          hasPhoto: true,
          listings: [{ status: 'pending_review', availabilityWeekdays: [1] }],
        },
        'en',
      ).next_steps,
    ).toEqual(['wait_for_review']);
  });
});
