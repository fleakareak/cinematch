import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import { useToast } from "../lib/ToastContext";

export function useLibraryActions() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { refreshUser } = useAuth();
  const [pending, setPending] = useState<Record<string, boolean>>({});

  const run = useCallback(
    async (
      key: string,
      action: () => Promise<unknown>,
      successMessage: string,
    ) => {
      if (pending[key]) return;
      setPending((current) => ({ ...current, [key]: true }));
      try {
        await action();
        await Promise.all([queryClient.invalidateQueries(), refreshUser()]);
        toast.success(successMessage);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Something went wrong.");
      } finally {
        setPending((current) => ({ ...current, [key]: false }));
      }
    },
    [pending, queryClient, refreshUser, toast],
  );

  const rateMovie = useCallback(
    (movieId: number, rating: number) =>
      run(
        `rate-${movieId}`,
        () => api.ratings.rate(movieId, rating),
        `Saved your ${rating}-star rating.`,
      ),
    [run],
  );

  const removeRating = useCallback(
    (movieId: number) =>
      run(
        `rate-${movieId}`,
        () => api.ratings.remove(movieId),
        "Rating removed.",
      ),
    [run],
  );

  const markWatched = useCallback(
    (movieId: number) =>
      run(
        `watch-${movieId}`,
        () => api.watch.mark(movieId),
        "Added to your watch history.",
      ),
    [run],
  );

  const removeWatched = useCallback(
    (movieId: number) =>
      run(
        `watch-${movieId}`,
        () => api.watch.remove(movieId),
        "Removed from your watch history.",
      ),
    [run],
  );

  const isPending = useCallback(
    (key: string) => Boolean(pending[key]),
    [pending],
  );

  return { rateMovie, removeRating, markWatched, removeWatched, isPending };
}
