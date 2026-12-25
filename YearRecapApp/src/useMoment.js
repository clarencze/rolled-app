import { useEffect, useRef, useState } from 'react';

// Follows the chapter's time for the few things that change content instead of just moving.
export function useMoment(ctx, seconds, read) {
  const [value, setValue] = useState(() => read(0));
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  useEffect(() => {
    const id = ctx.progress.addListener(({ value: v }) => setValue(latest.current(v * seconds)));
    return () => ctx.progress.removeListener(id);
  }, [ctx.progress, seconds]);
  return value;
}
