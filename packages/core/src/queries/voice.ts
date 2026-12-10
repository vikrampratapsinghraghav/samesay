/** Your cloned voice. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { VoiceUpload } from "../api/endpoints.ts";
import { useServices } from "./provider.tsx";
import { keys } from "./keys.ts";

/** Your cloned voice (null = standard voice); checks again every 10 s while it's being made. */
export function useVoice() {
  const { api } = useServices();
  return useQuery({
    queryKey: keys.voice,
    queryFn: api.getVoice,
    refetchInterval: (query) => (query.state.data?.status === "processing" ? 10_000 : false),
  });
}

/** Uploads a recording (consent is sent with it) or deletes the voice; refreshes voice and me. */
export function useVoiceChange() {
  const { api } = useServices();
  const client = useQueryClient();
  const refresh = () => {
    void client.invalidateQueries({ queryKey: keys.voice });
    void client.invalidateQueries({ queryKey: keys.me });
  };
  const upload = useMutation({
    mutationFn: (audio: VoiceUpload) => api.uploadVoice(audio),
    onSuccess: (voice) => {
      client.setQueryData(keys.voice, voice);
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: () => api.deleteVoice(),
    onSuccess: () => {
      client.setQueryData(keys.voice, null);
      refresh();
    },
  });
  return { upload, remove };
}
