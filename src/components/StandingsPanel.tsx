import type { CSSProperties, RefObject } from 'react';
import { getBreedSpec } from '../engine';
import type { RaceStatus, RankingEntry } from '../engine';
import { CheckIcon, CopyIcon, PetIcon } from './Icons';

interface StandingsPanelProps {
  rankings: RankingEntry[];
  finishedCount: number;
  totalCount: number;
  status: RaceStatus;
  copied: boolean;
  eventMessage: string;
  rankingListRef: RefObject<HTMLOListElement | null>;
  onCopyResults: () => void;
}

export function StandingsPanel({
  rankings,
  finishedCount,
  totalCount,
  status,
  copied,
  eventMessage,
  rankingListRef,
  onCopyResults,
}: StandingsPanelProps) {
  const showCopy = status === 'finished' && rankings.length > 0;

  return (
    <section className="panel standings" aria-labelledby="ranking-heading">
      <div className="rank-heading">
        <h2 id="ranking-heading">실시간 순위</h2>
        <div className="rank-heading-meta">
          <span id="finished">
            {finishedCount} / {totalCount} 완주
          </span>
          {showCopy && (
            <button
              type="button"
              className={`mini-action${copied ? ' copied' : ''}`}
              onClick={onCopyResults}
              title="전체 순위 결과 복사"
            >
              {copied ? <CheckIcon /> : <CopyIcon />}
              {copied ? '복사됨' : '복사'}
            </button>
          )}
        </div>
      </div>

      <ol ref={rankingListRef} id="ranking" className="ranking">
        {rankings.map(entry => {
          const medalClass =
            entry.position !== null && entry.position <= 3 ? ` medal-${entry.position}` : '';
          const classes = [
            'rank-row',
            entry.isLeading ? 'leading' : '',
            entry.isFinished ? 'finished' : '',
            medalClass.trim(),
          ]
            .filter(Boolean)
            .join(' ');

          const breedLabel = getBreedSpec(entry.breed).label;

          return (
            <li key={entry.id} className={classes}>
              <span className="rank-num">{entry.position ?? '–'}</span>
              <span
                className="rank-pet"
                style={{ '--pet-color': entry.color } as CSSProperties}
                title={breedLabel}
                aria-hidden="true"
              >
                <PetIcon pet={entry.pet} breed={entry.breed} color={entry.color} size={26} />
              </span>
              <span className="rank-name" title={`${entry.name} (${breedLabel})`}>
                {entry.name}
              </span>
              <span className={`rank-meta${entry.isMovingUp ? ' up' : ''}`}>{entry.metaText}</span>
            </li>
          );
        })}
      </ol>

      {eventMessage && (
        <div id="event" className="race-note" role="status">
          {eventMessage}
        </div>
      )}
    </section>
  );
}
