import type { Candidate, Player } from "../shared/player";

/** Active players matching a name, best match first. */
export async function findPlayers(name: string, signal?: AbortSignal): Promise<Candidate[]> {
	const response = await fetch(`/nhl/search-player?name=${encodeURIComponent(name)}`, { signal });
	if (response.status === 404) return [];
	return (await read<{ candidates: Candidate[] }>(response)).candidates;
}

export async function loadPlayer(playerId: number): Promise<Player> {
	return read(await fetch(`/nhl/player-data?playerId=${playerId}`));
}

async function read<T>(response: Response): Promise<T> {
	if (!response.ok) throw new Error(`The Worker answered ${response.status}`);
	return response.json();
}

/** What to tell someone whose text can't be a player's name; null when it can. */
export function problemWithName(name: string): string | null {
	if (!name) return "Player name cannot be empty.";
	if (!/^[\p{L}\p{M}\s.'’-]+$/u.test(name)) {
		return "Player name must contain only letters (including accents), spaces, periods, apostrophes, and hyphens.";
	}
	if (name.length < 3) return "Player name must be at least 3 characters long.";
	if (name.length > 30) return "Player name must be at most 30 characters long.";
	return null;
}
