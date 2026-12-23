import { handleNhlApi } from "../workers/nhl-api";
import blackwood from "./fixtures/blackwood.json";
import keller from "./fixtures/keller.json";
import rantanen from "./fixtures/rantanen.json";
import searches from "./fixtures/search.json";
import teams from "./fixtures/teams.json";

export const RANTANEN = rantanen.playerId;
export const KELLER = keller.playerId;
export const BLACKWOOD = blackwood.playerId;

/** When the answers were recorded: "the current season" depends on it. */
export const RECORDED_ON = new Date("2026-12-23");

/**
 * Stands in for the NHL's servers, answering with recorded real responses.
 * It is the only thing the tests replace.
 */
export function nhlServers(url: URL): Response {
	const player = url.pathname.match(/^\/v1\/player\/(\d+)\/landing$/)?.[1];
	const landing = [rantanen, keller, blackwood].find((p) => String(p.playerId) === player);

	if (url.host === "api-web.nhle.com" && landing) return Response.json(landing);
	if (url.host === "api.nhle.com" && url.pathname === "/stats/rest/en/team") return Response.json(teams);
	if (url.host === "search.d3.nhle.com" && url.searchParams.get("active") === "true") {
		const typed = url.searchParams.get("q") ?? "";
		return Response.json((searches as Record<string, object[]>)[typed] ?? []);
	}
	return new Response("not found", { status: 404 });
}

/** Ask the Worker for a path, the way the page does. */
export function askWorker(path: string, env: Partial<Env> = {}, headers: Record<string, string> = {}): Promise<Response> {
	const settings = { CLIENT_ORIGIN: "*", NHL_LIMIT: { limit: async () => ({ success: true }) }, ...env } as Env;
	return handleNhlApi(new Request(new URL(path, "https://app.test"), { headers }), settings);
}
