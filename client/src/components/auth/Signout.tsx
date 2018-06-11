import * as React from 'react';
import { connect } from 'react-redux';
import { Link } from 'react-router-dom';
import { AppDispatch, signout } from '../../store';

export interface SignoutViewProps {
  onSignout: () => void;
}

export class SignoutView extends React.Component<SignoutViewProps> {
  public componentDidMount() {
    this.props.onSignout();
  }

  public render() {
    return (
      <section className="card">
        <h1>Signed Out</h1>
        <p>Your local session token has been cleared.</p>
        <div className="action-links">
          <Link to="/signin">Sign in again</Link>
          <Link to="/">Return home</Link>
        </div>
      </section>
    );
  }
}

function mapDispatchToProps(dispatch: AppDispatch): SignoutViewProps {
  return {
    onSignout: () => {
      dispatch(signout());
    }
  };
}

export const Signout = connect(null, mapDispatchToProps)(SignoutView);
