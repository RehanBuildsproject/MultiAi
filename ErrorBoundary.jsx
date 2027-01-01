import React from 'react';

/** Catches render errors so one bad message/provider payload can't white-screen the whole app. */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('MultiAi render error:', error, info);
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm" role="alert">
          <p className="font-medium text-red-300 mb-1">Something went wrong displaying this content.</p>
          <p className="text-xs text-muted break-words mb-2">{this.state.error.message}</p>
          <button onClick={this.reset} className="rounded-lg bg-cardHover px-3 py-1.5 text-xs min-h-[36px]">
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
