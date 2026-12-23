import { findPlayer } from "./nhl/player";
import { searchPlayers } from "./nhl/search";

/** Answers the page's requests under /nhl/ with JSON. */
export async function handleNhlApi(request: Request, env: Env): Promise<Response> {
	const headers = corsHeaders(request, env.CLIENT_ORIGIN);
	if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

	const visitor = request.headers.get("CF-Connecting-IP") ?? "unknown";
	const { success } = await env.NHL_LIMIT.limit({ key: visitor });
	if (!success) {
		return Response.json({ error: "Too many requests" }, { status: 429, headers: { ...headers, "Retry-After": "60" } });
	}

	try {
		const { status, body } = await answer(new URL(request.url));
		return Response.json(body, { status, headers });
	} catch (error) {
		console.error("NHL request failed:", error);
		return Response.json({ error: "Internal server error" }, { status: 500, headers });
	}
}

async function answer({ pathname, searchParams }: URL): Promise<{ status: number; body: object }> {
	if (pathname === "/nhl/search-player") {
		const name = searchParams.get("name")?.trim();
		if (!name) return problem(400, "Name query parameter is required");
		const candidates = await searchPlayers(name);
		return candidates.length ? { status: 200, body: { candidates } } : problem(404, "Player not found");
	}

	if (pathname === "/nhl/player-data") {
		const playerId = Number(searchParams.get("playerId"));
		if (!Number.isInteger(playerId) || playerId <= 0) return problem(400, "Valid playerId query parameter is required");
		const player = await findPlayer(playerId);
		return player ? { status: 200, body: player } : problem(404, "Player not found");
	}

	return problem(404, "Not found");
}

const problem = (status: number, error: string) => ({ status, body: { error } });

function corsHeaders(request: Request, allowed: string): Record<string, string> {
	const origin = request.headers.get("Origin");
	if (!origin || (allowed !== "*" && allowed !== origin)) return {};
	return {
		"Access-Control-Allow-Origin": origin,
		"Access-Control-Allow-Methods": "GET, OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type",
		"Access-Control-Max-Age": "86400",
	};
}
