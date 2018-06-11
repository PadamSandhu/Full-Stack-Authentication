import * as React from 'react';
import { connect } from 'react-redux';
import { AuthUser } from '../models/auth';
import { AppDispatch, fetchCurrentUser, RootState } from '../store';
import { requireAuth } from './requireAuth';

export interface FeatureViewProps {
  user: AuthUser | null;
  onLoadCurrentUser: () => Promise<boolean>;
}

export class FeatureView extends React.Component<FeatureViewProps> {
  public componentDidMount() {
    if (!this.props.user) {
      this.props.onLoadCurrentUser();
    }
  }

  public render() {
    const { user } = this.props;
    return (
      <section className="card">
        <h1>Protected Workspace</h1>
        <p>Your JWT session is active and verified for protected API routes.</p>
        {user ? (
          <dl>
            <dt>Account Email</dt>
            <dd>{user.email}</dd>
            <dt>Account ID</dt>
            <dd>{user.id}</dd>
          </dl>
        ) : (
          <p>Loading profile details...</p>
        )}
      </section>
    );
  }
}

function mapStateToProps(state: RootState) {
  return {
    user: state.auth.user
  };
}

function mapDispatchToProps(dispatch: AppDispatch) {
  return {
    onLoadCurrentUser: () => dispatch(fetchCurrentUser())
  };
}

export const Feature = requireAuth(connect(mapStateToProps, mapDispatchToProps)(FeatureView));
