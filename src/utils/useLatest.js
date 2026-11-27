import { useLayoutEffect, useRef } from "react";

/**
 * Ref that always holds the latest value. Effects that must run only on some
 * changes can call the latest version of a function through it without
 * listing that function, which is recreated on every render.
 */
export default function useLatest(value) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
