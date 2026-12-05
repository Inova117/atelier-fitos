import React from 'react';

interface Props {
  fallbackTitle?: string;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="panel" style={{ padding: 28, textAlign: 'center' }}>
          <div className="kicker" style={{ color: 'var(--strain-critical)' }}>
            {this.props.fallbackTitle || 'MODULE RECOVERY'}
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--ink-secondary)', margin: '8px 0 14px' }}>
            {this.state.message}
          </p>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => this.setState({ hasError: false, message: '' })}
          >
            Reload View
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
