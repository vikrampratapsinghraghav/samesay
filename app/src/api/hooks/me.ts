/** You: profile, language, account and feature switches. */
import type { AppLanguage } from "@samesay/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServices } from "../provider.tsx";
import { keys } from "./keys.ts";

export function useMe() {
  const { api } = useServices();
  return useQuery({ queryKey: keys.me, queryFn: api.getMe });
}

export function useUpdateMe() {
  const { api } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (patch: { name?: string; lang?: AppLanguage }) => api.updateMe(patch),
    onSuccess: (me) => {
      client.setQueryData(keys.me, me);
    },
  });
}

/** Picks your username (PUT /api/me/username); a taken one fails with 409. */
export function useSetUsername() {
  const { api } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => api.setUsername(username),
    onSuccess: (me) => {
      client.setQueryData(keys.me, me);
    },
  });
}

export function useFeatures() {
  const { api } = useServices();
  return useQuery({ queryKey: keys.features, queryFn: api.getFeatures });
}

/** Deletes your account for good (DELETE /api/me); the caller signs out after. */
export function useDeleteAccount() {
  const { api } = useServices();
  return useMutation({ mutationFn: () => api.deleteAccount() });
}
