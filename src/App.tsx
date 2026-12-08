import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IntroModal } from './components/IntroModal';
import { RaceStage } from './components/RaceStage';
import { SetupPanel } from './components/SetupPanel';
import { StandingsPanel } from './components/StandingsPanel';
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
  const [copied, setCopied] = useState<boolean>(false);
  const [showIntro, setShowIntro] = useState<boolean>(true);

  const stageRef = useRef<HTMLElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const trackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const resetButtonRef = useRef<HTMLButtonElement | null>(null);
  const rankingListRef = useRef<HTMLOListElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const previewTimerRef = useRef<number | null>(null);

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
      engine.dispose();
    };
  }, [engine]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    };
  }, []);

  const updateEntries = useCallback(
    (nextText: string, revalidateIfError = true, immediate = false) => {
      setEntryText(nextText);
      const names = parseNames(nextText);
      if (revalidateIfError && entryError) {
        setEntryError(validateNames(names));
      }
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      if (immediate) {
        saveEntries(nextText);
        engine.setPreviewRacers(sanitizePreviewNames(names));
      } else {
        previewTimerRef.current = window.setTimeout(() => {
          previewTimerRef.current = null;
          saveEntries(nextText);
          engine.setPreviewRacers(sanitizePreviewNames(names));
        }, 140);
      }
    },
    [engine, entryError],
  );

  const handleChangeEntry = useCallback(
    (value: string) => {
      updateEntries(value, true, false);
    },
    [updateEntries],
  );

  const handleShuffleEntries = useCallback(() => {
    const names = parseNames(entryText);
    if (names.length < 2) return;
    const shuffled = [...names];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    updateEntries(shuffled.join('\n'), true, true);
  }, [entryText, updateEntries]);

  const handleFillSampleEntries = useCallback(() => {
    setEntryError('');
    updateEntries(DEFAULT_NAMES.join('\n'), false, true);
  }, [updateEntries]);

  const handleClearEntries = useCallback(() => {
    setEntryError('');
    updateEntries('', false, true);
    textareaRef.current?.focus();
  }, [updateEntries]);

  const handleStart = useCallback(() => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
      saveEntries(entryText);
    }
    const names = parseNames(entryText);
    const error = validateNames(names);
    setEntryError(error);
    if (error) {
      textareaRef.current?.focus();
      return;
    }
    setCopied(false);
    if (rankingListRef.current) {
      rankingListRef.current.scrollTop = 0;
    }
    engine.start(names);
  }, [engine, entryText]);

  const handleReset = useCallback(() => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
      saveEntries(entryText);
    }
    const names = parseNames(entryText);
    if (entryError) {
      setEntryError(validateNames(names));
    }
    setCopied(false);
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

  const handleCopyResults = useCallback(() => {
    const { rankings } = engine.getSnapshot();
    if (!rankings.length) return;
    const lines = [
      '순위 결과',
      ...rankings.map(entry => `${entry.position ?? '-'}위 ${entry.name} (${entry.metaText})`),
    ];
    const text = lines.join('\n');

    const markCopied = () => {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    };

    if (navigator.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(text)
        .then(markCopied)
        .catch(() => {});
    }
  }, [engine]);

  const handleInspectMinimap = useCallback(
    (localY: number, holding = false) => {
      engine.inspectAtMinimapY(localY, holding);
    },
    [engine],
  );

  const handleReleaseMinimap = useCallback(() => {
    engine.releaseMinimapInspect();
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

  const handleCloseIntro = useCallback(() => {
    engine.unlockSound();
    setShowIntro(false);
  }, [engine]);

  return (
    <>
      <IntroModal open={showIntro} onEnter={handleCloseIntro} />
      <main className="layout">
        <SetupPanel
          entryText={entryText}
          entryCount={parsedNames.length}
          entryError={entryError}
          status={snapshot.status}
          textareaRef={textareaRef}
          onChangeEntry={handleChangeEntry}
          onShuffleEntries={handleShuffleEntries}
          onFillSampleEntries={handleFillSampleEntries}
          onClearEntries={handleClearEntries}
          onStart={handleStart}
        />
        <RaceStage
          snapshot={snapshot}
          zoom={zoom}
          copied={copied}
          stageRef={stageRef}
          trackCanvasRef={trackCanvasRef}
          minimapCanvasRef={minimapCanvasRef}
          resetButtonRef={resetButtonRef}
          onTogglePause={handleTogglePause}
          onReset={handleReset}
          onReplay={handleStart}
          onWatchFinish={handleWatchFinish}
          onCopyResults={handleCopyResults}
          onInspectMinimap={handleInspectMinimap}
          onReleaseMinimap={handleReleaseMinimap}
          onChangeZoom={handleChangeZoom}
          onToggleSound={handleToggleSound}
        />
        <StandingsPanel
          rankings={snapshot.rankings}
          finishedCount={snapshot.finishedCount}
          totalCount={snapshot.totalCount}
          status={snapshot.status}
          copied={copied}
          rankingListRef={rankingListRef}
          onCopyResults={handleCopyResults}
        />
      </main>
    </>
  );
}

export default App;
