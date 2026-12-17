import { FlatList } from "react-native";
import { Bubble, DateChip, SPACE } from "../../../ui/index.ts";
import type { TimelineRow } from "../model/timeline-rows.ts";

type MessageRow = Extract<TimelineRow, { kind: "message" }>;

/** A chat's messages drawn from the bottom up, newest at the bottom, kept in view. */
export function TimelineList({
  rows,
  label,
  onRetry,
}: {
  rows: TimelineRow[];
  label: string;
  onRetry: (row: MessageRow) => void;
}) {
  return (
    <FlatList
      inverted
      accessibilityLabel={label}
      data={rows}
      keyExtractor={(row) => row.key}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingVertical: SPACE.s2 }}
      renderItem={({ item }) =>
        item.kind === "message" ? (
          <Bubble
            {...item.bubble}
            {...(item.retry
              ? {
                  onRetry: () => {
                    onRetry(item);
                  },
                }
              : {})}
          />
        ) : (
          <DateChip label={item.label} />
        )
      }
    />
  );
}
