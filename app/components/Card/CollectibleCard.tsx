import type { KeyboardEvent, SyntheticEvent } from 'react';
import type { Player } from '../../../shared/player';
import styles from './CollectibleCard.module.css';

const DEFAULT_HEADSHOT = 'https://assets.nhle.com/mugs/nhl/default-skater.png';

interface CollectibleCardProps {
	/** Null shows an empty card */
	player: Player | null;
	isFlipped: boolean;
	onFlip: () => void;
}

export default function CollectibleCard({ player, isFlipped, onFlip }: CollectibleCardProps) {
	const headshot = player?.headshotUrl ?? DEFAULT_HEADSHOT;
	const logo = player?.team?.logoUrl ?? '/NHL.ico';
	const classes = [
		styles.nhlCard,
		styles[player?.team?.alias ?? ''],
		styles.clickable,
		isFlipped && styles.flipped
	];

	const flipWithKeyboard = (e: KeyboardEvent) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			onFlip();
		}
	};

	return (
		<div
			className={classes.filter(Boolean).join(' ')}
			onClick={onFlip}
			role="button"
			tabIndex={0}
			onKeyDown={flipWithKeyboard}
		>
			{/* LAYER 1: Player Background Image */}
			<div className={styles.playerLayer}>
				{/* The keys give each player fresh images, so that one's missing picture doesn't affect the next */}
				<img
					key={headshot}
					src={headshot}
					alt={player ? `${player.full_name} headshot` : 'Player headshot'}
					className={styles.playerBgImg}
					onError={showDefaultHeadshot}
				/>
			</div>

			{/* LAYER 2: The "V" Shape Overlays (placed behind player via z-index) */}
			<div className={`${styles.vPanel} ${styles.panelLeft}`}>
				<div className={styles.panelTexture}></div>
			</div>

			<div className={`${styles.vPanel} ${styles.panelRight}`}>
				<div className={styles.iceTexture}></div>
			</div>

			{/* LAYER 3: Top Content (Logos & Text) */}
			<div className={styles.nhlCardContent}>
				<div className={styles.teamLogoTopLeft}>
					<img
						key={logo}
						src={logo}
						alt={player?.team?.logoUrl ? player.team.name : 'NHL'}
						className={styles.teamLogo}
						onError={hide}
					/>
				</div>

				<div className={styles.bottomBannerContainer}>
					<div className={styles.bannerTop}>
						<span className={styles.teamNameText}>{player?.team?.name ?? 'NHL Team'}</span>
					</div>
					<div className={styles.bannerBottom}>
						<span className={styles.playerName}>{player?.full_name ?? 'Search for a player'}</span>
						{player?.jersey_number != null && (
							<span className={styles.playerNumber}>#{player.jersey_number}</span>
						)}
					</div>
				</div>

				{/* Shown on phones only */}
				{player && !isFlipped && (
					<div className={styles.flipHint}>
						<div className={styles.flipHintText}>Tap to view stats</div>
					</div>
				)}
			</div>
		</div>
	);
}

function hide(e: SyntheticEvent<HTMLImageElement>) {
	e.currentTarget.style.display = 'none';
}

function showDefaultHeadshot(e: SyntheticEvent<HTMLImageElement>) {
	const img = e.currentTarget;
	if (img.src !== DEFAULT_HEADSHOT) img.src = DEFAULT_HEADSHOT;
}
