import * as React from 'react';
import { connect } from 'react-redux';
import { Link } from 'react-router-dom';
import { RootState } from '../store';

export interface HeaderViewProps {
  authenticated: boolean;
  userEmail: string | null;
}

export const HeaderView: React.SFC<HeaderViewProps> = ({ authenticated, userEmail }) => (
  <header className="site-header">
    <nav className="site-nav" aria-label="Main navigation">
      <Link to="/" className="brand-link">
        Full-Stack Auth
      </Link>
      {authenticated ? (
        <div className="nav-links">
          {userEmail ? <span className="user-badge">{userEmail}</span> : null}
          <Link to="/feature">Workspace</Link>
          <Link to="/signout">Sign Out</Link>
        </div>
      ) : (
        <div className="nav-links">
          <Link to="/signup">Sign Up</Link>
          <Link to="/signin">Sign In</Link>
        </div>
      )}
    </nav>
  </header>
);

function mapStateToProps(state: RootState): HeaderViewProps {
  return {
    authenticated: state.auth.authenticated,
    userEmail: state.auth.user ? state.auth.user.email : null
  };
}

export const Header = connect(mapStateToProps)(HeaderView);
