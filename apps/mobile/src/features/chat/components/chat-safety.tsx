import { useBlockToggle } from "@samesay/core";
import { useState } from "react";
import { Banner, Button, Sheet, Text } from "../../../ui/index.ts";
import { messageOf, ReportForm } from "./report-form.tsx";

type Step = "menu" | "block" | "report" | "reported";

const TITLES: Record<Step, (name: string) => string> = {
  menu: (name) => name,
  block: (name) => `Block ${name}?`,
  report: (name) => `Report ${name}`,
  reported: () => "Thanks for telling us",
};

/**
 * Block and report from a chat (Apple requires both for chat apps). One sheet, one step at a
 * time: the menu, the block confirmation, the report form, then thanks with an offer to block.
 */
export function ChatSafety({
  person,
  visible,
  onBlocked,
  onClose,
}: {
  person: { id: string; name: string };
  visible: boolean;
  onBlocked: () => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>("menu");
  const close = () => {
    setStep("menu");
    onClose();
  };
  return (
    <Sheet visible={visible} title={TITLES[step](person.name)} onClose={close}>
      <StepBody step={step} person={person} setStep={setStep} onBlocked={onBlocked} close={close} />
    </Sheet>
  );
}

type Person = { id: string; name: string };

function StepBody({
  step,
  person,
  setStep,
  onBlocked,
  close,
}: {
  step: Step;
  person: Person;
  setStep: (step: Step) => void;
  onBlocked: () => void;
  close: () => void;
}) {
  const go = (next: Step) => () => {
    setStep(next);
  };
  switch (step) {
    case "block":
      return <BlockConfirm person={person} onBlocked={onBlocked} onCancel={close} />;
    case "report":
      return <ReportForm userId={person.id} onSent={go("reported")} onCancel={close} />;
    case "reported":
      return (
        <>
          <Text variant="secondary" tone="ink2">
            {`We'll review it. You can also block ${person.name} so they can't reach you.`}
          </Text>
          <BlockButton name={person.name} onPress={go("block")} />
          <Button label="Done" variant="plain" onPress={close} />
        </>
      );
    case "menu":
      return (
        <>
          <BlockButton name={person.name} onPress={go("block")} />
          <Button
            label={`Report ${person.name}`}
            variant="secondary"
            icon="flag-outline"
            onPress={go("report")}
          />
          <Button label="Cancel" variant="plain" onPress={close} />
        </>
      );
  }
}

function BlockButton({ name, onPress }: { name: string; onPress: () => void }) {
  return (
    <Button label={`Block ${name}`} variant="secondary" icon="ban-outline" onPress={onPress} />
  );
}

function BlockConfirm({
  person,
  onBlocked,
  onCancel,
}: {
  person: Person;
  onBlocked: () => void;
  onCancel: () => void;
}) {
  const toggle = useBlockToggle();
  return (
    <>
      <Text variant="secondary" tone="ink2">
        {`${person.name} won't be able to message or call you. They aren't told. You can unblock them in Settings.`}
      </Text>
      {toggle.isError ? <Banner kind="error" message={messageOf(toggle.error)} /> : null}
      <Button
        label="Block"
        variant="danger"
        icon="ban-outline"
        busy={toggle.isPending}
        onPress={() => {
          toggle.mutate({ userId: person.id, blocked: true }, { onSuccess: onBlocked });
        }}
      />
      <Button label="Cancel" variant="plain" onPress={onCancel} />
    </>
  );
}
