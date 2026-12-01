import { Avatar } from "../../components/ui/avatar.tsx";
import { Badge } from "../../components/ui/badge.tsx";
import { Button } from "../../components/ui/button.tsx";
import { DateChip } from "../../components/ui/date-chip.tsx";
import { IconButton } from "../../components/ui/icon-button.tsx";
import { SendButton } from "../../components/ui/send-button.tsx";
import { SkeletonList } from "../../components/ui/skeleton.tsx";
import { Spinner } from "../../components/ui/spinner.tsx";
import styles from "./section.module.css";

/** Buttons, avatars, badges, loading. */
export function BasicsSection() {
  return (
    <section className={styles.section}>
      <h2>Basics</h2>
      <div className={styles.item}>
        <h3>Button: primary, secondary, quiet</h3>
        <div className={styles.stack}>
          <Button block>Send code</Button>
          <Button block variant="secondary" icon="person-plus">
            Invite someone
          </Button>
          <Button block variant="quiet">
            Continue as a guest
          </Button>
        </div>
      </div>
      <div className={styles.item}>
        <h3>Button: loading, disabled</h3>
        <div className={styles.stack}>
          <Button block loading="Sending…">
            Send code
          </Button>
          <Button block disabled>
            Continue
          </Button>
        </div>
      </div>
      <div className={styles.item}>
        <h3>Icon button: soft, plain, accent · Send button</h3>
        <div className={styles.row}>
          <IconButton icon="search" label="Search" />
          <IconButton icon="back" label="Back" tone="plain" />
          <IconButton icon="phone" label="Call Mexriniso" tone="accent" />
          <SendButton hasText={false} />
          <SendButton hasText />
        </div>
      </div>
      <div className={styles.item}>
        <h3>Avatar: sm, md + online, lg, photo-less tints</h3>
        <div className={styles.row}>
          <Avatar name="Mexriniso" size="sm" online />
          <Avatar name="Dad" online />
          <Avatar name="Vikram" size="lg" />
          <Avatar name="Oydin opa" />
          <Avatar name="James" />
          <Avatar name="Bobur aka" />
          <Avatar name="Nilufar" />
        </div>
      </div>
      <div className={styles.item}>
        <h3>Badge · Date chip · Spinner</h3>
        <div className={styles.row}>
          <Badge count={2} />
          <Badge count={120} />
          <DateChip>Today</DateChip>
          <DateChip>12 Nov</DateChip>
          <Spinner />
        </div>
      </div>
      <div className={styles.item}>
        <h3>Skeleton list</h3>
        <div className={styles.frame}>
          <SkeletonList rows={2} />
        </div>
      </div>
    </section>
  );
}
