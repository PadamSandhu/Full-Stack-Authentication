import * as React from 'react';
import { connect } from 'react-redux';
import { Link, Redirect, RouteComponentProps } from 'react-router-dom';
import { Credentials } from '../../models/auth';
import { AppDispatch, clearAuthError, RootState, signup } from '../../store';

interface SignupStateProps {
  authenticated: boolean;
  loading: boolean;
  errorMessage: string | null;
}

interface SignupDispatchProps {
  onSignup: (credentials: Credentials, onSuccess?: () => void) => Promise<boolean>;
  onClearError: () => void;
}

export type SignupViewProps = SignupStateProps &
  SignupDispatchProps &
  Partial<RouteComponentProps<{}>>;

interface SignupFormState {
  email: string;
  password: string;
}

export class SignupView extends React.Component<SignupViewProps, SignupFormState> {
  public state: SignupFormState = {
    email: '',
    password: ''
  };

  public componentDidMount() {
    this.props.onClearError();
  }

  public handleEmailChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    this.setState({ email: event.target.value });
  };

  public handlePasswordChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    this.setState({ password: event.target.value });
  };

  public handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { email, password } = this.state;
    this.props.onSignup({ email, password }, () => {
      if (this.props.history) {
        this.props.history.push('/feature');
      }
    });
  };

  public render() {
    if (this.props.authenticated) {
      return <Redirect to="/feature" />;
    }

    const { errorMessage, loading } = this.props;
    return (
      <section className="card">
        <h1>Create Account</h1>
        <p>Use an email address and a password of at least 8 characters.</p>
        <form onSubmit={this.handleSubmit} noValidate>
          <div className="form-field">
            <label htmlFor="signup-email">Email address</label>
            <input
              id="signup-email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              required
              value={this.state.email}
              onChange={this.handleEmailChange}
            />
          </div>

          <div className="form-field">
            <label htmlFor="signup-password">Password</label>
            <input
              id="signup-password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={this.state.password}
              onChange={this.handlePasswordChange}
            />
          </div>

          {errorMessage ? (
            <div className="form-error" role="alert">
              {errorMessage}
            </div>
          ) : null}

          <button type="submit" className="primary-btn" disabled={loading}>
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <div className="action-links">
          <Link to="/signin">Already registered? Sign in</Link>
        </div>
      </section>
    );
  }
}

function mapStateToProps(state: RootState): SignupStateProps {
  return {
    authenticated: state.auth.authenticated,
    loading: state.auth.loading,
    errorMessage: state.auth.errorMessage
  };
}

function mapDispatchToProps(dispatch: AppDispatch): SignupDispatchProps {
  return {
    onSignup: (credentials, onSuccess) => dispatch(signup(credentials, onSuccess)),
    onClearError: () => {
      dispatch(clearAuthError());
    }
  };
}

export const Signup = connect(mapStateToProps, mapDispatchToProps)(SignupView);
