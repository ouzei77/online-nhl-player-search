/** What the Worker tells the page about players. The one description both sides use. */

export interface Candidate {
	playerId: number;
	fullName: string;
	teamId: number | null;
	teamName: string | null;
}

export interface SkaterStats {
	games_played: number;
	goals: number;
	assists: number;
	points: number;
	plus_minus: number;
}

export interface GoalieStats {
	games_played: number;
	wins: number;
	shutouts: number;
	/** 0–1; null when the NHL has no figure */
	saves_pct: number | null;
	avg_goals_against: number | null;
}

export interface Season<Stats> {
	/** e.g. "20252026" */
	season: string;
	/** Abbreviations of the season's teams in order, e.g. "COL/CAR/DAL" after trades */
	team: string | null;
	/** The team the playoffs were played for */
	playoffTeam: string | null;
	regular: Stats | null;
	playoffs: Stats | null;
}

interface Statistics<Stats> {
	currentSeason: { regular: Stats | null; playoffs: Stats | null };
	/** Regular seasons only */
	career: Stats | null;
	last5Seasons: Season<Stats>[];
}

interface Profile {
	full_name: string;
	jersey_number: number | null;
	headshotUrl: string | null;
	team: { name: string; alias: string; logoUrl: string | null } | null;
}

export type Skater = Profile & Statistics<SkaterStats> & { role: "skater" };
export type Goalie = Profile & Statistics<GoalieStats> & { role: "goalie" };
export type Player = Skater | Goalie;
