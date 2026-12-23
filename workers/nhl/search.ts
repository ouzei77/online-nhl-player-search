import type { Candidate } from "../../shared/player";
import { fetchActivePlayers } from "./servers";
import { teamDirectory } from "./teams";

/** Active players whose name matches what was typed, best match first. */
export async function searchPlayers(typed: string): Promise<Candidate[]> {
	// Phones type a curly apostrophe, which the NHL's search doesn't know
	const [found, teams] = await Promise.all([fetchActivePlayers(typed.replace(/’/g, "'")), teamDirectory()]);

	// The NHL returns everyone who matches any of the words ("jack hughes" finds every Jack).
	// Keep those who match all of them, unless that leaves nobody.
	const words = wordsOf(typed);
	const precise = found.filter((player) => {
		const parts = wordsOf(player.name);
		return words.every((word) => parts.some((part) => part.startsWith(word)));
	});

	return (precise.length ? precise : found).map((player) => ({
		playerId: Number(player.playerId),
		fullName: player.name,
		teamId: player.teamId ? Number(player.teamId) : null,
		teamName: teams.nameOf(player.teamAbbrev) ?? player.teamAbbrev,
	}));
}

/** The words of a name without accents or punctuation: "Tim Stützle" → ["tim", "stutzle"] */
function wordsOf(name: string): string[] {
	return name
		.normalize("NFD")
		.replace(/[\u0300-\u036f'’.]/g, "")
		.toLowerCase()
		.split(/[\s-]+/)
		.filter(Boolean);
}
