import { z } from 'zod';

// Accepts regular URLs or base64 data URLs, or empty string/undefined
const pictureUrlSchema = z
  .string()
  .refine(
    (val) => {
      if (!val || val === '') return true;
      // Check if it's a valid URL or base64 data URL
      try {
        if (val.startsWith('data:image/')) return true;
        new URL(val);
        return true;
      } catch {
        return false;
      }
    },
    { message: 'Picture URL must be a valid URL or base64 data URL' }
  )
  .optional()
  .nullable();

// WhatsApp phone number for RSVP poll attribution. Free-form input (may include
// +, spaces, dashes); normalized to digits in the route. Empty string clears it.
const phoneSchema = z.string().max(32, 'Phone number is too long').optional().nullable();

// 1950 to a decade out: the upper bound allows someone marked alumni before
// they have actually graduated; the lower is a sanity floor.
const graduationYearSchema = z
  .number()
  .int()
  .min(1950, 'Class year looks too early')
  .max(new Date().getFullYear() + 10, 'Class year looks too far ahead')
  .nullable()
  .optional();

// Only "dad" so far; null = a graduate. Meaningless without isAlumni.
const alumniKindSchema = z.enum(['dad']).nullable().optional();

export const createPlayerSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200, 'Name must be less than 200 characters'),
  pictureUrl: pictureUrlSchema,
  team: z.enum(['dark', 'white']).optional(),
  phone: phoneSchema,
  onRoster: z.boolean().optional(),
  isAlumni: z.boolean().optional(),
  staminaExempt: z.boolean().optional(),
  memberSince: z.number().int().min(1900).max(2100).nullable().optional(),
  // Class year for alumni who graduated. Null is normal and often permanent —
  // some alumni are school dads whose children are the alumni.
  graduationYear: graduationYearSchema,
  alumniKind: alumniKindSchema,
});

export const updatePlayerSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200, 'Name must be less than 200 characters').optional(),
  pictureUrl: pictureUrlSchema,
  team: z.enum(['dark', 'white']).optional(),
  phone: phoneSchema,
  onRoster: z.boolean().optional(),
  isAlumni: z.boolean().optional(),
  staminaExempt: z.boolean().optional(),
  memberSince: z.number().int().min(1900).max(2100).nullable().optional(),
  // Class year for alumni who graduated. Null is normal and often permanent —
  // some alumni are school dads whose children are the alumni.
  graduationYear: graduationYearSchema,
  alumniKind: alumniKindSchema,
});

export type CreatePlayerInput = z.infer<typeof createPlayerSchema>;
export type UpdatePlayerInput = z.infer<typeof updatePlayerSchema>;

