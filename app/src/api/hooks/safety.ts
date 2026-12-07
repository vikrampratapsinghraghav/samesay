/** Safety: blocking and reporting. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServices } from "../provider.tsx";
import { keys } from "./keys.ts";

/** People you blocked (Settings → Blocked people). */
export function useBlocks() {
  const { api } = useServices();
  return useQuery({ queryKey: keys.blocks, queryFn: api.listBlocks });
}

/** Blocks or unblocks someone; their chat leaves or comes back to the chat list. */
export function useBlockToggle() {
  const { api } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, blocked }: { userId: string; blocked: boolean }) =>
      blocked ? api.block(userId) : api.unblock(userId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.blocks });
      void client.invalidateQueries({ queryKey: keys.conversations });
    },
  });
}

export function useReport() {
  const { api } = useServices();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.report>[0]) => api.report(input),
  });
}
