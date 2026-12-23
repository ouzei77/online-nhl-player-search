import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { Candidate } from '../../../shared/player';
import { findPlayers, problemWithName } from '../../player-client';
import PlayerDropdown from './PlayerDropdown';
import styles from './SearchForm.module.css';

const SUGGEST_AFTER_MS = 300;
const NOBODY_FOUND = 'No players found matching your search.';

interface SearchFormProps {
	disabled: boolean;
	onPlayerSelect: (playerId: number) => void;
}

export default function SearchForm({ disabled, onPlayerSelect }: SearchFormProps) {
	const [value, setValue] = useState('');
	/** The players offered under the field; empty means the list is closed */
	const [candidates, setCandidates] = useState<Candidate[]>([]);
	const [selectedIndex, setSelectedIndex] = useState(-1);
	const [isSearching, setIsSearching] = useState(false);
	const formRef = useRef<HTMLDivElement>(null);
	const suggestTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const lookup = useRef<AbortController>(undefined);

	const offer = (players: Candidate[]) => {
		setCandidates(players);
		setSelectedIndex(-1);
	};

	/** Drops whatever was being looked up, so that only the newest answer counts. */
	const forgetLookups = () => {
		clearTimeout(suggestTimer.current);
		lookup.current?.abort();
	};

	/** Asks for players; null when something newer has taken over in the meantime. */
	const lookUp = async (name: string): Promise<Candidate[] | null> => {
		const mine = (lookup.current = new AbortController());
		try {
			const players = await findPlayers(name, mine.signal);
			return mine.signal.aborted ? null : players;
		} catch (error) {
			if (mine.signal.aborted) return null;
			throw error;
		}
	};

	const suggest = async (name: string) => {
		try {
			const players = await lookUp(name);
			if (players) offer(players);
		} catch {
			offer([]); // Suggestions are a convenience: their failures aren't worth an alert
		}
	};

	const search = async () => {
		forgetLookups();
		const name = value.trim();
		const problem = problemWithName(name);
		if (problem) return alert(problem);

		setIsSearching(true);
		try {
			const players = await lookUp(name);
			if (!players) return;
			if (players.length === 1) return choose(players[0]);
			offer(players);
			if (players.length === 0) alert(NOBODY_FOUND);
		} catch {
			offer([]);
			alert('An error occurred while searching. Please try again.');
		} finally {
			setIsSearching(false);
		}
	};

	const choose = ({ playerId, fullName }: Candidate) => {
		forgetLookups();
		offer([]);
		setValue(fullName);
		onPlayerSelect(playerId);
	};

	const type = (text: string) => {
		forgetLookups();
		setValue(text);
		setSelectedIndex(-1);
		const name = text.trim();
		if (name.length < 2) offer([]);
		else suggestTimer.current = setTimeout(() => suggest(name), SUGGEST_AFTER_MS);
	};

	const handleKeyDown = (e: KeyboardEvent) => {
		if (e.key === 'Enter') {
			e.preventDefault();
			if (candidates[selectedIndex]) choose(candidates[selectedIndex]);
			else search();
		} else if (e.key === 'Escape') {
			offer([]);
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			setSelectedIndex(Math.min(selectedIndex + 1, candidates.length - 1));
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			setSelectedIndex(Math.max(selectedIndex - 1, -1));
		}
	};

	useEffect(() => forgetLookups, []);

	const isOpen = candidates.length > 0;
	useEffect(() => {
		if (!isOpen) return;
		const closeFromOutside = (e: MouseEvent) => {
			if (!formRef.current?.contains(e.target as Node)) offer([]);
		};
		document.addEventListener('mousedown', closeFromOutside);
		return () => document.removeEventListener('mousedown', closeFromOutside);
	}, [isOpen]);

	return (
		<div className={styles.searchDiv} ref={formRef}>
			<input
				type="text"
				placeholder="Player name"
				value={value}
				onChange={(e) => type(e.target.value)}
				onKeyDown={handleKeyDown}
				className={styles.playerInput}
				disabled={disabled}
			/>
			<button
				type="button"
				className={styles.searchButton}
				onClick={search}
				disabled={disabled || isSearching}
			>
				{isSearching ? '...' : 'Search'}
			</button>
			{isOpen && <PlayerDropdown candidates={candidates} selectedIndex={selectedIndex} onSelect={choose} />}
		</div>
	);
}
