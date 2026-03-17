import mongoose, { Schema, model } from "mongoose";
import type { MemoryType, MemorySource } from "@nexus/shared-types";

export interface IAiMemory {
  user_id: string;
  type: MemoryType;
  source: MemorySource;
  key: string | null;
  content: string;
  importance: number;
  expires_at: Date | null;
  metadata: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

const AiMemorySchema = new Schema<IAiMemory>(
  {
    user_id: { type: String, required: true, index: true },
    type: { type: String, required: true, enum: ["fact", "preference", "pattern", "goal_update"] },
    source: { type: String, required: true, enum: ["conversation", "health_data", "finance_data", "system"] },
    key: { type: String, default: null },
    content: { type: String, required: true },
    importance: { type: Number, required: true, default: 0 },
    expires_at: { type: Date, default: null },
    metadata: { type: Schema.Types.Mixed, default: null },
    created_at: { type: Date, required: true, default: () => new Date() },
    updated_at: { type: Date, required: true, default: () => new Date() },
  },
  { collection: "ai_memories" }
);

// Sparse TTL index: only documents with expires_at get removed after that time
AiMemorySchema.index({ expires_at: 1 }, { expireAfterSeconds: 0, sparse: true });

// Compound index for querying by user, then by importance desc, created_at desc
AiMemorySchema.index({ user_id: 1, importance: -1, created_at: -1 });

export const AiMemory = model<IAiMemory>("AiMemory", AiMemorySchema);
