import { getClient } from "../client.js";
import type {
  ChoresResponse,
  ChoreResponse,
  ChoreResource,
  CategoryResource,
} from "../types.js";

export interface GetChoresOptions {
  after?: string;
  before?: string;
  includeLate?: boolean;
  filterLinkedToProfile?: boolean;
}

export interface GetChoresResult {
  chores: ChoreResource[];
  categories: CategoryResource[];
}

/**
 * Get chores for a date range
 */
export async function getChores(options: GetChoresOptions = {}): Promise<GetChoresResult> {
  const client = getClient();
  const params: Record<string, string | boolean | undefined> = {
    after: options.after,
    before: options.before,
    include_late: options.includeLate,
  };

  if (options.filterLinkedToProfile) {
    params.filter = "linked_to_profile";
  }

  const response = await client.get<ChoresResponse>(
    "/api/frames/{frameId}/chores",
    params
  );

  return {
    chores: response.data,
    categories: response.included ?? [],
  };
}

export interface CreateChoreOptions {
  summary: string;
  start: string;
  startTime?: string;
  status?: string;
  recurring?: boolean;
  recurrenceSet?: string;
  categoryId?: string;
  rewardPoints?: number;
  emojiIcon?: string;
}

/**
 * Create a new chore
 */
export async function createChore(options: CreateChoreOptions): Promise<ChoreResource> {
  const client = getClient();

  // The Skylight API uses a flat request body (not JSON:API format)
  const body: Record<string, unknown> = {
    summary: options.summary,
    start: options.start,
    start_time: options.startTime ?? null,
    recurring: options.recurring ?? false,
    reward_points: options.rewardPoints ?? null,
    emoji_icon: options.emojiIcon ?? null,
  };

  if (options.categoryId) {
    body.category_id = options.categoryId;
    body.category_ids = [options.categoryId];
  }

  if (options.recurrenceSet) {
    body.recurrence_set = [options.recurrenceSet];
  }

  // create_multiple returns { data: ChoreResource[] }
  const response = await client.post<{ data: ChoreResource[] }>(
    "/api/frames/{frameId}/chores/create_multiple",
    body
  );

  return response.data[0];
}

export interface UpdateChoreOptions {
  summary?: string;
  start?: string;
  startTime?: string | null;
  status?: string;
  recurring?: boolean;
  recurrenceSet?: string | null;
  categoryId?: string | null;
  rewardPoints?: number | null;
  emojiIcon?: string | null;
}

/**
 * Update a single chore occurrence.
 *
 * Uses a flat body, NOT the JSON:API-wrapped shape this previously sent (and
 * every other update endpoint in this project still uses). Confirmed by
 * direct testing against a live account: a JSON:API-wrapped PUT
 * ({ data: { attributes: {...} } }) against a recurring chore returns 200
 * and echoes the chore back completely unchanged, with no error at all —
 * every update to a recurring chore through this function was silently
 * failing.
 *
 * The flat body does take effect, but note it will split a recurring
 * series if choreId is a future-dated occurrence: Skylight creates a new
 * chore (new id) covering that date onward with the new values, leaving
 * earlier occurrences on the original series. This is confirmed,
 * reproducible behavior of the endpoint itself — check the returned
 * chore's `id` against the one passed in if that matters to your caller.
 * updateChoreTemplate (used by applyToSeries) is unaffected by this change
 * and continues to update the whole series without splitting it.
 */
export async function updateChore(
  choreId: string,
  options: UpdateChoreOptions
): Promise<ChoreResource> {
  const client = getClient();

  const request: Record<string, unknown> = {};

  if (options.summary !== undefined) request.summary = options.summary;
  if (options.start !== undefined) request.start = options.start;
  if (options.startTime !== undefined) request.start_time = options.startTime;
  if (options.status !== undefined) request.status = options.status;
  if (options.recurring !== undefined) request.recurring = options.recurring;
  if (options.recurrenceSet !== undefined) request.recurrence_set = options.recurrenceSet;
  if (options.rewardPoints !== undefined) request.reward_points = options.rewardPoints;
  if (options.emojiIcon !== undefined) request.emoji_icon = options.emojiIcon;
  if (options.categoryId !== undefined) request.category_id = options.categoryId;

  const response = await client.request<ChoreResponse>(
    `/api/frames/{frameId}/chores/${choreId}`,
    { method: "PUT", body: request }
  );

  return response.data;
}

export interface UpdateChoreTemplateOptions {
  summary?: string;
  reward_points?: number | null;
  emoji_icon?: string | null;
  recurrence_set?: string | null;
  category_id?: string | null;
}

/**
 * Update a recurring chore template without splitting the series.
 *
 * Uses PATCH with a flat body on the base template ID (no date suffix).
 * This updates all future instances of the recurring series, unlike PUT
 * on an instance ID which splits the series.
 */
export async function updateChoreTemplate(
  templateId: string,
  attrs: UpdateChoreTemplateOptions
): Promise<ChoreResource> {
  const client = getClient();
  const body: Record<string, unknown> = {};

  if (attrs.summary !== undefined) body.summary = attrs.summary;
  if (attrs.reward_points !== undefined) body.reward_points = attrs.reward_points;
  if (attrs.emoji_icon !== undefined) body.emoji_icon = attrs.emoji_icon;
  if (attrs.recurrence_set !== undefined) body.recurrence_set = attrs.recurrence_set;
  if (attrs.category_id !== undefined) body.category_id = attrs.category_id;

  const response = await client.request<ChoreResponse>(
    `/api/frames/{frameId}/chores/${templateId}`,
    { method: "PATCH", body }
  );

  return response.data;
}

/**
 * Delete a chore
 */
export async function deleteChore(choreId: string, applyTo?: string): Promise<void> {
  const client = getClient();
  const url = applyTo
    ? `/api/frames/{frameId}/chores/${choreId}?apply_to=${encodeURIComponent(applyTo)}`
    : `/api/frames/{frameId}/chores/${choreId}`;
  await client.request(url, { method: "DELETE" });
}
