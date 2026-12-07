import { Component, type ReactNode } from "react";
import { Button } from "./ui/button.tsx";
import { EmptyState } from "./ui/empty-state.tsx";

type Props = { children: ReactNode };
type State = { crashed: boolean };

/** Catches a crashing screen so the app shows what happened instead of a blank page. */
export class ScreenError extends Component<Props, State> {
  override state: State = { crashed: false };

  static getDerivedStateFromError(): State {
    return { crashed: true };
  }

  override componentDidCatch(error: unknown) {
    // Only the error itself: screens never put names, numbers or message text in errors.
    console.error("Screen crashed", error);
  }

  private readonly retry = () => {
    this.setState({ crashed: false });
  };

  override render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <EmptyState
        icon="warning"
        title="Something went wrong"
        text="This screen stopped working. Try again, or go back and open it once more."
        action={<Button onClick={this.retry}>Try again</Button>}
      />
    );
  }
}
