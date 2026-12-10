import { useState } from "react";
import { Banner, Button, Screen, SelectField, Text, TextField } from "../../../ui/index.ts";
import { CountryPicker } from "../components/country-picker.tsx";
import { usePhoneSignIn } from "../hooks/use-phone-sign-in.ts";

/** Phone number and Send code. Phone sign-in only: guest sign-in is off for now. */
export function PhoneScreen() {
  const form = usePhoneSignIn();
  const [picking, setPicking] = useState(false);
  return (
    <Screen
      scroll
      footer={<Button label="Send code" onPress={form.sendCode} busy={form.sending} />}
    >
      <Text variant="display" accessibilityRole="header">
        Your phone number
      </Text>
      <Text variant="message" tone="ink2">
        {"We'll text you a 6-digit code to check it's you."}
      </Text>
      <SelectField
        label="Country"
        value={`${form.country.name} ${form.country.dial}`}
        onPress={() => {
          setPicking(true);
        }}
      />
      <TextField
        label="Phone number"
        placeholder={form.country.example}
        hint="Only you and the people you talk to can read your chats."
        error={form.fieldError}
        value={form.phone}
        onChangeText={form.setPhone}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        returnKeyType="send"
        onSubmitEditing={form.sendCode}
      />
      {form.sendError ? <Banner kind="error" message={form.sendError} /> : null}
      <CountryPicker
        visible={picking}
        value={form.country}
        onPick={form.pickCountry}
        onClose={() => {
          setPicking(false);
        }}
      />
    </Screen>
  );
}
