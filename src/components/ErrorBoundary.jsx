import { Component } from 'react';
import { RefreshCw } from 'lucide-react';

const isDev = import.meta.env.DEV;

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary page">
          <p className="eyebrow">OOPS</p>
          <h1>Something went wrong</h1>
          <p className="intro">
            We hit a snag loading this page. It might be a temporary glitch or a bug we need to fix.
          </p>
          {isDev && (
            <details style={{ marginTop: '24px', color: '#aaa5a0', fontSize: '13px', maxWidth: '600px' }}>
              <summary style={{ cursor: 'pointer', marginBottom: '8px' }}>Error details (dev only)</summary>
              <pre style={{ overflow: 'auto', background: '#151519', padding: '16px', borderRadius: '4px', textAlign: 'left' }}>
                {this.state.error?.toString()}
                {this.state.error?.stack && `\n\n${this.state.error.stack}`}
              </pre>
            </details>
          )}
          <button className="primary" onClick={this.handleReload}>
            <RefreshCw size={17} /> Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;