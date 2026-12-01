import { Alert } from "../components/ui/alert.tsx";
import { Button } from "../components/ui/button.tsx";
import { Sheet } from "../components/ui/sheet.tsx";
import { Icon, type IconName } from "../design/icon.tsx";
import { ChatScreen } from "./chat-screen.tsx";
import styles from "./attach-sheet.module.css";

export type PermissionDenied = "photo" | "camera";

const TILES: { icon: IconName; label: string }[] = [
  { icon: "image", label: "Photo" },
  { icon: "camera", label: "Camera" },
  { icon: "file", label: "File" },
  { icon: "contact", label: "Contact" },
];

const DENIED: Record<PermissionDenied, string> = {
  photo: "Samesay can't open your photos. Allow access in Settings, then try again.",
  camera: "Samesay can't open your camera. Allow access in Settings, then try again.",
};

type AttachSheetProps = {
  onClose: () => void;
  /** Shows what was refused and how to allow it. */
  permissionDenied?: PermissionDenied | undefined;
};

/** Attach sheet (SPEC 4.16): Photo, Camera, File, Contact, then Cancel. */
export function AttachSheet({ onClose, permissionDenied }: AttachSheetProps) {
  return (
    <Sheet title="Send" onClose={onClose}>
      {permissionDenied && <Alert kind="error">{DENIED[permissionDenied]}</Alert>}
      <div className={styles.grid}>
        {TILES.map(({ icon, label }) => (
          <button key={label} type="button" className={styles.item}>
            <span className={styles.tile}>
              <Icon name={icon} weight="duotone" size={28} />
            </span>
            {label}
          </button>
        ))}
      </div>
      <Button variant="quiet" block onClick={onClose}>
        Cancel
      </Button>
    </Sheet>
  );
}

export const ATTACH_STATES = ["default", "permission-denied"] as const;
export type AttachState = (typeof ATTACH_STATES)[number];

/** The chat with the attach sheet open, for the screen gallery. */
export function AttachScreen({ state = "default" }: { state?: AttachState }) {
  return (
    <ChatScreen attachOpen permissionDenied={state === "permission-denied" ? "photo" : undefined} />
  );
}
