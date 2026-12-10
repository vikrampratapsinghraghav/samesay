import { Component, type ErrorInfo, type ReactNode } from "react";
import { Screen, ScreenError } from "../ui/index.ts";
import { logger } from "./logger.ts";

type State = { failed: boolean };

/** Catches a screen that crashed: logs it (no user data) and offers Try again instead of a blank app. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    logger.error("screen crashed", {
      name: error.name,
      stack: info.componentStack?.slice(0, 200),
    });
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Screen>
        <ScreenError
          message="Something went wrong on this screen."
          onRetry={() => {
            this.setState({ failed: false });
          }}
        />
      </Screen>
    );
  }
}
