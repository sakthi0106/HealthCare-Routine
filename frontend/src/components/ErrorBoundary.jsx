import { Component } from "react";

/**
 * Catches unexpected render/lifecycle errors so the user sees a recovery UI
 * instead of a blank white screen.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="main" style={{ paddingTop: "2rem" }}>
          <div className="card">
            <h2 className="card-title">Something went wrong</h2>
            <p className="muted">
              The page ran into an unexpected error while displaying your data.
            </p>
            <div className="alert alert-danger" role="alert">
              <p>{this.state.error.message || "Unexpected error"}</p>
            </div>
            <div className="btn-row">
              <button
                className="btn"
                onClick={() => window.location.reload()}
              >
                Reload page
              </button>
              <button
                className="btn btn-outline"
                onClick={() => {
                  localStorage.removeItem("fhc_token");
                  localStorage.removeItem("fhc_role");
                  window.location.href = "/";
                }}
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
