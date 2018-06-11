import * as React from 'react';
import { connect } from 'react-redux';
import { Redirect } from 'react-router-dom';
import { RootState } from '../store';

interface AuthGuardStateProps {
  authenticated: boolean;
}

export function requireAuth<P extends object>(
  ChildComponent: React.ComponentType<P>
): React.ComponentClass<P> {
  class AuthenticatedGuard extends React.Component<P & AuthGuardStateProps> {
    public render() {
      if (!this.props.authenticated) {
        return <Redirect to="/signin" />;
      }
      const { authenticated: _authenticated, ...rest } = this.props as AuthGuardStateProps &
        Record<string, any>;
      return <ChildComponent {...(rest as P)} />;
    }
  }

  function mapStateToProps(state: RootState): AuthGuardStateProps {
    return {
      authenticated: state.auth.authenticated
    };
  }

  return connect(mapStateToProps)(AuthenticatedGuard as any) as any as React.ComponentClass<P>;
}

export default requireAuth;
