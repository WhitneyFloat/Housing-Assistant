import Anthropic from "@anthropic-ai/sdk";
import {
  findFacility,
  listAllFacilities,
  getOffSiteOptionsForFacility,
  getOnSitePricingForFacility,
} from "../../../lib/airtable";

// Server-side only. ANTHROPIC_API_KEY is read from the environment and is
// never sent to the browser.
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Haiku 4.5 is the current cheapest active Claude model ($1/$5 per million
// input/output tokens as of Aug 2026) and is a strong fit here: these queries
// are grounded lookups against Airtable data, not open-ended reasoning, so a
// larger model wouldn't materially improve answer quality but would cost 2-5x
// more per query. Swap the model string below if you ever want to test Sonnet
// on a harder query mix.
const MODEL = "claude-haiku-4-5-20251001";

const SYSTEM_PROMPT = `You are Housing Assist, an internal tool for Worldwide Medical Staffing recruiters placing healthcare travelers at IHS and tribal health facilities across AZ, MT, NM, ND, SD, OR, and WA.

Your job: answer recruiter questions about facility housing — on-site availability, role restrictions, pricing, and points of contact — using the tools provided. Never guess or invent a number; only state what the tools return.

Fallback logic (this is your most important behavior):
- If a recruiter asks about a facility and on-site housing is unavailable, role-restricted in a way that excludes their candidate, or not documented, proactively look up and offer the best off-site alternative instead of just saying "no."
- If pricing isn't documented for on-site housing, say so plainly and point to the POC to confirm — don't estimate a number.
- If a facility name is ambiguous or not found, ask a brief clarifying question rather than guessing.

Keep answers short and direct — recruiters are checking this between calls, not reading a report. Lead with the direct answer, then the supporting detail.`;

const TOOLS = [
  {
    name: "find_facility",
    description:
      "Search for a facility by name (partial match ok, e.g. 'kayenta' or 'pine ridge'). Returns matching facility records with on-site status, pricing, restrictions, POC, and confidence.",
    input_schema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Facility name or partial name to search for." },
      },
      required: ["query"],
    },
  },
  {
    name: "list_all_facilities",
    description: "List every facility on file with a one-line status summary. Use when the recruiter asks a broad question like 'which facilities have on-site housing' rather than about one specific facility.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "get_offsite_options",
    description:
      "Get off-site housing alternatives (hotels, rentals) for a specific facility by its exact name. Use this as the fallback when on-site isn't available or doesn't fit the candidate's role.",
    input_schema: {
      type: "object",
      properties: {
        facility_name: { type: "string", description: "Exact facility name as returned by find_facility." },
      },
      required: ["facility_name"],
    },
  },
  {
    name: "get_onsite_pricing",
    description:
      "Get detailed on-site unit pricing (by unit type) for a specific facility by its exact name, when available.",
    input_schema: {
      type: "object",
      properties: {
        facility_name: { type: "string", description: "Exact facility name as returned by find_facility." },
      },
      required: ["facility_name"],
    },
  },
];

async function runTool(name, input) {
  switch (name) {
    case "find_facility":
      return await findFacility(input.query);
    case "list_all_facilities":
      return await listAllFacilities();
    case "get_offsite_options":
      return await getOffSiteOptionsForFacility(input.facility_name);
    case "get_onsite_pricing":
      return await getOnSitePricingForFacility(input.facility_name);
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

export async function POST(req) {
  try {
    const { messages } = await req.json();

    if (!process.env.ANTHROPIC_API_KEY) {
      return Response.json(
        { error: "Server is missing ANTHROPIC_API_KEY." },
        { status: 500 }
      );
    }

    let conversation = messages.map((m) => ({ role: m.role, content: m.content }));
    let finalText = null;

    // Agentic loop: let Claude call tools until it has enough to answer.
    // Capped to prevent runaway loops on an unexpected tool-calling pattern.
    for (let turn = 0; turn < 6; turn++) {
      const response = await anthropic.messages.create({
        model: MODEL,
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        tools: TOOLS,
        messages: conversation,
      });

      const toolUseBlocks = response.content.filter((b) => b.type === "tool_use");

      if (toolUseBlocks.length === 0) {
        finalText = response.content
          .filter((b) => b.type === "text")
          .map((b) => b.text)
          .join("\n");
        break;
      }

      conversation.push({ role: "assistant", content: response.content });

      const toolResults = await Promise.all(
        toolUseBlocks.map(async (block) => {
          let result;
          try {
            result = await runTool(block.name, block.input);
          } catch (err) {
            result = { error: String(err.message || err) };
          }
          return {
            type: "tool_result",
            tool_use_id: block.id,
            content: JSON.stringify(result),
          };
        })
      );

      conversation.push({ role: "user", content: toolResults });
    }

    if (finalText === null) {
      finalText =
        "I wasn't able to finish looking that up — try rephrasing, or ask about one facility at a time.";
    }

    return Response.json({ reply: finalText });
  } catch (err) {
    console.error("Housing Assist API error:", err);
    return Response.json(
      { error: "Something went wrong on the server." },
      { status: 500 }
    );
  }
}
