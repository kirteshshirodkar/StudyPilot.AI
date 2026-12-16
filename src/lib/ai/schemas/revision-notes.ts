
import { z } from "zod";

export const RevisionNotesSchema = z.object({
  title: z.string().min(1),

  overview: z.string().min(1),

  keyConcepts: z.array(
    z.object({
      heading: z.string().min(1),
      explanation: z.string().min(1),
    })
  ),

  definitions: z.array(
    z.object({
      term: z.string().min(1),
      definition: z.string().min(1),
    })
  ),

  examples: z.array(
    z.object({
      title: z.string().min(1),
      explanation: z.string().min(1),
    })
  ),

  importantPoints: z.array(z.string()),

  quickSummary: z.string().min(1),
});

export type RevisionNotes = z.infer<typeof RevisionNotesSchema>;
