import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RaceStage } from './components/RaceStage';
import { SetupPanel } from './components/SetupPanel';
import { StandingsPanel } from './components/StandingsPanel';
import { Topbar } from './components/Topbar';
import { PawRallyEngine } from './engine';
import type { RaceHudSnapshot } from './engine';
import { DEFAULT_NAMES, parseNames, sanitizePreviewNames, validateNames } from './utils/format';
import { loadSavedEntries, saveEntries } from './utils/storage';

const DEFAULT_ZOOM = 1.25;

export function App() {
  const [entryText, setEntryText] = useState<string>(
    () => loadSavedEntries() ?? DEFAULT_NAMES.join('\n'),
  );
  const [entryError, setEntryError] = useState<string>('');
  const [zoom, setZoom] = useState<number>(DEFAULT_ZOOM);

  const stageRef = useRef<HTMLElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const trackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const resetButtonRef = useRef<HTMLButtonElement | null>(null);
  const rankingListRef = useRef<HTMLOListElement | null>(null);

  const [engine] = useState(() => new PawRallyEngine(sanitizePreviewNames(parseNames(entryText))));

  const [snapshot, setSnapshot] = useState<RaceHudSnapshot>(() => engine.getSnapshot());

  const parsedNames = useMemo(() => parseNames(entryText), [entryText]);

  useEffect(() => {
    const unsubscribe = engine.subscribe(setSnapshot);
    if (trackCanvasRef.current && minimapCanvasRef.current) {
      engine.attach(trackCanvasRef.current, minimapCanvasRef.current);
    }
    return () => {
      unsubscribe();
      engine.detach();
    };
  }, [engine]);

  const handleChangeEntry = useCallback(
    (value: string) => {
      setEntryText(value);
      saveEntries(value);
      const names = parseNames(value);
      if (entryError) {
        setEntryError(validateNames(names));
      }
      engine.setPreviewRacers(sanitizePreviewNames(names));
    },
    [engine, entryError],
  );

  const handleStart = useCallback(() => {
    const names = parseNames(entryText);
    const error = validateNames(names);
    setEntryError(error);
    if (error) {
      textareaRef.current?.focus();
      return;
    }
    if (rankingListRef.current) {
      rankingListRef.current.scrollTop = 0;
    }
    engine.start(names);

    if (window.innerWidth <= 560 && stageRef.current) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      stageRef.current.scrollIntoView({
        block: 'start',
        behavior: reduceMotion ? 'instant' : 'smooth',
      });
    }
  }, [engine, entryText]);

  const handleReset = useCallback(() => {
    const names = parseNames(entryText);
    if (entryError) {
      setEntryError(validateNames(names));
    }
    if (rankingListRef.current) {
      rankingListRef.current.scrollTop = 0;
    }
    engine.reset(sanitizePreviewNames(names));
  }, [engine, entryError, entryText]);

  const handleTogglePause = useCallback(() => {
    engine.togglePause();
  }, [engine]);

  const handleWatchFinish = useCallback(() => {
    engine.dismissPodium();
    resetButtonRef.current?.focus({ preventScroll: true });
  }, [engine]);

  const handleChangeZoom = useCallback(
    (nextZoom: number) => {
      setZoom(nextZoom);
      engine.setZoom(nextZoom);
    },
    [engine],
  );

  const handleToggleSound = useCallback(() => {
    void engine.toggleSound();
  }, [engine]);

  return (
    <>
      <Topbar soundOn={snapshot.soundOn} onToggleSound={handleToggleSound} />
      <main className="layout">
        <SetupPanel
          entryText={entryText}
          entryCount={parsedNames.length}
          entryError={entryError}
          status={snapshot.status}
          zoneIndex={snapshot.zoneIndex}
          textareaRef={textareaRef}
          onChangeEntry={handleChangeEntry}
          onStart={handleStart}
        />
        <RaceStage
          snapshot={snapshot}
          zoom={zoom}
          stageRef={stageRef}
          trackCanvasRef={trackCanvasRef}
          minimapCanvasRef={minimapCanvasRef}
          resetButtonRef={resetButtonRef}
          onTogglePause={handleTogglePause}
          onReset={handleReset}
          onReplay={handleStart}
          onWatchFinish={handleWatchFinish}
          onChangeZoom={handleChangeZoom}
        />
        <StandingsPanel
          rankings={snapshot.rankings}
          finishedCount={snapshot.finishedCount}
          totalCount={snapshot.totalCount}
          eventMessage={snapshot.eventMessage}
          rankingListRef={rankingListRef}
        />
      </main>
    </>
  );
}

export default App;
