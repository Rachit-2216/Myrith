import { Component } from "react";
import type { ReactNode } from "react";
import { Mark } from "./Mark";

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <main className="recovery-screen">
          <div className="recovery-content">
            <div className="brand">
              <Mark />
              <span>MYRITH</span>
            </div>
            <p className="eyebrow">Desktop recovery</p>
            <h1>Let’s get you back.</h1>
            <p>
              MYRITH could not display your workspace. Try opening it again.
            </p>
            <button
              className="button button-primary"
              onClick={() => this.setState({ failed: false })}
            >
              Try again
            </button>
            <p className="recovery-footnote">
              If this continues, close and reopen the desktop app.
            </p>
          </div>
        </main>
      );
    return this.props.children;
  }
}
