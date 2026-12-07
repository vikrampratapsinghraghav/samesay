import { useState } from "react";
import { CodeInput } from "../../components/ui/code-input.tsx";
import { Field } from "../../components/ui/field.tsx";
import { Input } from "../../components/ui/input.tsx";
import { PhoneInput } from "../../components/ui/phone-input.tsx";
import { Switch } from "../../components/ui/switch.tsx";
import { countryByCode } from "../../lib/phone.ts";
import styles from "./section.module.css";

/** Inputs, code boxes, switches. */
export function FormsSection() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState(countryByCode("UZ"));
  const pickCountry = (code: string) => {
    setCountry(countryByCode(code));
  };
  const [code, setCode] = useState("481");
  const [on, setOn] = useState(true);
  return (
    <section className={styles.section}>
      <h2>Forms</h2>
      <Field label="Your name" hint="We'll show this to your family.">
        {(control) => (
          <Input
            {...control}
            value={name}
            placeholder="Vikram"
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        )}
      </Field>
      <Field label="Phone number" hint="Only you and the people you talk to can read your chats.">
        {(control) => (
          <PhoneInput
            {...control}
            country={country}
            onCountryChange={pickCountry}
            value={phone}
            onChange={setPhone}
          />
        )}
      </Field>
      <Field label="Phone number" error="That number looks too short. Check it and try again.">
        {(control) => (
          <PhoneInput
            {...control}
            country={country}
            onCountryChange={pickCountry}
            value="90 1"
            onChange={setPhone}
          />
        )}
      </Field>
      <div className={styles.item}>
        <h3>Search</h3>
        <Input variant="search" aria-label="Search" placeholder="Name or phone number" />
      </div>
      <div className={styles.item}>
        <h3>Code: typing, error</h3>
        <CodeInput value={code} onChange={setCode} />
        <CodeInput value="481920" onChange={setCode} invalid />
      </div>
      <div className={styles.item}>
        <h3>Switch: on, off</h3>
        <div className={styles.row}>
          <Switch checked={on} onChange={setOn} label="Translate calls" />
          <Switch
            checked={!on}
            onChange={(v) => {
              setOn(!v);
            }}
            label="Show captions"
          />
          <Switch checked={on} onChange={setOn} label="Translate" size="sm" />
        </div>
      </div>
    </section>
  );
}
