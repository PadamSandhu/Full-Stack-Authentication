import * as React from 'react';
import { connect } from 'react-redux';
import { Link } from 'react-router-dom';
import { RootState } from '../store';

export interface WelcomeViewProps {
  authenticated: boolean;
}

export const WelcomeView: React.SFC<WelcomeViewProps> = ({ authenticated }) => (
  <section className="card">
    <h1>Token Authentication</h1>
    <p>
      Stateless JWT session management backed by Express, Passport, and Redux state persistence.
    </p>
    {authenticated ? (
      <div className="action-links">
        <Link to="/feature">Open Protected Workspace</Link>
        <Link to="/signout">Sign Out</Link>
      </div>
    ) : (
      <div className="action-links">
        <Link to="/signup">Create Account</Link>
        <Link to="/signin">Sign In</Link>
      </div>
    )}
  </section>
);

function mapStateToProps(state: RootState): WelcomeViewProps {
  return {
    authenticated: state.auth.authenticated
  };
}

export const Welcome = connect(mapStateToProps)(WelcomeView);
