import { useEffect, useRef } from 'react';
import type { Candidate } from '../../../shared/player';
import styles from './PlayerDropdown.module.css';

interface PlayerDropdownProps {
	candidates: Candidate[];
	/** The one picked with the arrow keys, or -1 */
	selectedIndex: number;
	onSelect: (candidate: Candidate) => void;
}

export default function PlayerDropdown({ candidates, selectedIndex, onSelect }: PlayerDropdownProps) {
	const selectedRef = useRef<HTMLLIElement>(null);

	useEffect(() => {
		selectedRef.current?.scrollIntoView({ block: 'nearest' });
	}, [selectedIndex]);

	return (
		<div className={styles.dropdown}>
			<ul className={styles.dropdownList}>
				{candidates.map((candidate, index) => {
					const isSelected = index === selectedIndex;
					return (
						<li
							key={candidate.playerId}
							ref={isSelected ? selectedRef : undefined}
							className={`${styles.dropdownItem} ${isSelected ? styles.dropdownItemActive : ''}`}
							onClick={() => onSelect(candidate)}
						>
							<div className={styles.playerName}>{candidate.fullName}</div>
							{candidate.teamName && <div className={styles.teamName}>{candidate.teamName}</div>}
						</li>
					);
				})}
			</ul>
		</div>
	);
}
