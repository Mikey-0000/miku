import { Component, type ReactNode } from 'react';

interface Props {
  label: string;
  children?: ReactNode;
}

/** Keeps one crashing app from taking down the whole desktop. */
export class ErrorBoundary extends Component<Props, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  componentDidCatch(e: unknown) {
    console.error(`[MIKU OS] ${this.props.label} crashed`, e);
  }
  render() {
    if (this.state.error)
      return (
        <div style={{ padding: 16 }} role="alert">
          <b style={{ color: 'var(--danger)' }}>{this.props.label} has stopped responding.</b>
          <p className="dim">{this.state.error}</p>
          <button className="btn" onClick={() => this.setState({ error: null })}>Restart app</button>
        </div>
      );
    return this.props.children;
  }
}
