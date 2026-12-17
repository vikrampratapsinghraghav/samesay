import { useReport } from "@samesay/core";
import type { ReportReason } from "@samesay/contracts";
import { useState } from "react";
import { Banner, Button, ChoiceList, TextField } from "../../../ui/index.ts";

const REASONS: readonly { value: ReportReason; label: string }[] = [
  { value: "spam", label: "Spam" },
  { value: "abuse", label: "Abuse or threats" },
  { value: "impersonation", label: "Pretending to be someone" },
  { value: "other", label: "Something else" },
];

const NOTE_MAX = 500;

export const messageOf = (error: Error | null) =>
  error?.message ?? "Something went wrong. Check your connection and try again.";

const isReason = (value: string): value is ReportReason => REASONS.some((r) => r.value === value);

/** Why someone is reported, an optional note, and Send. */
export function ReportForm({
  userId,
  onSent,
  onCancel,
}: {
  userId: string;
  onSent: () => void;
  onCancel: () => void;
}) {
  const report = useReport();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const send = () => {
    if (!reason) return;
    const trimmed = note.trim();
    report.mutate({ userId, reason, ...(trimmed ? { note: trimmed } : {}) }, { onSuccess: onSent });
  };
  return (
    <>
      <ChoiceList
        label="What's wrong? We'll look into it."
        choices={REASONS}
        value={reason}
        onChange={(value) => {
          if (isReason(value)) setReason(value);
        }}
      />
      <TextField
        label="Anything else? (optional)"
        value={note}
        onChangeText={setNote}
        maxLength={NOTE_MAX}
        multiline
      />
      {report.isError ? <Banner kind="error" message={messageOf(report.error)} /> : null}
      <Button label="Send report" disabled={!reason} busy={report.isPending} onPress={send} />
      <Button label="Cancel" variant="plain" onPress={onCancel} />
    </>
  );
}
