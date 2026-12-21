"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { getCompletedLessonIds, getCourseBySlug, getMyEnrollments, subscribe } from "./api";

/**
 * Minimal data hook: runs `fn`, re-runs when deps change AND whenever the mock
 * store changes (so marking a lesson complete updates every screen live).
 * Swap for TanStack Query later if desired.
 */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<Error | null>(null);
  const fnRef = useRef(fn);
  useLayoutEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    let alive = true;
    const run = () =>
      fnRef
        .current()
        .then((d) => alive && (setData(d), setError(null)))
        .catch((e) => alive && setError(e));
    run();
    const unsub = subscribe(run);
    return () => {
      alive = false;
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, error, loading: data === undefined && !error };
}

/** Course + the current student's enrollment + completed-lesson set. Updates live. */
export function useCourseProgress(slug: string, userId: string) {
  const course = useQuery(() => getCourseBySlug(slug), [slug]);
  const enr = useQuery(() => getMyEnrollments(userId), [userId]);
  const done = useQuery(() => getCompletedLessonIds(userId), [userId]);
  const enrollment = enr.data?.find((e) => e.course.slug === slug) ?? null;
  return {
    loading: course.loading || enr.loading || done.loading,
    course: course.data,
    enrollment,
    completed: new Set(done.data ?? []),
  };
}
