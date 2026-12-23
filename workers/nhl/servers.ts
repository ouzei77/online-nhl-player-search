/**
 * The NHL's public servers, as far as this app uses them: where they are and what they answer.
 * See docs/nhl-api-landing-endpoint.md for everything a landing page holds.
 */

/** Text in several languages; English is always there. */
interface Localized {
	default: string;
}

/** One team's part of a player's season. A traded player has several per season. */
export interface SeasonEntry extends Totals {
	season: number;
	gameTypeId: number;
	leagueAbbrev: string;
	teamName: Localized;
}

/** Skaters and goalies share this shape; each has only the fields that make sense for them. */
export interface Totals {
	gamesPlayed?: number;
	goals?: number;
	assists?: number;
	points?: number;
	plusMinus?: number;
	wins?: number;
	shutouts?: number;
	savePctg?: number;
	shotsAgainst?: number;
	goalsAgainstAvg?: number;
	/** "MM:SS" */
	timeOnIce?: string;
}

export interface Landing {
	firstName: Localized;
	lastName: Localized;
	sweaterNumber?: number;
	/** C, L, R, D or G */
	position: string;
	headshot?: string;
	currentTeamAbbrev?: string;
	fullTeamName?: Localized;
	teamLogo?: string;
	careerTotals?: { regularSeason?: Totals };
	seasonTotals?: SeasonEntry[];
}

export interface FoundPlayer {
	playerId: string;
	name: string;
	teamId: string | null;
	teamAbbrev: string | null;
}

export interface Team {
	id: number;
	fullName: string;
	triCode: string;
}

/** A player's landing page, or null when the NHL has no such player. */
export async function fetchLanding(playerId: number): Promise<Landing | null> {
	const response = await ask(`https://api-web.nhle.com/v1/player/${playerId}/landing`);
	return response.status === 404 ? null : read(response);
}

/** Active players matching any of the typed words, best match first. */
export async function fetchActivePlayers(typed: string): Promise<FoundPlayer[]> {
	const query = new URLSearchParams({ culture: "en-us", limit: "50", active: "true", q: typed });
	return read(await ask(`https://search.d3.nhle.com/api/v1/search/player?${query}`));
}

/** Every NHL team there has been, under every name it has had. */
export async function fetchTeams(): Promise<Team[]> {
	const { data } = await read<{ data: Team[] }>(await ask("https://api.nhle.com/stats/rest/en/team"));
	return data;
}

function ask(url: string): Promise<Response> {
	return fetch(url, { headers: { "User-Agent": "NHL-Card-App/1.0" } });
}

async function read<T>(response: Response): Promise<T> {
	if (!response.ok) throw new Error(`${response.url} answered ${response.status}`);
	return response.json();
}
