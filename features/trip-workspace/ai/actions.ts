"use server";

import { revalidatePath } from "next/cache";

import type { Prisma } from "@prisma/client";

import { db } from "@/lib/db";
import { toMinorUnits } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { buildTripContext } from "@/services/ai/context-builder";
import { reserveAiCredits } from "@/services/ai/credit-reservation";
import { evaluatePromptComplexity } from "@/services/ai/credit-evaluator";
import { isItineraryPlanningIntent, runTripAgentGraph } from "@/services/ai/trip-agent-graph";
import { hasActiveProSubscription } from "@/services/subscription/subscription-service";

import type { AiProposalDTO, AiProposalPayload } from "./schema";

export interface UserAiQuotaDTO {
  used: number;
  quota: number;
  remaining: number;
  isPro: boolean;
}

export interface MessageDTO {
  id: string;
  role: "user" | "model" | "system";
  content: string;
  createdAt: string;
  proposal?: AiProposalDTO | null;
  modelUsed?: string;
  toolBadge?: string | null;
  creditsCost?: number;
}

export interface ConversationThreadDTO {
  id: string;
  tripId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  hasProposals: boolean;
}

/**
 * Get all conversation threads for a specific trip (history drawer).
 */
export async function getTripConversationThreads(tripId: string): Promise<{ success: boolean; threads: ConversationThreadDTO[]; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { success: false, error: "Unauthorized", threads: [] };
    }

    // Prune redundant empty conversations with 0 messages
    const emptyConversations = await db.aiConversation.findMany({
      where: {
        tripId,
        profileId: user.id,
        messages: { none: {} },
      },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });

    if (emptyConversations.length > 1) {
      // Keep only the newest empty conversation, delete any older redundant empty ones
      const extraEmptyIds = emptyConversations.slice(1).map((c) => c.id);
      await db.aiConversation.deleteMany({
        where: { id: { in: extraEmptyIds } },
      });
    }

    // History threads only include conversations that have actually been used (have messages or proposals)
    const conversations = await db.aiConversation.findMany({
      where: {
        tripId,
        profileId: user.id,
        OR: [
          { messages: { some: {} } },
          { proposals: { some: {} } },
        ],
      },
      include: {
        _count: {
          select: {
            messages: true,
            proposals: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const threads: ConversationThreadDTO[] = conversations.map((c) => ({
      id: c.id,
      tripId: c.tripId,
      title: c.title,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      messageCount: c._count.messages,
      hasProposals: c._count.proposals > 0,
    }));

    return { success: true, threads };
  } catch (error) {
    console.error("Error loading conversation threads:", error);
    return { success: false, error: "Failed to load chat history", threads: [] };
  }
}

/**
 * Create a new conversation thread for a trip.
 * Only creates a new thread in the database if the previous one was used;
 * reuses any existing empty unused conversation.
 */
export async function createTripConversationThread(tripId: string, title?: string) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { success: false, error: "Unauthorized" };
    }

    const trip = await db.trip.findFirst({
      where: { id: tripId, profileId: user.id },
    });

    if (!trip) {
      return { success: false, error: "Trip not found" };
    }

    // Check if an empty, unused conversation already exists for this trip
    const existingEmptyThread = await db.aiConversation.findFirst({
      where: {
        tripId,
        profileId: user.id,
        messages: { none: {} },
      },
      orderBy: { updatedAt: "desc" },
    });

    if (existingEmptyThread) {
      // Clean up any extra empty ones if they exist
      await db.aiConversation.deleteMany({
        where: {
          tripId,
          profileId: user.id,
          id: { not: existingEmptyThread.id },
          messages: { none: {} },
        },
      });

      return {
        success: true,
        conversationId: existingEmptyThread.id,
        thread: existingEmptyThread,
      };
    }

    const newThread = await db.aiConversation.create({
      data: {
        tripId,
        profileId: user.id,
        title: title || `${trip.title} Chat (${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })})`,
      },
    });

    return { success: true, conversationId: newThread.id, thread: newThread };
  } catch (error) {
    console.error("Error creating conversation thread:", error);
    return { success: false, error: "Failed to create new chat" };
  }
}

/**
 * Delete a conversation thread.
 */
export async function deleteTripConversationThread(conversationId: string) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { success: false, error: "Unauthorized" };
    }

    await db.aiConversation.deleteMany({
      where: { id: conversationId, profileId: user.id },
    });

    return { success: true };
  } catch (error) {
    console.error("Error deleting conversation thread:", error);
    return { success: false, error: "Failed to delete chat" };
  }
}

/**
 * Rename/update the title of a conversation thread.
 */
export async function updateTripConversationTitle(
  conversationId: string,
  title: string
): Promise<{ success: boolean; title?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { success: false, error: "Unauthorized" };
    }

    const trimmed = title.trim();
    if (!trimmed) {
      return { success: false, error: "Chat title cannot be empty" };
    }

    const conversation = await db.aiConversation.findFirst({
      where: { id: conversationId, profileId: user.id },
    });

    if (!conversation) {
      return { success: false, error: "Conversation not found" };
    }

    const updated = await db.aiConversation.update({
      where: { id: conversationId },
      data: { title: trimmed },
    });

    return { success: true, title: updated.title };
  } catch (error) {
    console.error("Error updating conversation title:", error);
    return { success: false, error: "Failed to update chat title" };
  }
}

/**
 * Calculates current month's user AI credits usage against tier quota.
 */
export async function getUserAiCredits(userId: string): Promise<UserAiQuotaDTO> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || user.id !== userId) throw new Error("Unauthorized");

    const isPro = await hasActiveProSubscription(userId);
    const quota = isPro ? 150 : 30;

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const agg = await db.aiCreditUsage.aggregate({
      where: {
        createdAt: { gte: startOfMonth },
        profileId: userId,
      },
      _sum: {
        creditsCost: true,
      },
    });

    const rawUsed = agg._sum.creditsCost ?? 0;
    const used = Math.min(quota, rawUsed);

    return {
      used,
      quota,
      remaining: Math.max(0, quota - used),
      isPro,
    };
  } catch (err) {
    console.error("Error calculating user AI credits:", err);
    return { used: 30, quota: 30, remaining: 0, isPro: false };
  }
}

/**
 * Get or initialize the AI conversation thread for a specific trip, including proposals and quota.
 */
export async function getTripConversation(tripId: string, conversationId?: string) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { success: false, error: "Unauthorized", messages: [] };
    }

    // Verify trip ownership
    const trip = await db.trip.findFirst({
      where: { id: tripId, profileId: user.id },
    });

    if (!trip) {
      return { success: false, error: "Trip not found", messages: [] };
    }

    let conversation = null;

    if (conversationId) {
      conversation = await db.aiConversation.findFirst({
        where: { id: conversationId, tripId, profileId: user.id },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
          proposals: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
    }

    if (!conversation) {
      conversation = await db.aiConversation.findFirst({
        where: { tripId, profileId: user.id },
        orderBy: { updatedAt: "desc" },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
          proposals: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
    }

    if (!conversation) {
      conversation = await db.aiConversation.create({
        data: {
          tripId,
          profileId: user.id,
          title: `${trip.title} Assistant`,
        },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
          proposals: true,
        },
      });
    }

    const proposalMap = new Map<string, (typeof conversation.proposals)[0]>();
    for (const p of conversation.proposals) {
      if (p.messageId) {
        proposalMap.set(p.messageId, p);
      }
    }

    const messages: MessageDTO[] = conversation.messages.map((m) => {
      const activeProposal = proposalMap.get(m.id);
      return {
        id: m.id,
        role: m.role as "user" | "model" | "system",
        content: m.content,
        creditsCost: m.creditsCost || 1,
        createdAt: m.createdAt.toISOString(),
        proposal: activeProposal
          ? {
              id: activeProposal.id,
              tripId: activeProposal.tripId,
              conversationId: activeProposal.conversationId,
              messageId: activeProposal.messageId,
              status: activeProposal.status as "PENDING" | "ACCEPTED" | "REJECTED" | "PARTIAL",
              summary: activeProposal.summary,
              payload: activeProposal.payload as unknown as AiProposalPayload,
              createdAt: activeProposal.createdAt.toISOString(),
              resolvedAt: activeProposal.resolvedAt?.toISOString() || null,
            }
          : null,
      };
    });

    const userQuota = await getUserAiCredits(user.id);
    const profile = await db.profile.findUnique({
      where: { id: user.id },
      select: { aiAutoPropose: true, defaultCurrency: true },
    });

    return {
      success: true,
      conversationId: conversation.id,
      conversationTitle: conversation.title,
      messages,
      totalMessages: messages.length,
      userQuota,
      aiAutoPropose: profile?.aiAutoPropose ?? true,
      userCurrency: profile?.defaultCurrency || "INR",
    };
  } catch (error) {
    console.error("Error loading conversation:", error);
    return { success: false, error: "Failed to load conversation", messages: [] };
  }
}

/**
 * Send a message to the Gemini AI Travel Assistant with full trip context & proposal extraction.
 */
export async function sendTripMessage(tripId: string, prompt: string, conversationId?: string) {
  try {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      return { success: false, error: "Prompt cannot be empty" };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { success: false, error: "Unauthorized. Please sign in." };
    }

    // Lookup user's currency and proposal preferences
    const profile = await db.profile.findUnique({
      where: { id: user.id },
      select: { defaultCurrency: true, aiAutoPropose: true },
    });
    const userCurrency = profile?.defaultCurrency || "INR";
    const aiAutoPropose = profile?.aiAutoPropose ?? true;

    // Build trip-scoped context with user's preferred currency
    const contextResult = await buildTripContext(tripId, user.id, userCurrency);
    if (!contextResult) {
      return { success: false, error: "Trip not found or unauthorized." };
    }

    // Get or create target conversation
    let conversation = null;

    if (conversationId) {
      conversation = await db.aiConversation.findFirst({
        where: { id: conversationId, tripId, profileId: user.id },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
    }

    if (!conversation) {
      conversation = await db.aiConversation.findFirst({
        where: { tripId, profileId: user.id },
        orderBy: { updatedAt: "desc" },
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
          },
        },
      });
    }

    if (!conversation) {
      conversation = await db.aiConversation.create({
        data: {
          tripId,
          profileId: user.id,
          title: `${contextResult.tripTitle} Assistant`,
        },
        include: { messages: true },
      });
    }

    // Thread Message Limit Check (15 messages per thread)
    const MAX_MESSAGES_PER_THREAD = 15;
    if (conversation.messages.length >= MAX_MESSAGES_PER_THREAD) {
      return {
        success: false,
        error: `Conversation limit reached (${MAX_MESSAGES_PER_THREAD} messages in this thread). Please click '+ New Chat' to start a fresh thread.`,
        limitReached: true,
      };
    }

    // Build chat history for graph
    const history = conversation.messages.map((m) => ({
      role: m.role as "user" | "model" | "system",
      content: m.content,
    }));

    // Calculate trip duration if dates exist
    const tripDurationDays =
      contextResult?.startDate && contextResult?.endDate
        ? Math.ceil(
            (new Date(contextResult.endDate).getTime() - new Date(contextResult.startDate).getTime()) /
              (1000 * 60 * 60 * 24)
          ) + 1
        : null;

    // Evaluate prompt complexity to determine credit requirement
    const evaluation = evaluatePromptComplexity(trimmedPrompt, {
      tripDurationDays,
      history,
    });
    const requiredCredits = evaluation.creditsCost;

    // Monthly AI Credits Check
    const reservation = await reserveAiCredits(user.id, conversation.id, trimmedPrompt, requiredCredits);
    const userQuota = reservation.userQuota;

    if (!reservation.success) {
      return {
        success: false,
        error: `⚠️ **Insufficient AI Credits (${userQuota.remaining}/${userQuota.quota})**\nThis **${evaluation.label}** task requires **${requiredCredits} AI credits**, but you have **${userQuota.remaining}** remaining this month. Upgrade to Pro Wanderer for 150 credits/month, or wait until your quota renews on the 1st of next month.`,
        creditDepleted: true,
        userQuota,
      };
    }

    // Persist user's message with evaluated creditsCost
    const userMsg = reservation.message;

    // Execute Trip Agent Graph: Tools (Weather/Currency) -> Gemini Flash Lite / OpenRouter Free Cascade
    const agentResult = await runTripAgentGraph({
      tripId,
      userId: user.id,
      prompt: trimmedPrompt,
      history,
      userCurrency,
      preloadedContext: contextResult,
      forceFreeFallback: userQuota.remaining <= 0,
      aiAutoPropose,
    });

    // Persist assistant message
    const assistantMsg = await db.aiMessage.create({
      data: {
        conversationId: conversation.id,
        role: "model",
        content: agentResult.responseText,
      },
    });

    let savedProposalDTO: AiProposalDTO | null = null;
    const payload = agentResult.proposalPayload;

    if (aiAutoPropose && payload && payload.changes.length > 0) {
      const savedProposal = await db.aiProposal.create({
        data: {
          tripId,
          conversationId: conversation.id,
          messageId: assistantMsg.id,
          status: "PENDING",
          summary: payload.summary,
          payload: payload as Prisma.InputJsonValue,
        },
      });

      savedProposalDTO = {
        id: savedProposal.id,
        tripId: savedProposal.tripId,
        conversationId: savedProposal.conversationId,
        messageId: savedProposal.messageId,
        status: "PENDING",
        summary: savedProposal.summary,
        payload: payload,
        createdAt: savedProposal.createdAt.toISOString(),
        resolvedAt: null,
      };
    }

    revalidatePath(`/trips/${tripId}`);

    return {
      success: true,
      userMessage: {
        id: userMsg.id,
        role: "user" as const,
        content: userMsg.content,
        creditsCost: requiredCredits,
        createdAt: userMsg.createdAt.toISOString(),
      },
      assistantMessage: {
        id: assistantMsg.id,
        role: "model" as const,
        content: assistantMsg.content,
        createdAt: assistantMsg.createdAt.toISOString(),
        proposal: savedProposalDTO,
        modelUsed: agentResult.modelUsed,
        toolBadge: agentResult.toolBadge,
        creditsCost: requiredCredits,
      },
      proposal: savedProposalDTO,
      creditsDeducted: requiredCredits,
      userQuota: await getUserAiCredits(user.id),
      userCurrency,
    };
  } catch (error) {
    console.error("Gemini AI generation error:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "AI generation failed. Please try again later.",
    };
  }
}

/**
 * Accept an AI proposal (all changes or selected change IDs).
 * Executes mutations inside a Prisma transaction and updates proposal state.
 */
export async function acceptAiProposal(
  tripId: string,
  proposalId: string,
  selectedChangeIds?: string[]
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { success: false, error: "Unauthorized" };
    }

    // Verify trip ownership and fetch user's currency preference
    const trip = await db.trip.findFirst({
      where: { id: tripId, profileId: user.id },
      include: {
        profile: {
          select: {
            defaultCurrency: true,
          },
        },
      },
    });

    if (!trip) {
      return { success: false, error: "Trip not found or unauthorized" };
    }

    // Find proposal
    const proposal = await db.aiProposal.findFirst({
      where: { id: proposalId, tripId },
    });

    if (!proposal) {
      return { success: false, error: "Proposal not found" };
    }

    if (proposal.status !== "PENDING") {
      return { success: false, error: `Proposal is already ${proposal.status.toLowerCase()}` };
    }

    const payload = proposal.payload as unknown as AiProposalPayload;
    if (!payload || !Array.isArray(payload.changes) || payload.changes.length === 0) {
      return { success: false, error: "Invalid proposal payload" };
    }

    // Filter changes to apply
    const changesToApply = selectedChangeIds && selectedChangeIds.length > 0
      ? payload.changes.filter((c: { id: string }) => selectedChangeIds.includes(c.id))
      : payload.changes;

    if (changesToApply.length === 0) {
      return { success: false, error: "No changes selected to apply" };
    }

    // Execute changes transactionally
    await db.$transaction(async (tx) => {
      // Claim the pending proposal before applying any changes. Competing
      // accept/reject requests cannot both transition the same proposal.
      const claimed = await tx.aiProposal.updateMany({
        where: { id: proposalId, tripId, status: "PENDING" },
        data: {
          status: changesToApply.length < payload.changes.length ? "PARTIAL" : "ACCEPTED",
          resolvedAt: new Date(),
        },
      });
      if (claimed.count !== 1) throw new Error("Proposal has already been resolved");

      for (const change of changesToApply) {
        if (change.domain === "itinerary") {
          if (change.action === "create") {
            await tx.itineraryItem.create({
              data: {
                tripId,
                title: change.data.title || "Untitled Activity",
                dayNumber: change.data.dayNumber ?? null,
                time: change.data.time || null,
                location: change.data.location || null,
                category: change.data.category || "Activity",
                cost: toMinorUnits(change.data.cost),
                description: change.data.description || null,
              },
            });
          } else if (change.action === "update" && change.targetId) {
            await tx.itineraryItem.updateMany({
              where: { id: change.targetId, tripId },
              data: {
                ...(change.data.title !== undefined && { title: change.data.title }),
                ...(change.data.dayNumber !== undefined && { dayNumber: change.data.dayNumber }),
                ...(change.data.time !== undefined && { time: change.data.time }),
                ...(change.data.location !== undefined && { location: change.data.location }),
                ...(change.data.category !== undefined && { category: change.data.category }),
                ...(change.data.cost !== undefined && { cost: toMinorUnits(change.data.cost) }),
                ...(change.data.description !== undefined && { description: change.data.description }),
              },
            });
          } else if (change.action === "delete" && change.targetId) {
            await tx.itineraryItem.deleteMany({
              where: { id: change.targetId, tripId },
            });
          }
        } else if (change.domain === "accommodation") {
          if (change.action === "create") {
            await tx.accommodation.create({
              data: {
                tripId,
                name: change.data.name || "Untitled Lodging",
                type: change.data.type || "Hotel",
                address: change.data.address || null,
                checkIn: change.data.checkIn ? new Date(change.data.checkIn) : null,
                checkOut: change.data.checkOut ? new Date(change.data.checkOut) : null,
                cost: toMinorUnits(change.data.cost),
                currency: change.data.currency || trip.profile?.defaultCurrency || "INR",
                notes: change.data.notes || null,
              },
            });
          } else if (change.action === "update" && change.targetId) {
            await tx.accommodation.updateMany({
              where: { id: change.targetId, tripId },
              data: {
                ...(change.data.name !== undefined && { name: change.data.name }),
                ...(change.data.type !== undefined && { type: change.data.type }),
                ...(change.data.address !== undefined && { address: change.data.address }),
                ...(change.data.checkIn !== undefined && {
                  checkIn: change.data.checkIn ? new Date(change.data.checkIn) : null,
                }),
                ...(change.data.checkOut !== undefined && {
                  checkOut: change.data.checkOut ? new Date(change.data.checkOut) : null,
                }),
                ...(change.data.cost !== undefined && { cost: toMinorUnits(change.data.cost) }),
                ...(change.data.currency ? { currency: change.data.currency } : {}),
                ...(change.data.notes !== undefined && { notes: change.data.notes }),
              },
            });
          } else if (change.action === "delete" && change.targetId) {
            await tx.accommodation.deleteMany({
              where: { id: change.targetId, tripId },
            });
          }
        }
      }

    });

    revalidatePath(`/trips/${tripId}/itinerary`);
    revalidatePath(`/trips/${tripId}/accommodations`);
    revalidatePath(`/trips/${tripId}/overview`);
    revalidatePath(`/trips/${tripId}`);

    return {
      success: true,
      status: (changesToApply.length < payload.changes.length ? "PARTIAL" : "ACCEPTED") as
        | "ACCEPTED"
        | "PARTIAL",
    };
  } catch (error) {
    console.error("Error accepting proposal:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to accept proposal",
    };
  }
}

/**
 * Reject an AI proposal.
 */
export async function rejectAiProposal(tripId: string, proposalId: string) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { success: false, error: "Unauthorized" };
    }

    const trip = await db.trip.findFirst({
      where: { id: tripId, profileId: user.id },
    });

    if (!trip) {
      return { success: false, error: "Trip not found or unauthorized" };
    }

    const proposal = await db.aiProposal.findFirst({
      where: { id: proposalId, tripId },
    });

    if (!proposal) {
      return { success: false, error: "Proposal not found" };
    }

    const rejected = await db.aiProposal.updateMany({
      where: { id: proposalId, tripId, status: "PENDING" },
      data: {
        status: "REJECTED",
        resolvedAt: new Date(),
      },
    });

    if (rejected.count !== 1) {
      return { success: false, error: "Proposal has already been resolved" };
    }

    revalidatePath(`/trips/${tripId}`);

    return { success: true };
  } catch (error) {
    console.error("Error rejecting proposal:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to reject proposal",
    };
  }
}

/**
 * Clear conversation history & associated proposals for this trip.
 */
export async function clearTripConversation(tripId: string) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { success: false, error: "Unauthorized" };
    }

    const conversation = await db.aiConversation.findFirst({
      where: { tripId, profileId: user.id },
    });

    if (conversation) {
      await db.aiProposal.deleteMany({
        where: { conversationId: conversation.id },
      });
      await db.aiMessage.deleteMany({
        where: { conversationId: conversation.id },
      });
    }

    return { success: true };
  } catch (error) {
    console.error("Error clearing conversation:", error);
    return { success: false, error: "Failed to clear history" };
  }
}
