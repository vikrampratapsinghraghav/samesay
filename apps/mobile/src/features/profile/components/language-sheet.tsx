import { LANGUAGES } from "@samesay/core";
import { appLanguageSchema, type AppLanguage } from "@samesay/contracts";
import { ChoiceList, Sheet } from "../../../ui/index.ts";

/** The languages Samesay translates between, in a sheet. */
export function LanguageSheet({
  visible,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  value: AppLanguage;
  onPick: (lang: AppLanguage) => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title="I speak" onClose={onClose}>
      <ChoiceList
        label="I speak"
        value={value}
        choices={LANGUAGES.map((l) => ({ value: l.code, label: l.name }))}
        onChange={(code) => {
          onPick(appLanguageSchema.catch(value).parse(code));
          onClose();
        }}
      />
    </Sheet>
  );
}
