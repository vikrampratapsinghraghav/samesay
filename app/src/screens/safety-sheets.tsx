import type { PublicPerson } from "@samesay/contracts";
import { useId, useState } from "react";
import { useBlockToggle, useReport } from "../api/hooks.ts";
import type { ReportReason } from "../api/planned-schemas.ts";
import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { Sheet } from "../components/ui/sheet.tsx";
import styles from "./safety-sheets.module.css";

const REASONS: { value: ReportReason; label: string }[] = [
  { value: "spam", label: "Spam" },
  { value: "abuse", label: "Abuse or threats" },
  { value: "impersonation", label: "Pretending to be someone" },
  { value: "other", label: "Something else" },
];

const NOTE_MAX = 500;

type Step = "menu" | "block" | "report" | "reported";

const messageOf = (error: Error | null) =>
  error?.message ?? "Something went wrong. Check your connection and try again.";

function BlockConfirm({
  person,
  onBlocked,
  onClose,
}: {
  person: PublicPerson;
  onBlocked: () => void;
  onClose: () => void;
}) {
  const toggle = useBlockToggle();
  return (
    <Sheet title={`Block ${person.name}?`} onClose={onClose}>
      <p className={styles.text}>
        {person.name} won't be able to message or call you. They aren't told. You can unblock them
        in Settings.
      </p>
      {toggle.isError && <Alert kind="error">{messageOf(toggle.error)}</Alert>}
      <Button
        block
        icon="block"
        loading={toggle.isPending && "Blocking"}
        onClick={() => {
          toggle.mutate({ userId: person.id, blocked: true }, { onSuccess: onBlocked });
        }}
      >
        Block
      </Button>
      <Button block variant="quiet" onClick={onClose}>
        Cancel
      </Button>
    </Sheet>
  );
}

function ReportForm({
  person,
  onSent,
  onClose,
}: {
  person: PublicPerson;
  onSent: () => void;
  onClose: () => void;
}) {
  const report = useReport();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const noteId = useId();
  const send = () => {
    if (!reason) return;
    const trimmed = note.trim();
    report.mutate(
      { userId: person.id, reason, ...(trimmed ? { note: trimmed } : {}) },
      { onSuccess: onSent },
    );
  };
  return (
    <Sheet title={`Report ${person.name}`} onClose={onClose}>
      <fieldset className={styles.reasons}>
        <legend className={styles.text}>What's wrong? We'll look into it.</legend>
        {REASONS.map((r) => (
          <label key={r.value} className={styles.reason}>
            <input
              type="radio"
              name="reason"
              value={r.value}
              checked={reason === r.value}
              onChange={() => {
                setReason(r.value);
              }}
            />
            {r.label}
          </label>
        ))}
      </fieldset>
      <label className={styles.label} htmlFor={noteId}>
        Anything else? (optional)
      </label>
      <textarea
        id={noteId}
        className={styles.note}
        rows={3}
        maxLength={NOTE_MAX}
        value={note}
        onChange={(event) => {
          setNote(event.target.value);
        }}
      />
      {report.isError && <Alert kind="error">{messageOf(report.error)}</Alert>}
      <Button block disabled={!reason} loading={report.isPending && "Sending"} onClick={send}>
        Send report
      </Button>
      <Button block variant="quiet" onClick={onClose}>
        Cancel
      </Button>
    </Sheet>
  );
}

/**
 * Block and report from a chat (Apple requires both for chat apps). One sheet at a time:
 * the menu, the block confirmation, the report form, then thanks with an offer to block.
 */
export function ChatSafety({
  person,
  onBlocked,
  onClose,
}: {
  person: PublicPerson;
  onBlocked: () => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>("menu");
  if (step === "block") {
    return <BlockConfirm person={person} onBlocked={onBlocked} onClose={onClose} />;
  }
  if (step === "report") {
    return (
      <ReportForm
        person={person}
        onSent={() => {
          setStep("reported");
        }}
        onClose={onClose}
      />
    );
  }
  const blockButton = (
    <Button
      block
      variant="secondary"
      icon="block"
      onClick={() => {
        setStep("block");
      }}
    >
      {`Block ${person.name}`}
    </Button>
  );
  if (step === "reported") {
    return (
      <Sheet title="Thanks for telling us" onClose={onClose}>
        <p className={styles.text}>
          We'll review it. You can also block {person.name} so they can't reach you.
        </p>
        {blockButton}
        <Button block variant="quiet" onClick={onClose}>
          Done
        </Button>
      </Sheet>
    );
  }
  return (
    <Sheet title={person.name} onClose={onClose}>
      {blockButton}
      <Button
        block
        variant="secondary"
        icon="flag"
        onClick={() => {
          setStep("report");
        }}
      >
        {`Report ${person.name}`}
      </Button>
      <Button block variant="quiet" onClick={onClose}>
        Cancel
      </Button>
    </Sheet>
  );
}
