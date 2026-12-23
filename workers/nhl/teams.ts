import { type Team, fetchTeams } from "./servers";

export interface TeamDirectory {
	/** "DAL" → "Dallas Stars" */
	nameOf(abbreviation: string | null): string | null;
	/** "Utah Hockey Club" → "UTA"; earlier names work too */
	abbreviationOf(name: string): string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
let remembered: { directory: TeamDirectory; until: number } | null = null;

/**
 * The NHL's teams, fetched at most once a day per Worker instance.
 * Never fails: without the list, names are simply unknown and the rest of the page still works.
 */
export async function teamDirectory(): Promise<TeamDirectory> {
	if (remembered && Date.now() < remembered.until) return remembered.directory;
	try {
		const directory = directoryOf(await fetchTeams());
		remembered = { directory, until: Date.now() + DAY_MS };
		return directory;
	} catch (error) {
		console.error("Could not fetch the team list:", error);
		return remembered?.directory ?? directoryOf([]);
	}
}

function directoryOf(teams: Team[]): TeamDirectory {
	// Names and abbreviations get reused (there have been two Winnipeg Jets). The newest
	// team has the highest id, so putting it last lets it win.
	const oldestFirst = [...teams].sort((a, b) => a.id - b.id);
	const names = new Map(oldestFirst.map((team) => [team.triCode, team.fullName]));
	const abbreviations = new Map(oldestFirst.map((team) => [team.fullName, team.triCode]));
	return {
		nameOf: (abbreviation) => names.get(abbreviation ?? "") ?? null,
		abbreviationOf: (name) => abbreviations.get(name) ?? null,
	};
}
