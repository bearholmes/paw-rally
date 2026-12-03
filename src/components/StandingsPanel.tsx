import type { CSSProperties, RefObject } from 'react';
import type { PetKind, RankingEntry } from '../engine';

const PET_EMOJI: Record<PetKind, string> = {
  dog: '🐶',
  cat: '🐱',
};

interface StandingsPanelProps {
  rankings: RankingEntry[];
  finishedCount: number;
  totalCount: number;
  eventMessage: string;
  rankingListRef: RefObject<HTMLOListElement | null>;
}

export function StandingsPanel({
  rankings,
  finishedCount,
  totalCount,
  eventMessage,
  rankingListRef,
}: StandingsPanelProps) {
  return (
    <section className="panel standings" aria-labelledby="ranking-heading">
      <div className="rank-heading">
        <h2 id="ranking-heading">실시간 순위</h2>
        <span id="finished">
          {finishedCount} / {totalCount} 완주
        </span>
      </div>
      <ol ref={rankingListRef} id="ranking" className="ranking">
        {rankings.map(entry => (
          <li key={entry.id} className={`rank-row${entry.isLeading ? ' leading' : ''}`}>
            <span className="rank-num">{entry.position ?? '–'}</span>
            <span
              className="rank-pet"
              style={{ '--pet-color': entry.color } as CSSProperties}
              aria-hidden="true"
            >
              {PET_EMOJI[entry.pet]}
            </span>
            <span className="rank-name" title={entry.name}>
              {entry.name}
            </span>
            <span className={`rank-meta${entry.isMovingUp ? ' up' : ''}`}>{entry.metaText}</span>
          </li>
        ))}
      </ol>
      <div id="event" className="race-note" role="status">
        {eventMessage}
      </div>
    </section>
  );
}
