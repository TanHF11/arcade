import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** 捕获渲染/懒加载失败，避免整页白屏。 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("app crashed", error, info);
  }

  render(): ReactNode {
    if (this.state.error !== null) {
      return (
        <main className="shell">
          <section className="detail">
            <h1>页面加载失败</h1>
            <p className="lede">
              可能是网络波动或缓存版本不一致。刷新通常可以恢复。
            </p>
            <div className="result__actions" style={{ marginLeft: 0 }}>
              <button
                type="button"
                className="primary"
                onClick={() => window.location.reload()}
              >
                刷新重试
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.hash = "#/";
                  window.location.reload();
                }}
              >
                回到游戏库
              </button>
            </div>
            <pre className="error-detail">{this.state.error.message}</pre>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
