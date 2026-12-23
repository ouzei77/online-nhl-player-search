import { useState } from 'react';
import type { Player } from '../../shared/player';
import CollectibleCard from '../components/Card/CollectibleCard';
import LoadingScreen from '../components/LoadingScreen/LoadingScreen';
import SearchForm from '../components/Search/SearchForm';
import StatsPanel from '../components/Stats/StatsPanel';
import { loadPlayer } from '../player-client';

/** How long a player's pictures may hold up their statistics */
const PICTURES_WAIT_MS = 1500;

export function meta() {
	return [
		{ title: 'NHL Player Search' },
		{ name: 'description', content: 'Search for NHL player statistics and information' }
	];
}

export default function PlayerPage() {
	const [player, setPlayer] = useState<Player | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [isFlipped, setIsFlipped] = useState(false);

	const showPlayer = async (playerId: number) => {
		setIsLoading(true);
		setPlayer(null);
		try {
			const found = await loadPlayer(playerId);
			await picturesReady(found);
			setPlayer(found);
			setIsFlipped(false);
		} catch {
			alert('An unexpected error occurred while fetching player data. Please try again later.');
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<div className="app-container">
			<LoadingScreen loading={isLoading} />

			<div className="search-section">
				<SearchForm disabled={isLoading} onPlayerSelect={showPlayer} />
			</div>

			<div className="content-wrapper">
				{/* Left side - Stats (desktop only) */}
				<div className="stats-panel-desktop">
					<StatsPanel player={player} />
				</div>

				{/* Right side - Card, which phones can flip over for the stats */}
				<div className="card-panel">
					<div className={`flip-card-container ${isFlipped ? 'flipped' : ''}`}>
						<div className="flip-card-front">
							<CollectibleCard player={player} isFlipped={isFlipped} onFlip={() => setIsFlipped(!isFlipped)} />
						</div>
						<div className="flip-card-back">
							<div className="flip-back-button-wrapper">
								<button
									className="flip-back-button"
									onClick={() => setIsFlipped(false)}
									aria-label="Flip back to card"
								>
									←
								</button>
							</div>
							<StatsPanel player={player} isInFlipCard />
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}

/** Resolves once the card's pictures have loaded or failed, so that it appears complete, or when they take too long. */
function picturesReady({ headshotUrl, team }: Player): Promise<unknown> {
	const pictures = [headshotUrl, team?.logoUrl].filter((url) => url != null).map(
		(url) =>
			new Promise<void>((resolve) => {
				const image = new Image();
				image.onload = image.onerror = () => resolve();
				image.src = url;
			})
	);
	const longEnough = new Promise((resolve) => setTimeout(resolve, PICTURES_WAIT_MS));
	return Promise.race([Promise.all(pictures), longEnough]);
}
