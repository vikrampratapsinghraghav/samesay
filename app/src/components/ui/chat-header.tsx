import { Avatar } from "./avatar.tsx";
import styles from "./chat-header.module.css";
import { IconButton } from "./icon-button.tsx";

type ChatHeaderProps = {
  name: string;
  /** "online", "last seen 09:12", "Reads Oʻzbekcha". */
  status: string;
  online?: boolean;
  photo?: string;
  onBack?: () => void;
  onVoiceCall?: () => void;
  onVideoCall?: () => void;
  /** false hides voice and video call (calls switched off). */
  calls?: boolean;
  /** Block, report: shown only when given. */
  onMore?: () => void;
};

/** Chat header: back, avatar, name and status, voice and video call (SPEC 4.5). */
export function ChatHeader({
  name,
  status,
  online = false,
  photo,
  onBack,
  onVoiceCall,
  onVideoCall,
  calls = true,
  onMore,
}: ChatHeaderProps) {
  return (
    <header className={styles.head}>
      <IconButton icon="back" label="Back" tone="plain" className={styles.back} onClick={onBack} />
      <Avatar name={name} size="sm" online={online} {...(photo ? { photo } : {})} />
      <div className={styles.who}>
        <h1 className={styles.name}>{name}</h1>
        <p className={styles.status}>{status}</p>
      </div>
      {calls && (
        <>
          <IconButton icon="phone" label="Voice call" tone="plain" onClick={onVoiceCall} />
          <IconButton icon="video" label="Video call" tone="plain" onClick={onVideoCall} />
        </>
      )}
      {onMore && <IconButton icon="more" label="More options" tone="plain" onClick={onMore} />}
    </header>
  );
}
