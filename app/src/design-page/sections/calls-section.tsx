import { AppTile, AppTiles } from "../../components/ui/app-tile.tsx";
import { AnswerButtons, CallButton, CallControls } from "../../components/ui/call-controls.tsx";
import { Caption } from "../../components/ui/caption.tsx";
import { HeroDemo } from "../../components/ui/hero-demo.tsx";
import { Logo } from "../../components/ui/logo.tsx";
import styles from "./calls-section.module.css";

const noop = () => undefined;

/** Call screens (SPEC 4.19) and welcome parts (SPEC 4.20). */
export function CallsSection() {
  return (
    <section className={styles.section}>
      <h2>Calls and welcome</h2>

      <h3>Call buttons</h3>
      <div className={styles.call}>
        <div className={styles.row}>
          <CallButton icon="mic" label="Mute" active={false} />
          <CallButton icon="captions" label="Captions" active />
          <CallButton icon="end" label="End call" tone="end" />
          <CallButton icon="phone" label="Accept" tone="accept" />
          <CallButton icon="end" label="Decline" tone="end" size="lg" />
          <CallButton icon="video" label="Accept video call" tone="accept" size="lg" />
        </div>
      </div>

      <h3>Video call controls</h3>
      <div className={styles.call}>
        <CallControls>
          <CallButton icon="mic" label="Mute" active={false} />
          <CallButton icon="video" label="Camera off" active={false} />
          <CallButton icon="captions" label="Captions" active />
          <CallButton icon="flip" label="Flip camera" />
          <CallButton icon="end" label="End call" tone="end" />
        </CallControls>
      </div>

      <h3>Voice call controls</h3>
      <div className={styles.call}>
        <CallControls>
          <CallButton icon="mic" label="Mute" active={false} />
          <CallButton icon="volume" label="Speaker" active />
          <CallButton icon="translate" label="Translation" active={false} />
          <CallButton icon="end" label="End call" tone="end" />
        </CallControls>
      </div>

      <h3>Incoming call: video and voice</h3>
      <div className={styles.call}>
        <div className={styles.stack}>
          <AnswerButtons kind="video" onDecline={noop} onAccept={noop} />
          <AnswerButtons kind="voice" onDecline={noop} onAccept={noop} />
        </div>
      </div>

      <h3>Captions: over video and on a voice call</h3>
      <div className={styles.call}>
        <div className={styles.stack}>
          <Caption
            speaker="Mexriniso"
            text="How are the children? Is everyone well?"
            original="Bolalar qalay? Hammasi yaxshimi?"
            originalLang="uz"
          />
          <Caption
            speaker="You"
            text="We'll come in March, inshallah."
            original="Martda kelamiz, inshaalloh."
            originalLang="uz"
            tone="light"
          />
          <Caption
            speaker="Oydin opa"
            text="Dad said the doctor called this morning and everything looks fine, but he still wants to talk to you tonight after dinner if you have time."
            original="Dadam aytdi, shifokor bugun ertalab qoʻngʻiroq qildi va hammasi yaxshi, lekin u bugun kechqurun kechki ovqatdan keyin vaqtingiz boʻlsa siz bilan gaplashmoqchi."
            originalLang="uz"
          />
        </div>
      </div>

      <h3>Logo</h3>
      <Logo />

      <h3>Hero demo (English reader)</h3>
      <HeroDemo />

      <h3>Hero demo (Russian reader)</h3>
      <HeroDemo
        translated="Привет! Как дела?"
        translatedNote="Переведено с узбекского"
        reply="Отлично, спасибо!"
        replyNote="Отправлено на узбекском"
        label="Сообщение на узбекском превращается в русское, и ответ уходит обратно"
      />

      <h3>App tiles</h3>
      <AppTiles>
        <AppTile feature="chat" label="Chat" />
        <AppTile feature="call" label="Call" />
        <AppTile feature="voice" label="Your voice" />
        <AppTile feature="translate" label="Translate" />
      </AppTiles>
    </section>
  );
}
