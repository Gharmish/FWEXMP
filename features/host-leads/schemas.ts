import { z } from 'zod';

/** A blank string from the model means "not said yet", not an empty value. */
const optionalText = (max: number) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().max(max).optional(),
  );

/**
 * Input of the agent's `save_host_lead` tool. Every field is optional:
 * the tool is called as soon as anything is known and again as more is
 * learned, and a field that is absent leaves the stored value alone.
 */
export const saveHostLeadSchema = z.object({
  name: optionalText(80),
  city: optionalText(80),
  activity: optionalText(300),
  applicant_type: z.enum(['individual', 'company']).optional(),
  notes: optionalText(500),
  /** The person said, in so many words, that they do not want to host. */
  not_interested: z.boolean().optional(),
});

export type SaveHostLeadInput = z.infer<typeof saveHostLeadSchema>;
