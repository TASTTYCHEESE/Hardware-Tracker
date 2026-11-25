import { useEffect, useState } from 'react';
import { api } from './platform';
import { BUILTIN_BENCH, parseFullBench, type FullBench } from './bench';

// One load per app start: the list only changes with the twice-weekly catalog build.
let cached: FullBench | undefined;
let pending: Promise<FullBench> | undefined;

function load(): Promise<FullBench> {
  pending ??= api
    .catalogCategory('benchmarks')
    .then((raw) => parseFullBench(raw) ?? BUILTIN_BENCH)
    .catch(() => BUILTIN_BENCH)
    .then((b) => (cached = b));
  return pending;
}

/** Every desktop and laptop CPU and GPU with scores, or the built-in desktop lists until (or if) that can't load. */
export function useFullBench(): FullBench {
  const [b, setB] = useState<FullBench>(cached ?? BUILTIN_BENCH);
  useEffect(() => {
    let live = true;
    if (!cached) void load().then((x) => live && setB(x));
    return () => {
      live = false;
    };
  }, []);
  return b;
}
