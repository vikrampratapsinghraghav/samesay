import { COUNTRIES, type Country } from "@samesay/core";
import { ChoiceList, Sheet } from "../../../ui/index.ts";

/** The countries Samesay families sign in from, in a sheet. */
export function CountryPicker({
  visible,
  value,
  onPick,
  onClose,
}: {
  visible: boolean;
  value: Country;
  onPick: (code: string) => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title="Country" onClose={onClose}>
      <ChoiceList
        label="Country"
        value={value.code}
        choices={COUNTRIES.map((c) => ({ value: c.code, label: c.name, detail: c.dial }))}
        onChange={(code) => {
          onPick(code);
          onClose();
        }}
      />
    </Sheet>
  );
}
