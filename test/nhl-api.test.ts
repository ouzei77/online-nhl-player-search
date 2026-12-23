import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { handleNhlApi } from "../workers/nhl-api";
import blackwood from "./fixtures/blackwood.json";
import keller from "./fixtures/keller.json";
import rantanen from "./fixtures/rantanen.json";
import searches from "./fixtures/search.json";
import teams from "./fixtures/teams.json";

/**
 * Stands in for the NHL's servers, answering with recorded real responses.
 * It is the only thing these tests replace.
 */
function nhlServers(url: URL): Response {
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

async function get(path: string) {
	const response = await handleNhlApi(new Request(`https://app.test${path}`), { CLIENT_ORIGIN: "*" } as Env);
	return { status: response.status, body: (await response.json()) as any };
}

const search = (typed: string) => get(`/nhl/search-player?name=${encodeURIComponent(typed)}`);
const namesFound = async (typed: string) => (await search(typed)).body.candidates.map((c: any) => c.fullName);

beforeEach(() => vi.stubGlobal("fetch", async (input: string) => nhlServers(new URL(input))));
afterEach(() => vi.unstubAllGlobals());

describe("searching for a player", () => {
	test("a surname finds every active player who has it", async () => {
		expect(await namesFound("hughes")).toEqual(["Jack Hughes", "T.J. Hughes", "Cameron Hughes", "Luke Hughes", "Quinn Hughes"]);
		expect(await namesFound("smith")).toContain("Will Smith");
	});

	test("a full name finds only that player", async () => {
		expect((await search("jack hughes")).body.candidates).toEqual([
			{ playerId: 8481559, fullName: "Jack Hughes", teamId: 1, teamName: "New Jersey Devils" },
		]);
		expect(await namesFound("van riemsdyk")).toEqual(["Trevor van Riemsdyk"]);
	});

	test("letters can be typed without accents", async () => {
		expect(await namesFound("stutzle")).toEqual(["Tim Stützle"]);
	});

	test("names with an apostrophe are found, also with a phone's curly one", async () => {
		expect(await namesFound("o'reilly")).toEqual(["Sam O'Reilly", "Ryan O'Reilly"]);
		expect(await namesFound("o’reilly")).toEqual(["Sam O'Reilly", "Ryan O'Reilly"]);
	});

	test("an unknown name is answered with 404", async () => {
		expect((await search("gretzky")).status).toBe(404);
	});
});

describe("a player's seasons", () => {
	const seasons = async (playerId: number) => {
		const { body } = await get(`/nhl/player-data?playerId=${playerId}`);
		return Object.fromEntries(body.last5Seasons.map((s: any) => [s.season, s]));
	};

	test("a season split by trades counts every team's games", async () => {
		const season = (await seasons(8478420))["20242025"];

		// Colorado 49 games, Carolina 13, Dallas 20
		expect(season.regular).toEqual({ games_played: 82, goals: 32, assists: 56, points: 88, plus_minus: 13 });
		expect(season.playoffs).toEqual({ games_played: 18, goals: 9, assists: 13, points: 22, plus_minus: -3 });
		expect(season.team).toBe("COL/CAR/DAL");
		expect(season.playoffTeam).toBe("DAL");
	});

	test("a traded goalie's averages are weighted by shots and time, not by team", async () => {
		const { regular, team } = (await seasons(8478406))["20242025"];
		const { saves_pct, avg_goals_against, ...counts } = regular;

		// San Jose 19 games, Colorado 37: 137 goals from 1549 shots in 3223 min 38 s
		expect(counts).toEqual({ games_played: 56, wins: 28, shutouts: 4 });
		expect(saves_pct).toBeCloseTo(0.9116, 4);
		expect(avg_goals_against).toBeCloseTo(2.55, 2);
		expect(team).toBe("SJS/COL");
	});

	test("seasons under a team's earlier name still show the team", async () => {
		const all = await seasons(8479343);
		expect([all["20262027"].team, all["20242025"].team, all["20232024"].team]).toEqual(["UTA", "UTA", "ARI"]);
	});
});
