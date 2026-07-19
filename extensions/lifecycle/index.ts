/**
 * Lifecycle Extension — routes branch summaries to the summarizer model
 * (400K context, no reasoning) instead of the session model.
 *
 * Compaction is owned by pi-lcm (DAG-based lossless history). This extension
 * only handles branch tree summaries via generateBranchSummary().
 */

import { generateBranchSummary } from "@earendil-works/pi-coding-agent";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const PROVIDER = "berrion-garden";
const SUMMARIZER = "summarizer";

async function resolveSummarizer(registry: { find: Function; getApiKeyAndHeaders: Function }) {
  const model = registry.find(PROVIDER, SUMMARIZER);
  if (!model) return null;

  const auth = await registry.getApiKeyAndHeaders(model);
  if (!auth.ok || !auth.apiKey) return null;

  return { model, apiKey: auth.apiKey as string, headers: auth.headers, env: auth.env };
}

export default function (pi: ExtensionAPI) {
  pi.on("session_before_tree", async (event: any, ctx: any) => {
    if (!event.preparation?.userWantsSummary) return;

    const resolved = await resolveSummarizer(ctx.modelRegistry);
    if (!resolved) {
      console.warn(`[lifecycle] Summarizer model ${PROVIDER}/${SUMMARIZER} unavailable — using session model`);
      return;
    }

    const result = await generateBranchSummary(event.preparation.entriesToSummarize, {
      model: resolved.model,
      apiKey: resolved.apiKey,
      headers: resolved.headers,
      env: resolved.env,
      signal: event.signal,
      reserveTokens: 16384,
    });
    if (result.summary) {
      return { summary: { summary: result.summary, details: { readFiles: result.readFiles, modifiedFiles: result.modifiedFiles } } };
    }
  });
}
