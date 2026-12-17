import { useState } from "react";
import { Bubble, MessageList } from "../../components/ui/bubble.tsx";
import { CallRow } from "../../components/ui/call-row.tsx";
import { ChatList, ChatRow } from "../../components/ui/chat-row.tsx";
import { Composer } from "../../components/ui/composer.tsx";
import { DateChip } from "../../components/ui/date-chip.tsx";
import { LanguageBar } from "../../components/ui/language-bar.tsx";
import styles from "./chat-section.module.css";

const UZ = "Oʻzbekcha";

function noop() {
  /* demo only */
}

function VoiceDemo() {
  const [playing, setPlaying] = useState(false);
  return (
    <Bubble
      side="theirs"
      first
      time="09:27"
      voice={{
        duration: "0:16",
        progress: 0.6,
        playing,
        onPlayToggle: () => {
          setPlaying(!playing);
        },
      }}
      text="Great, I'll wait!"
      original="Zoʻr, kutaman!"
      originalLanguage={UZ}
    />
  );
}

function LanguageBarDemo({ start }: { start: boolean }) {
  const [on, setOn] = useState(start);
  return (
    <LanguageBar
      writerLanguage="English"
      readerLanguage={UZ}
      translate={on}
      onTranslateChange={setOn}
      onPick={noop}
    />
  );
}

/** Chat rows, call rows, bubbles in every state, language bar and composer. */
export function ChatSection() {
  return (
    <section className={styles.section}>
      <h2>Chat</h2>

      <h3>Chat rows</h3>
      <ChatList label="Chats">
        <ChatRow
          name="Mexriniso"
          online
          last={{ kind: "text", text: "Shall we talk this evening?" }}
          time="09:25"
          unread={2}
          onClick={noop}
        />
        <ChatRow
          name="Dad"
          online
          last={{ kind: "photo" }}
          time="08:10"
          unread={1}
          onClick={noop}
        />
        <ChatRow
          name="Oydin opa"
          last={{ kind: "text", text: "Thank you, see you on Sunday!", own: true }}
          time="Yesterday"
          onClick={noop}
        />
        <ChatRow name="James" last={{ kind: "failed" }} time="Mon" onClick={noop} />
        <ChatRow
          name="Bobur aka"
          last={{ kind: "voice", duration: "0:16" }}
          time="Sun"
          unread={120}
          onClick={noop}
        />
      </ChatList>

      <h3>Call rows</h3>
      <ChatList label="Recent calls">
        <CallRow name="Mexriniso" direction="incoming" duration="24 min" onCallBack={noop} />
        <CallRow name="Dad" direction="missed" onCallBack={noop} />
        <CallRow
          name="Oydin opa"
          direction="outgoing"
          duration="8 min"
          media="video"
          onCallBack={noop}
        />
        <CallRow name="James" direction="no-answer" onCallBack={noop} />
      </ChatList>

      <h3>Bubbles: text, ticks, tap to hide the original</h3>
      <MessageList label="Messages with Mexriniso">
        <DateChip>Today</DateChip>
        <Bubble
          side="theirs"
          first
          time="09:25"
          text="Shall we talk this evening?"
          original="Bugun kechqurun gaplashamizmi?"
          originalLanguage={UZ}
        />
        <Bubble
          side="mine"
          first
          time="09:26"
          status="read"
          text="Yes, after dinner. Around eight?"
          original="Ha, kechki ovqatdan keyin. Soat sakkizlarda?"
          originalLanguage={UZ}
        />
        <Bubble
          side="mine"
          time="09:26"
          status="sent"
          text="I'll call you."
          original="Sizga qoʻngʻiroq qilaman."
          originalLanguage={UZ}
          defaultAltHidden
        />
        <Bubble side="mine" time="09:27" status="pending" text="Is Dad there too?" />
      </MessageList>

      <h3>Bubbles: translating, failed</h3>
      <MessageList label="Messages with Dad">
        <Bubble
          side="mine"
          first
          time="09:30"
          status="read"
          text="Did you get the photos?"
          original="Rasmlarni oldingmi?"
          originalLanguage={UZ}
        />
        <Bubble
          side="theirs"
          first
          time="09:31"
          translating
          original="Ha, juda chiroyli!"
          originalLanguage={UZ}
        />
        <Bubble
          side="mine"
          first
          time="09:32"
          status="failed"
          text="See you on Friday then."
          onRetry={noop}
        />
      </MessageList>

      <h3>Bubbles: voice note, photo, group author</h3>
      <MessageList label="Messages with family">
        <DateChip>Yesterday</DateChip>
        <VoiceDemo />
        <Bubble
          side="theirs"
          first
          time="10:02"
          author={{ name: "Oydin opa" }}
          photo={{ alt: "The garden in spring" }}
          text="Look at our garden!"
          original="Bogʻimizga qarang!"
          originalLanguage={UZ}
        />
        <Bubble side="mine" first time="10:05" status="read" photo={{ alt: "Birthday cake" }} />
      </MessageList>

      <h3>Language bar: on</h3>
      <LanguageBarDemo start />

      <h3>Language bar: off</h3>
      <LanguageBarDemo start={false} />

      <h3>Composer</h3>
      <div className={styles.frame}>
        <Composer writerLanguage="English" onSend={noop} onAttach={noop} onRecord={noop} />
      </div>
    </section>
  );
}
