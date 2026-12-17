import type { PublicPerson } from "@samesay/contracts";
import { languageName } from "@samesay/core";
import { Avatar, Icon, ListRow } from "../../../ui/index.ts";

/** Someone you could chat with: name, @username and the language they read. */
export function PersonRow({ person, onPress }: { person: PublicPerson; onPress: () => void }) {
  const subtitle = `@${person.username} · Reads ${languageName(person.lang)}`;
  return (
    <ListRow
      title={person.name}
      subtitle={subtitle}
      onPress={onPress}
      accessibilityLabel={`${person.name}, ${subtitle}`}
      accessibilityHint="Opens your chat"
      leading={<Avatar name={person.name} />}
      trailing={<Icon name="chevron-forward" tone="ink3" />}
    />
  );
}
