import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { BLACKWOOD, KELLER, RANTANEN, RECORDED_ON, askWorker, nhlServers } from "./nhl-servers";

async function get(path: string) {
	const response = await askWorker(path);
	return { status: response.status, body: (await response.json()) as any };
}

const search = (typed: string) => get(`/nhl/search-player?name=${encodeURIComponent(typed)}`);
const namesFound = async (typed: string) => (await search(typed)).body.candidates.map((c: any) => c.fullName);

beforeEach(() => {
	vi.useFakeTimers({ toFake: ["Date"], now: RECORDED_ON });
	vi.stubGlobal("fetch", async (input: string) => nhlServers(new URL(input)));
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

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

describe("when something is wrong", () => {
	test("an unknown player is answered with 404, and nonsense with 400", async () => {
		expect((await get("/nhl/player-data?playerId=1")).status).toBe(404);
		expect((await get("/nhl/player-data?playerId=abc")).status).toBe(400);
		expect((await get("/nhl/search-player?name=%20")).status).toBe(400);
	});

	test("without the NHL's team list, players and their numbers are still there", async () => {
		vi.resetModules(); // forget the team list earlier tests fetched
		const fresh = await import("./nhl-servers");
		vi.stubGlobal("fetch", async (input: string) =>
			input.endsWith("/team") ? new Response("down", { status: 503 }) : nhlServers(new URL(input)),
		);

		const player = (await (await fresh.askWorker(`/nhl/player-data?playerId=${RANTANEN}`)).json()) as any;
		const found = (await (await fresh.askWorker("/nhl/search-player?name=stutzle")).json()) as any;

		expect(player.team.name).toBe("Dallas Stars");
		expect(player.last5Seasons[2].regular.points).toBe(88);
		expect(found.candidates[0]).toMatchObject({ fullName: "Tim Stützle", teamName: "OTT" });
	});

	test("only the websites that are allowed to may read the answers", async () => {
		const allowedFor = async (origin: string, allowed: string) => {
			const env = { CLIENT_ORIGIN: allowed } as unknown as Partial<Env>;
			return (await askWorker("/nhl/player-data?playerId=1", env, { Origin: origin })).headers.get("Access-Control-Allow-Origin");
		};

		expect(await allowedFor("https://friend.test", "*")).toBe("https://friend.test");
		expect(await allowedFor("https://friend.test", "https://friend.test")).toBe("https://friend.test");
		expect(await allowedFor("https://other.test", "https://friend.test")).toBeNull();
	});

	test("a visitor asking too often is told to wait", async () => {
		const response = await askWorker("/nhl/search-player?name=hughes", { NHL_LIMIT: { limit: async () => ({ success: false }) } });

		expect(response.status).toBe(429);
		expect(response.headers.get("Retry-After")).toBe("60");
	});
});

describe("a player's seasons", () => {
	const seasons = async (playerId: number) => {
		const { body } = await get(`/nhl/player-data?playerId=${playerId}`);
		return Object.fromEntries(body.last5Seasons.map((s: any) => [s.season, s]));
	};

	test("a season split by trades counts every team's games", async () => {
		const season = (await seasons(RANTANEN))["20242025"];

		// Colorado 49 games, Carolina 13, Dallas 20
		expect(season.regular).toEqual({ games_played: 82, goals: 32, assists: 56, points: 88, plus_minus: 13 });
		expect(season.playoffs).toEqual({ games_played: 18, goals: 9, assists: 13, points: 22, plus_minus: -3 });
		expect(season.team).toBe("COL/CAR/DAL");
		expect(season.playoffTeam).toBe("DAL");
	});

	test("a traded goalie's averages are weighted by shots and time, not by team", async () => {
		const { regular, team } = (await seasons(BLACKWOOD))["20242025"];
		const { saves_pct, avg_goals_against, ...counts } = regular;

		// San Jose 19 games and 583 shots at .9108, Colorado 37 games and 966 shots at .9130
		expect(counts).toEqual({ games_played: 56, wins: 28, shutouts: 4 });
		expect(saves_pct).toBeCloseTo(0.912, 3);
		expect(avg_goals_against).toBeCloseTo(2.55, 2);
		expect(team).toBe("SJS/COL");
	});

	test("a season stays the current one until the next starts in October", async () => {
		const currentOn = async (date: string) => {
			vi.setSystemTime(new Date(date));
			return (await get(`/nhl/player-data?playerId=${RANTANEN}`)).body.currentSeason.regular?.games_played ?? null;
		};

		expect(await currentOn("2026-09-30")).toBe(64); // 2025-26
		expect(await currentOn("2026-10-01")).toBe(34); // 2026-27
		expect(await currentOn("2027-10-01")).toBeNull(); // hasn't played yet
	});

	test("seasons under a team's earlier name still show the team", async () => {
		const all = await seasons(KELLER);
		expect([all["20262027"].team, all["20242025"].team, all["20232024"].team]).toEqual(["UTA", "UTA", "ARI"]);
	});
});
