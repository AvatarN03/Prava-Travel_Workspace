export interface AiAssistantStop {
  time: string;
  title: string;
  loc: string;
  tag: string;
  duration: string;
}

export interface AiAssistantScenario {
  id: string;
  prompt: string;
  tripContext: string;
  reasoningTitle: string;
  reasoningBody: string;
  summary: string;
  proposalHeading: string;
  stops: readonly AiAssistantStop[];
}

export const AI_ASSISTANT_PROMPTS = [
  "Can you rearrange tomorrow's stops in Jaipur to avoid the afternoon desert heat?",
  "Find a quiet rooftop chai vantage point overlooking Lake Pichola at sunset",
  "Suggest a verified artisan block-printing workshop near Amber",
] as const;

export const AI_ASSISTANT_PROPOSAL_STOPS: readonly AiAssistantStop[] = [
  { time: "08:30", title: "Amer Palace & Sheesh Mahal", loc: "Amber Ridge · Morning mirror light", tag: "Outdoor Heritage", duration: "2h 30m dwell" },
  { time: "11:30", title: "Panna Meena Ka Kund Stepwell", loc: "Geometric stepwell dwell in Amber foothills", tag: "Architectural Dwell", duration: "45m dwell" },
  { time: "13:00", title: "Anokhi Museum & Lunch", loc: "1135 AD Amber Ramparts · Shaded thali", tag: "Shaded Dining", duration: "1h 30m dining" },
  { time: "17:15", title: "Sunset over Nahargarh Fort", loc: "Aravalli Range crest overlooking Pink City", tag: "Sunset Overlook", duration: "1h 45m golden hour" },
] as const;

export const AI_ASSISTANT_SCENARIOS: readonly AiAssistantScenario[] = [
  {
    id: "jaipur-heat",
    prompt: AI_ASSISTANT_PROMPTS[0],
    tripContext: "Trip: Royal Rajasthan · Day 02",
    reasoningTitle: "Route Reasoning & Solar Calculation",
    reasoningBody:
      "Analyzing solar angle and transit between Pink City, Amer Ridge, and Nahargarh. Moving open-air Amer Palace to 08:30 avoids peak 32°C afternoon heat and tourist crowds. Shifting Anokhi Museum indoor galleries to 13:00 provides cool shelter, saving Nahargarh Fort ramparts for golden hour at 17:15.",
    summary:
      "Here’s an optimized schedule for tomorrow. By visiting Amer early in the morning, you avoid the harsh desert sun and gain an unhurried shaded lunch before climbing to Nahargarh for sunset.",
    proposalHeading: "Re-sequenced Itinerary",
    stops: AI_ASSISTANT_PROPOSAL_STOPS,
  },
  {
    id: "udaipur-sunset",
    prompt: AI_ASSISTANT_PROMPTS[1],
    tripContext: "Trip: Udaipur Lakeside · Day 04",
    reasoningTitle: "Crowd Density & Golden Hour Alignment",
    reasoningBody:
      "Evaluating west-facing rooftops along Gangaur Ghat and Hanuman Ghat against the 17:45 sunset azimuth. Pairing an afternoon heritage walk with an upper-terrace chai table avoids congested boat-pier queues at dusk.",
    summary:
      "Mapped a calm late-afternoon arc along the western bank of Lake Pichola, pacing courtyard stops before settling into a quiet rooftop terrace ahead of sunset.",
    proposalHeading: "Curated Sunset Stops",
    stops: [
      { time: "15:30", title: "Gangaur Ghat Walk", loc: "Old City Waterfront · Quiet archways", tag: "Lakeside Walk", duration: "45m dwell" },
      { time: "16:30", title: "Bagore Ki Haveli Courtyard", loc: "Tripolia Bank · Shaded mirror chambers", tag: "Heritage Gallery", duration: "45m dwell" },
      { time: "17:20", title: "Hanuman Ghat Rooftop Chai", loc: "West Bank Terrace · Direct Lake Pichola view", tag: "Golden Hour", duration: "1h 05m dwell" },
      { time: "18:30", title: "Ambrai Ghat Lakeside Dinner", loc: "Waterfront Promenade · City Palace reflection", tag: "Evening Dining", duration: "1h 30m dining" },
    ],
  },
  {
    id: "amber-artisan",
    prompt: AI_ASSISTANT_PROMPTS[2],
    tripContext: "Trip: Amber Foothills · Day 03",
    reasoningTitle: "Studio Proximity & Transit Buffer Check",
    reasoningBody:
      "Filtering cooperative craft studios within 12 minutes of Amer Road with live morning demonstrations. Scheduling natural-dye printing first preserves afternoon headroom for Jaigarh Fort without backtracking.",
    summary:
      "Added a vetted heritage block-printing workshop in the Amber foothills alongside complementary craft and fort stops, keeping transit under 15 minutes between stops.",
    proposalHeading: "Proposed Workshop Additions",
    stops: [
      { time: "09:30", title: "Anokhi Block-Printing Studio", loc: "Kheri Gate · Hand-carved teak block session", tag: "Artisan Craft", duration: "2h 00m workshop" },
      { time: "11:45", title: "Natural Indigo Dye Courtyard", loc: "Amber Foothills · Small-batch vat demonstration", tag: "Craft Cooperative", duration: "1h 00m visit" },
      { time: "13:15", title: "Stepwell Café Rest Stop", loc: "Sagar Road · Shaded courtyard thali", tag: "Shaded Dining", duration: "1h 15m dining" },
      { time: "15:30", title: "Jaigarh Fort Cannon Foundry", loc: "Cheel ka Teela · Aravalli ridge ramparts", tag: "Hilltop Heritage", duration: "1h 45m dwell" },
    ],
  },
] as const;
