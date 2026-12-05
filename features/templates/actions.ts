"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { callOpenRouterFree, hasOpenRouterKey } from "@/lib/ai";
import { syncUserProfile } from "@/lib/auth";
import { db } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import {
  refundStandaloneAiCredits,
  reserveStandaloneAiCredits,
} from "@/services/ai/credit-reservation";
import { hasActiveProSubscription } from "@/services/subscription/subscription-service";
import { assertTripCapacity } from "@/services/trips/trip-capacity";

import type {
  DurationFilter,
  InclusionFilter,
  SortOption,
  TemplatePageResult,
  TemplateTripItem,
} from "./types";

export interface TemplateDiscoveryFilters {
  searchQuery?: string;
  durationFilter?: DurationFilter;
  inclusionFilter?: InclusionFilter;
  sortBy?: SortOption;
  cursor?: string;
}

const durationFilters = ["ALL", "WEEKEND", "SHORT", "EXTENDED", "LONG"] as const;
const inclusionFilters = ["ALL", "HAS_STAYS", "HAS_STORY"] as const;
const sortOptions = ["NEWEST", "MOST_ACTIONABLE", "DURATION"] as const;
const TEMPLATE_PAGE_SIZE = 12;
const MAX_ITINERARY_PREVIEW_ITEMS = 30;
const MAX_ACCOMMODATION_PREVIEW_ITEMS = 12;
const MAX_SEARCH_QUERY_LENGTH = 120;
const MAX_CURSOR_LENGTH = 512;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const templateDiscoveryInputSchema = z.object({
  searchQuery: z.string().max(MAX_SEARCH_QUERY_LENGTH).optional(),
  durationFilter: z.enum(durationFilters).optional(),
  inclusionFilter: z.enum(inclusionFilters).optional(),
  sortBy: z.enum(sortOptions).optional(),
  cursor: z.string().max(MAX_CURSOR_LENGTH).optional(),
});

const templateCursorPayloadSchema = z.object({
  version: z.literal(1),
  sortBy: z.enum(sortOptions),
  scope: z.string().max(256),
  id: z.string().regex(UUID_PATTERN),
  createdAt: z.string().datetime(),
  sortValue: z.number().int().nonnegative().optional(),
});

type TemplateCursorPayload = z.infer<typeof templateCursorPayloadSchema>;

interface TemplateCursorRow {
  id: string;
  createdAt: Date;
  durationDays: number;
  activityCount: number;
}

function decodeTemplateCursor(
  cursor: string,
  sortBy: SortOption,
  scope: string
): TemplateCursorPayload | null {
  try {
    const parsed = templateCursorPayloadSchema.safeParse(
      JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"))
    );
    if (!parsed.success) return null;

    const payload = parsed.data;
    if (
      payload.sortBy !== sortBy ||
      payload.scope !== scope ||
      (sortBy !== "NEWEST" && payload.sortValue === undefined)
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

function encodeTemplateCursor(
  row: TemplateCursorRow,
  sortBy: SortOption,
  scope: string
): string {
  const payload: TemplateCursorPayload = {
    version: 1,
    sortBy,
    scope,
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    ...(sortBy === "MOST_ACTIONABLE" ? { sortValue: row.activityCount } : {}),
    ...(sortBy === "DURATION" ? { sortValue: row.durationDays } : {}),
  };
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

function limitPublicText(value: string | null, maxLength: number): string | null {
  if (!value || value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1)}…`;
}

function getPublicDurationExpression(): Prisma.Sql {
  return Prisma.sql`CASE
    WHEN t."start_date" IS NOT NULL AND t."end_date" IS NOT NULL THEN
      GREATEST(1, CEIL(EXTRACT(EPOCH FROM (t."end_date" - t."start_date")) / 86400.0)::int + 1)
    ELSE GREATEST(
      1,
      COALESCE(
        (SELECT MAX(COALESCE(i."day_number", 1))
         FROM "itinerary_items" AS i
         WHERE i."trip_id" = t."id"),
        3
      )
    )
  END`;
}

function getPublicActivityCountExpression(): Prisma.Sql {
  return Prisma.sql`(SELECT COUNT(*)::int
    FROM "itinerary_items" AS i
    WHERE i."trip_id" = t."id")`;
}

async function getPublicTemplateCursorRows({
  searchQuery,
  durationFilter,
  inclusionFilter,
  sortBy,
  cursor,
}: {
  searchQuery?: string;
  durationFilter: DurationFilter;
  inclusionFilter: InclusionFilter;
  sortBy: SortOption;
  cursor?: TemplateCursorPayload;
}): Promise<TemplateCursorRow[]> {
  const conditions: Prisma.Sql[] = [Prisma.sql`t."is_public" = true`];
  const durationExpression = getPublicDurationExpression();
  const activityCountExpression = getPublicActivityCountExpression();

  if (searchQuery) {
    const escapedSearchQuery = searchQuery.replace(/[\\%_]/g, "\\$&");
    const searchPattern = `%${escapedSearchQuery}%`;
    conditions.push(Prisma.sql`(
      t."title" ILIKE ${searchPattern} ESCAPE chr(92)
      OR t."destination" ILIKE ${searchPattern} ESCAPE chr(92)
      OR t."description" ILIKE ${searchPattern} ESCAPE chr(92)
      OR EXISTS (
        SELECT 1
        FROM "profiles" AS p
        WHERE p."id" = t."profile_id"
          AND p."is_public" = true
          AND (
            p."full_name" ILIKE ${searchPattern} ESCAPE chr(92)
            OR p."username" ILIKE ${searchPattern} ESCAPE chr(92)
          )
      )
      OR EXISTS (
        SELECT 1
        FROM "itinerary_items" AS i
        WHERE i."trip_id" = t."id"
          AND i."title" ILIKE ${searchPattern} ESCAPE chr(92)
      )
    )`);
  }

  if (inclusionFilter === "HAS_STAYS") {
    conditions.push(Prisma.sql`EXISTS (
      SELECT 1 FROM "accommodations" AS a WHERE a."trip_id" = t."id"
    )`);
  } else if (inclusionFilter === "HAS_STORY") {
    conditions.push(Prisma.sql`EXISTS (
      SELECT 1
      FROM "blog_posts" AS bp
      WHERE bp."linked_trip_id" = t."id" AND bp."status" = 'PUBLISHED'
    )`);
  }

  if (durationFilter === "WEEKEND") {
    conditions.push(Prisma.sql`${durationExpression} <= 3`);
  } else if (durationFilter === "SHORT") {
    conditions.push(Prisma.sql`${durationExpression} BETWEEN 4 AND 7`);
  } else if (durationFilter === "EXTENDED") {
    conditions.push(Prisma.sql`${durationExpression} BETWEEN 8 AND 14`);
  } else if (durationFilter === "LONG") {
    conditions.push(Prisma.sql`${durationExpression} >= 15`);
  }

  if (cursor) {
    const dateAndIdTieBreak = Prisma.sql`(
      t."created_at" < ${new Date(cursor.createdAt)}
      OR (
        t."created_at" = ${new Date(cursor.createdAt)}
        AND t."id" < ${cursor.id}::uuid
      )
    )`;

    if (sortBy === "MOST_ACTIONABLE") {
      conditions.push(Prisma.sql`(
        ${activityCountExpression} < ${cursor.sortValue}
        OR (
          ${activityCountExpression} = ${cursor.sortValue}
          AND ${dateAndIdTieBreak}
        )
      )`);
    } else if (sortBy === "DURATION") {
      conditions.push(Prisma.sql`(
        ${durationExpression} > ${cursor.sortValue}
        OR (
          ${durationExpression} = ${cursor.sortValue}
          AND ${dateAndIdTieBreak}
        )
      )`);
    } else {
      conditions.push(dateAndIdTieBreak);
    }
  }

  const orderBy =
    sortBy === "MOST_ACTIONABLE"
      ? Prisma.sql`ORDER BY "activityCount" DESC, t."created_at" DESC, t."id" DESC`
      : sortBy === "DURATION"
        ? Prisma.sql`ORDER BY "durationDays" ASC, t."created_at" DESC, t."id" DESC`
        : Prisma.sql`ORDER BY t."created_at" DESC, t."id" DESC`;

  return db.$queryRaw<TemplateCursorRow[]>(Prisma.sql`
    SELECT
      t."id"::text AS "id",
      t."created_at" AS "createdAt",
      ${durationExpression} AS "durationDays",
      ${activityCountExpression} AS "activityCount"
    FROM "trips" AS t
    WHERE ${Prisma.join(conditions, " AND ")}
    ${orderBy}
    LIMIT ${TEMPLATE_PAGE_SIZE + 1}
  `);
}

const TEMPLATE_CUSTOMIZATION_CREDIT_COST = 1;
const MAX_TEMPLATE_CUSTOMIZATION_PROMPT_LENGTH = 1000;

interface TemplateCloneQuota {
  used: number;
  quota: number;
  remaining: number;
  isPro: boolean;
}

type TemplateCloneResult =
  | {
      success: false;
      error: string;
      creditDepleted?: boolean;
      userQuota?: TemplateCloneQuota;
    }
  | {
      success: true;
      newTripId: string;
      tripId: string;
      aiCustomized: boolean;
      error?: string;
      creditsDeducted?: number;
      creditsRemaining?: number;
    };

/**
 * Fetches one bounded page of public trip templates and preview data.
 */
export async function getPublicTripTemplates(
  filters: TemplateDiscoveryFilters = {}
): Promise<TemplatePageResult> {
  const parsedFilters = templateDiscoveryInputSchema.safeParse(filters);
  if (!parsedFilters.success) {
    return {
      success: false,
      items: [],
      nextCursor: null,
      error: "Invalid template filters.",
    };
  }

  try {
    const searchQuery = parsedFilters.data.searchQuery?.trim() || undefined;
    const durationFilter = parsedFilters.data.durationFilter || "ALL";
    const inclusionFilter = parsedFilters.data.inclusionFilter || "ALL";
    const sortBy = parsedFilters.data.sortBy || "NEWEST";
    const cursorScope = JSON.stringify([
      searchQuery || "",
      durationFilter,
      inclusionFilter,
      sortBy,
    ]);
    const cursor =
      parsedFilters.data.cursor === undefined
        ? undefined
        : decodeTemplateCursor(parsedFilters.data.cursor, sortBy, cursorScope);

    if (parsedFilters.data.cursor !== undefined && !cursor) {
      return {
        success: false,
        items: [],
        nextCursor: null,
        error: "Invalid or expired template page cursor.",
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const [cursorRows, userTrips] = await Promise.all([
      getPublicTemplateCursorRows({
        searchQuery,
        durationFilter,
        inclusionFilter,
        sortBy,
        cursor: cursor ?? undefined,
      }),
      user
        ? db.trip.findMany({
            where: { profileId: user.id },
            select: {
              title: true,
              destination: true,
              notes: {
                where: { category: "ClonedTemplate" },
                select: { content: true },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const pageRows = cursorRows.slice(0, TEMPLATE_PAGE_SIZE);
    if (pageRows.length === 0) {
      return { success: true, items: [], nextCursor: null };
    }

    const projectedTrips = await db.trip.findMany({
      where: {
        id: { in: pageRows.map((row) => row.id) },
        isPublic: true,
      },
      select: {
        id: true,
        profileId: true,
        title: true,
        description: true,
        destination: true,
        coverImageUrl: true,
        isTemplate: true,
        isPublic: true,
        createdAt: true,
        updatedAt: true,
        profile: {
          select: {
            fullName: true,
            username: true,
            avatarUrl: true,
            isPublic: true,
            defaultCurrency: true,
          },
        },
        itinerary: {
          select: {
            dayNumber: true,
            title: true,
            category: true,
            description: true,
            location: true,
          },
          orderBy: [{ dayNumber: "asc" }, { order: "asc" }, { id: "asc" }],
          take: MAX_ITINERARY_PREVIEW_ITEMS,
        },
        accommodations: {
          select: { name: true, type: true, address: true },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          take: MAX_ACCOMMODATION_PREVIEW_ITEMS,
        },
        linkedBlogPosts: {
          where: { status: "PUBLISHED" },
          select: { slug: true, title: true },
          orderBy: { publishedAt: "desc" },
          take: 1,
        },
        _count: {
          select: {
            itinerary: true,
            accommodations: true,
          },
        },
      },
    });

    const tripsById = new Map(projectedTrips.map((trip) => [trip.id, trip]));
    const orderedTrips = pageRows.flatMap((row) => {
      const trip = tripsById.get(row.id);
      return trip ? [{ trip, cursorRow: row }] : [];
    });

    const mappedTemplates: TemplateTripItem[] = orderedTrips.map(({ trip: t, cursorRow }) => {
      const isOwn = Boolean(user && t.profileId === user.id);
      const isCloned = user
        ? isOwn ||
          userTrips.some(
            (ut) =>
              ut.notes.some((n) => n.content === t.id) ||
              ut.title.toLowerCase() === `${t.title} (plan)`.toLowerCase() ||
              (ut.title.toLowerCase() === t.title.toLowerCase() &&
                (ut.destination || "").toLowerCase() === (t.destination || "").toLowerCase())
          )
        : false;
      const currency = t.profile?.isPublic ? t.profile.defaultCurrency || "INR" : "INR";
      const linkedStory = t.linkedBlogPosts[0];

      return {
        id: t.id,
        title: limitPublicText(t.title, 160) || "",
        destination: limitPublicText(t.destination, 160),
        description: limitPublicText(t.description, 1200),
        coverImageUrl:
          t.coverImageUrl && t.coverImageUrl.length <= 2048 ? t.coverImageUrl : null,
        durationDays: cursorRow.durationDays,
        isTemplate: t.isTemplate,
        isPublic: t.isPublic,
        isCloned,
        isOwn,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        author: {
          fullName: t.profile.isPublic ? limitPublicText(t.profile.fullName, 120) : null,
          username: t.profile.isPublic ? limitPublicText(t.profile.username, 40) : null,
          avatarUrl:
            t.profile.isPublic &&
            t.profile.avatarUrl &&
            t.profile.avatarUrl.length <= 2048
              ? t.profile.avatarUrl
              : null,
          isPublic: t.profile.isPublic,
        },
        metrics: {
          activityCount: t._count.itinerary,
          accommodationCount: t._count.accommodations,
          checklistCount: 0,
          notesCount: 0,
          expenseTotal: 0,
          currency,
        },
        inclusions: {
          hasStays: t._count.accommodations > 0,
          hasExpenses: false,
          hasChecklist: false,
          hasNotes: false,
          hasStory: Boolean(linkedStory),
        },
        itinerary: t.itinerary.map((i) => ({
          day: i.dayNumber || 1,
          title: limitPublicText(i.title, 160) || "",
          category: limitPublicText(i.category, 60) || "Activity",
          description: limitPublicText(i.description, 400) || undefined,
          location: limitPublicText(i.location, 160) || undefined,
        })),
        accommodations: t.accommodations.map((a) => ({
          name: limitPublicText(a.name, 160) || "",
          type: limitPublicText(a.type, 60) || "Hotel",
          address: limitPublicText(a.address, 240) || undefined,
          currency: "USD",
        })),
        checklistHighlights: [],
        tips: [],
        linkedStory: linkedStory && linkedStory.slug.length <= 240
          ? {
              slug: linkedStory.slug,
              title: limitPublicText(linkedStory.title, 160) || "",
            }
          : null,
      };
    });

    const lastRow = pageRows[pageRows.length - 1];
    return {
      success: true,
      items: mappedTemplates,
      nextCursor:
        cursorRows.length > TEMPLATE_PAGE_SIZE
          ? encodeTemplateCursor(lastRow, sortBy, cursorScope)
          : null,
    };
  } catch (error) {
    console.error("Error fetching public trip templates:", error);
    return {
      success: false,
      items: [],
      nextCursor: null,
      error: "Failed to load public templates.",
    };
  }
}

/**
 * Optional OpenRouter Free Tier AI customizer to adapt itinerary items during cloning.
 */
async function customizeItineraryWithAi(
  sourceTitle: string,
  destination: string | null,
  rawItinerary: Array<{ dayNumber: number | null; title: string; description: string | null; category: string | null }>,
  prompt: string
) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey || !prompt.trim()) {
    return null;
  }

  const systemMessage = `You are a professional travel planner assistant for Prava.
The user wants to customize an existing travel blueprint for "${sourceTitle}" (${destination || "Destination"}).
User customization request: "${prompt}".

CRITICAL INSTRUCTIONS:
1. Retain the complete day-by-day scope and sequence of the original itinerary. Do NOT truncate or drop days unless the user explicitly requested shortening the trip.
2. Adapt the activities, dining, or attractions in direct alignment with the user's customization request while keeping logistical feasibility intact.
3. Every single output activity MUST strictly follow this exact JSON schema:
[
  { "dayNumber": 1, "title": "Concise Activity Name", "category": "Food" | "Sightseeing" | "Transit" | "Activity", "description": "Crisp, practical details and tips" }
]
4. Return ONLY the raw JSON array. Never include markdown codeblocks, conversational commentary, or explanations.`;

  const res = await callOpenRouterFree({
    systemInstruction: systemMessage,
    messages: [
      {
        role: "user",
        content: JSON.stringify(
          rawItinerary.map((i) => ({
            dayNumber: i.dayNumber || 1,
            title: i.title,
            category: i.category,
            description: i.description,
          }))
        ),
      },
    ],
    temperature: 0.3,
    maxTokens: 1500,
  });

  if (res?.success && res.text) {
    try {
      const cleanJson = res.text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      const parsed = JSON.parse(cleanJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      // Treat malformed provider output as an unsuccessful customization.
    }
  }

  return null;
}

/**
 * Clone a public trip template directly into the authenticated user's workspace.
 * Optionally tailors the itinerary with OpenRouter free AI if a prompt is provided.
 */
export async function cloneTripTemplate(
  templateId: string,
  aiCustomizationPrompt?: string
): Promise<TemplateCloneResult> {
  let reservationToRefund: { userId: string; usageId: string } | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Please sign in to clone this itinerary." };
    }

    // Ensure user profile exists in Postgres safely
    await syncUserProfile(user);

    // Fetch source trip with all real assets
    const sourceTrip = await db.trip.findFirst({
      where: {
        id: templateId,
        isPublic: true,
      },
      include: {
        itinerary: { orderBy: [{ dayNumber: "asc" }, { order: "asc" }] },
        accommodations: { select: { name: true, type: true, address: true } },
      },
    });

    if (!sourceTrip) {
      return { success: false, error: "Template not found or not publicly available." };
    }

    const isPro = await hasActiveProSubscription(user.id);
    const customizationPrompt =
      typeof aiCustomizationPrompt === "string" ? aiCustomizationPrompt.trim() : "";

    if (customizationPrompt.length > MAX_TEMPLATE_CUSTOMIZATION_PROMPT_LENGTH) {
      return {
        success: false,
        error: `Customization instructions must be ${MAX_TEMPLATE_CUSTOMIZATION_PROMPT_LENGTH} characters or fewer.`,
      };
    }

    // Optional AI customization on activities
    let activitiesToCreate = sourceTrip.itinerary.map((i) => ({
      dayNumber: i.dayNumber || 1,
      time: i.time,
      title: i.title,
      description: i.description,
      location: i.location,
      category: i.category || "Activity",
      cost: null,
      order: i.order,
    }));

    let creditsDeducted = 0;
    let creditsRemaining: number | undefined;
    let aiCustomized = false;

    if (customizationPrompt && hasOpenRouterKey()) {
      const reservation = await reserveStandaloneAiCredits(
        user.id,
        TEMPLATE_CUSTOMIZATION_CREDIT_COST
      );

      if (!reservation.success) {
        return {
          success: false,
          error: `Insufficient AI credits (${reservation.userQuota.remaining}/${reservation.userQuota.quota}). Template customization requires ${TEMPLATE_CUSTOMIZATION_CREDIT_COST} credit.`,
          creditDepleted: true,
          userQuota: reservation.userQuota,
        };
      }

      reservationToRefund = { userId: user.id, usageId: reservation.usageId };
      creditsDeducted = TEMPLATE_CUSTOMIZATION_CREDIT_COST;
      creditsRemaining = reservation.userQuota.remaining;

      try {
        const tailored = await customizeItineraryWithAi(
          sourceTrip.title,
          sourceTrip.destination,
          sourceTrip.itinerary,
          customizationPrompt
        );

        if (Array.isArray(tailored) && tailored.length > 0) {
          activitiesToCreate = tailored.map((item, idx) => ({
            dayNumber: item.dayNumber || 1,
            time: null,
            title: item.title,
            description: item.description || null,
            location: null,
            category: item.category || "Activity",
            cost: null,
            order: idx,
          }));
          aiCustomized = true;
        } else {
          await refundStandaloneAiCredits(user.id, reservation.usageId);
          reservationToRefund = null;
          creditsDeducted = 0;
          creditsRemaining = undefined;
        }
      } catch (err) {
        await refundStandaloneAiCredits(user.id, reservation.usageId);
        reservationToRefund = null;
        creditsDeducted = 0;
        creditsRemaining = undefined;
        console.warn("AI Customization skipped due to error, cloning original:", err);
      }
    }

    // Execute atomic cloning transaction
    const newTrip = await db.$transaction(async (tx) => {
      await assertTripCapacity(tx, user.id, isPro, "clone");

      const createdTrip = await tx.trip.create({
        data: {
          profileId: user.id,
          title: `${sourceTrip.title} (Plan)`,
          destination: sourceTrip.destination,
          description: sourceTrip.description,
          coverImageUrl: sourceTrip.coverImageUrl,
          startDate: sourceTrip.startDate,
          endDate: sourceTrip.endDate,
          status: "PLANNING",
          isPublic: false,
          isTemplate: false,
        },
      });

      // Clone Itinerary Activities
      if (activitiesToCreate.length > 0) {
        await tx.itineraryItem.createMany({
          data: activitiesToCreate.map((i) => ({
            tripId: createdTrip.id,
            dayNumber: i.dayNumber,
            time: i.time,
            title: i.title,
            description: i.description,
            location: i.location,
            category: i.category,
            cost: null,
            order: i.order,
          })),
        });
      }

      // Clone Accommodations
      if (sourceTrip.accommodations.length > 0) {
        await tx.accommodation.createMany({
          data: sourceTrip.accommodations.map((a) => ({
            tripId: createdTrip.id,
            name: a.name,
            type: a.type,
            address: a.address,
          })),
        });
      }

      // Track template cloning source note for idempotency
      await tx.note.create({
        data: {
          tripId: createdTrip.id,
          title: "Cloned Template",
          content: templateId,
          category: "ClonedTemplate",
          isPinned: false,
        },
      });

      return createdTrip;
    });

    // The clone committed successfully; keep the ledger charge.
    reservationToRefund = null;

    revalidatePath("/trips");
    revalidatePath("/dashboard");
    revalidatePath("/templates");

    return {
      success: true,
      newTripId: newTrip.id,
      tripId: newTrip.id,
      aiCustomized,
      ...(creditsDeducted > 0
        ? { creditsDeducted, creditsRemaining }
        : {}),
    };
  } catch (error) {
    if (reservationToRefund) {
      try {
        await refundStandaloneAiCredits(reservationToRefund.userId, reservationToRefund.usageId);
      } catch (refundError) {
        console.error("Error refunding template customization credits:", refundError);
      }
    }
    console.error("Error cloning trip template:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to clone itinerary.",
    };
  }
}
