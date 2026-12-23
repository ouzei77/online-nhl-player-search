import type { GoalieStats, Player, Season, SkaterStats } from "../../shared/player";
import { type Landing, type SeasonEntry, type Totals, fetchLanding } from "./servers";
import { type TeamDirectory, teamDirectory } from "./teams";

const REGULAR_SEASON = 2;
const PLAYOFFS = 3;

/** A player's profile and statistics, or null when there is no such player. */
export async function findPlayer(playerId: number): Promise<Player | null> {
	const [landing, teams] = await Promise.all([fetchLanding(playerId), teamDirectory()]);
	if (!landing) return null;

	const abbreviation = landing.currentTeamAbbrev;
	const profile = {
		full_name: `${landing.firstName.default} ${landing.lastName.default}`,
		jersey_number: landing.sweaterNumber ?? null,
		headshotUrl: landing.headshot ?? null,
		team: abbreviation
			? {
					name: landing.fullTeamName?.default ?? teams.nameOf(abbreviation) ?? abbreviation,
					alias: abbreviation,
					logoUrl: landing.teamLogo ?? null,
				}
			: null,
	};
	return landing.position === "G"
		? { role: "goalie", ...profile, ...statisticsOf(landing, teams, goalieStats) }
		: { role: "skater", ...profile, ...statisticsOf(landing, teams, skaterStats) };
}

function statisticsOf<Stats>(landing: Landing, teams: TeamDirectory, add: (parts: Totals[]) => Stats) {
	const played = (landing.seasonTotals ?? []).filter((entry) => entry.leagueAbbrev === "NHL");
	const total = (parts: Totals[]) => (parts.length ? add(parts) : null);
	const teamsOf = (entries: SeasonEntry[]) => {
		const abbreviations = entries.map((entry) => teams.abbreviationOf(entry.teamName.default));
		return [...new Set(abbreviations.filter(Boolean))].join("/") || null;
	};

	const seasonOf = (id: number): Season<Stats> => {
		const entries = played.filter((entry) => entry.season === id);
		const regular = entries.filter((entry) => entry.gameTypeId === REGULAR_SEASON);
		const playoffs = entries.filter((entry) => entry.gameTypeId === PLAYOFFS);
		return {
			season: String(id),
			team: teamsOf(regular.length ? regular : playoffs),
			playoffTeam: teamsOf(playoffs),
			regular: total(regular),
			playoffs: total(playoffs),
		};
	};

	const newestFirst = [...new Set(played.map((entry) => entry.season))].sort((a, b) => b - a);
	const { regular, playoffs } = seasonOf(seasonOn(new Date()));
	const career = landing.careerTotals?.regularSeason;
	return {
		currentSeason: { regular, playoffs },
		career: career ? add([career]) : null,
		last5Seasons: newestFirst.slice(0, 5).map(seasonOf),
	};
}

/** The season being played on a date: they start in October, so 20262027 until the next one does. */
function seasonOn(date: Date): number {
	const startYear = date.getUTCMonth() >= 9 ? date.getUTCFullYear() : date.getUTCFullYear() - 1;
	return startYear * 10000 + startYear + 1;
}

function skaterStats(parts: Totals[]): SkaterStats {
	return {
		games_played: sum(parts, "gamesPlayed"),
		goals: sum(parts, "goals"),
		assists: sum(parts, "assists"),
		points: sum(parts, "points"),
		plus_minus: sum(parts, "plusMinus"),
	};
}

function goalieStats(parts: Totals[]): GoalieStats {
	return {
		games_played: sum(parts, "gamesPlayed"),
		wins: sum(parts, "wins"),
		shutouts: sum(parts, "shutouts"),
		saves_pct: average(parts, "savePctg", (part) => part.shotsAgainst ?? 0),
		avg_goals_against: average(parts, "goalsAgainstAvg", (part) => minutes(part.timeOnIce)),
	};
}

function sum(parts: Totals[], field: "gamesPlayed" | "goals" | "assists" | "points" | "plusMinus" | "wins" | "shutouts"): number {
	return parts.reduce((total, part) => total + (part[field] ?? 0), 0);
}

/** One part's own figure, or several parts' average by how much each one counts. */
function average(parts: Totals[], field: "savePctg" | "goalsAgainstAvg", weight: (part: Totals) => number): number | null {
	const known = parts.filter((part) => part[field] != null);
	if (known.length < 2) return known[0]?.[field] ?? null;
	const weights = known.reduce((total, part) => total + weight(part), 0);
	return weights ? known.reduce((total, part) => total + part[field]! * weight(part), 0) / weights : null;
}

function minutes(timeOnIce = "0:0"): number {
	const [whole, seconds] = timeOnIce.split(":").map(Number);
	return whole + seconds / 60;
}
