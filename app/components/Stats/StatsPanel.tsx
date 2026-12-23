import { Fragment, useState } from 'react';
import type { GoalieStats, Player, Season, SkaterStats } from '../../../shared/player';
import styles from './StatsPanel.module.css';

interface Column<Stats> {
	label: string;
	value: (stats: Stats) => string | number;
}

const SKATER_COLUMNS: Column<SkaterStats>[] = [
	{ label: 'GP', value: (s) => s.games_played },
	{ label: 'G', value: (s) => s.goals },
	{ label: 'A', value: (s) => s.assists },
	{ label: 'P', value: (s) => s.points },
	{ label: '+/-', value: (s) => s.plus_minus }
];

const GOALIE_COLUMNS: Column<GoalieStats>[] = [
	{ label: 'GP', value: (s) => s.games_played },
	{ label: 'W', value: (s) => s.wins },
	{ label: 'SO', value: (s) => s.shutouts },
	{ label: 'SV %', value: (s) => (s.saves_pct ? `${(s.saves_pct * 100).toFixed(1)}%` : '-') },
	{ label: 'GAA', value: (s) => s.avg_goals_against?.toFixed(2) ?? '-' }
];

interface StatsPanelProps {
	/** Null shows empty tables */
	player: Player | null;
	/** The narrow layout for the back of the card on phones */
	isInFlipCard?: boolean;
}

export default function StatsPanel({ player, isInFlipCard = false }: StatsPanelProps) {
	return (
		<div className={`${styles.statsPanel} ${isInFlipCard ? styles.inFlipCard : ''}`}>
			{player?.role === 'goalie' ? (
				<Statistics columns={GOALIE_COLUMNS} of={player} narrow={isInFlipCard} />
			) : (
				<Statistics columns={SKATER_COLUMNS} of={player} narrow={isInFlipCard} />
			)}
		</div>
	);
}

interface StatisticsProps<Stats> {
	columns: Column<Stats>[];
	of: {
		currentSeason: { regular: Stats | null; playoffs: Stats | null };
		career: Stats | null;
		last5Seasons: Season<Stats>[];
	} | null;
	narrow: boolean;
}

function Statistics<Stats extends { games_played: number }>({ columns, of, narrow }: StatisticsProps<Stats>) {
	const [showSeasons, setShowSeasons] = useState(false);

	return (
		<>
			<Summary title="Current Season - Regular" columns={columns} stats={of?.currentSeason.regular} />
			{of?.currentSeason.playoffs && (
				<Summary title="Current Season - Playoffs" columns={columns} stats={of.currentSeason.playoffs} />
			)}
			<Summary title="Career" columns={columns} stats={of?.career} />

			{of && of.last5Seasons.length > 0 && (
				<div className={styles.statsSection}>
					<h3
						className={`${styles.statsTitle} ${styles.clickableTitle}`}
						onClick={() => setShowSeasons(!showSeasons)}
					>
						Last 5 Seasons
						<span className={styles.dropdownIcon}>{showSeasons ? '▼' : '▶'}</span>
					</h3>
					{showSeasons && <Seasons columns={columns} seasons={of.last5Seasons} narrow={narrow} />}
				</div>
			)}
		</>
	);
}

interface SummaryProps<Stats> {
	title: string;
	columns: Column<Stats>[];
	stats: Stats | null | undefined;
}

function Summary<Stats extends { games_played: number }>({ title, columns, stats }: SummaryProps<Stats>) {
	return (
		<div className={styles.statsSection}>
			<h3 className={styles.statsTitle}>{title}</h3>
			<table className={styles.statsTable}>
				<thead>
					<tr>
						<Headings columns={columns} />
					</tr>
				</thead>
				<tbody>
					<tr>
						<Values columns={columns} stats={stats?.games_played ? stats : null} />
					</tr>
				</tbody>
			</table>
		</div>
	);
}

interface SeasonsProps<Stats> {
	columns: Column<Stats>[];
	seasons: Season<Stats>[];
	narrow: boolean;
}

function Seasons<Stats>({ columns, seasons, narrow }: SeasonsProps<Stats>) {
	return (
		<table className={`${styles.statsTable} ${styles.seasonHistoryTable} ${narrow ? styles.mobileCombined : ''}`}>
			<thead>
				<tr>
					<th>Season</th>
					{!narrow && <th>Game Type</th>}
					<Headings columns={columns} />
				</tr>
			</thead>
			<tbody>
				{seasons.map(({ season, team, playoffTeam, regular, playoffs }) => (
					<Fragment key={season}>
						<tr className={styles.regularRow}>
							{narrow ? (
								<td className={styles.seasonLabelCombined}>
									{shortSeason(season)} REG <span>{team}</span>
								</td>
							) : (
								<>
									<td className={styles.seasonLabel} rowSpan={2}>
										<div>{shortSeason(season)}</div>
										{team && <div className={styles.teamLabel}>{team}</div>}
									</td>
									<td className={styles.seasonType}>Regular Season</td>
								</>
							)}
							<Values columns={columns} stats={regular} />
						</tr>
						<tr className={styles.playoffsRow}>
							{narrow ? (
								<td className={styles.seasonLabelCombined}>
									{shortSeason(season)} PO <span>{playoffTeam ?? team}</span>
								</td>
							) : (
								<td className={styles.seasonType}>Playoffs</td>
							)}
							<Values columns={columns} stats={playoffs} />
						</tr>
					</Fragment>
				))}
			</tbody>
		</table>
	);
}

function Headings<Stats>({ columns }: { columns: Column<Stats>[] }) {
	return columns.map(({ label }, i) => (
		<th key={label} className={everyOther(i)}>
			{label}
		</th>
	));
}

function Values<Stats>({ columns, stats }: { columns: Column<Stats>[]; stats: Stats | null }) {
	return columns.map(({ label, value }, i) => (
		<td key={label} className={everyOther(i)}>
			{stats ? value(stats) : '-'}
		</td>
	));
}

/** Every other column has borders */
const everyOther = (i: number) => (i % 2 === 1 ? styles.bordered : undefined);

/** "20252026" → "25-26" */
const shortSeason = (season: string) => `${season.slice(2, 4)}-${season.slice(6, 8)}`;
