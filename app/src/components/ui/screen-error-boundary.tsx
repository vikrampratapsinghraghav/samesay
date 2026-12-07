import { Component, type ReactNode } from "react";
import { Button } from "./button.tsx";
import { EmptyState } from "./empty-state.tsx";

type ScreenErrorBoundaryProps = {
  children: ReactNode;
  /** Leaves the broken screen (the app goes to Chats). */
  onRecover: () => void;
};

type ScreenErrorBoundaryState = { failed: boolean };

/**
 * Catches a screen that throws while rendering, so one broken hook shows a way out instead of a
 * blank page. React only offers this as a class component.
 */
export class ScreenErrorBoundary extends Component<
  ScreenErrorBoundaryProps,
  ScreenErrorBoundaryState
> {
  override state: ScreenErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ScreenErrorBoundaryState {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <EmptyState
        icon="warning"
        title="Something went wrong"
        text="This screen couldn't open. Go back to your chats and try again."
        action={<Button onClick={this.props.onRecover}>Go to chats</Button>}
      />
    );
  }
}
