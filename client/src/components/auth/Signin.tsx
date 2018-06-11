import * as React from 'react';
import { connect } from 'react-redux';
import { Link, Redirect, RouteComponentProps } from 'react-router-dom';
import { Credentials } from '../../models/auth';
import { AppDispatch, clearAuthError, RootState, signin } from '../../store';

interface SigninStateProps {
  authenticated: boolean;
  loading: boolean;
  errorMessage: string | null;
}

interface SigninDispatchProps {
  onSignin: (credentials: Credentials, onSuccess?: () => void) => Promise<boolean>;
  onClearError: () => void;
}

export type SigninViewProps = SigninStateProps &
  SigninDispatchProps &
  Partial<RouteComponentProps<{}>>;

interface SigninFormState {
  email: string;
  password: string;
}

export class SigninView extends React.Component<SigninViewProps, SigninFormState> {
  public state: SigninFormState = {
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
    this.props.onSignin({ email, password }, () => {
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
        <h1>Sign In</h1>
        <p>Enter your account credentials to continue.</p>
        <form onSubmit={this.handleSubmit} noValidate>
          <div className="form-field">
            <label htmlFor="signin-email">Email address</label>
            <input
              id="signin-email"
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
            <label htmlFor="signin-password">Password</label>
            <input
              id="signin-password"
              name="password"
              type="password"
              autoComplete="current-password"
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
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
        <div className="action-links">
          <Link to="/signup">Need an account? Sign up</Link>
        </div>
      </section>
    );
  }
}

function mapStateToProps(state: RootState): SigninStateProps {
  return {
    authenticated: state.auth.authenticated,
    loading: state.auth.loading,
    errorMessage: state.auth.errorMessage
  };
}

function mapDispatchToProps(dispatch: AppDispatch): SigninDispatchProps {
  return {
    onSignin: (credentials, onSuccess) => dispatch(signin(credentials, onSuccess)),
    onClearError: () => {
      dispatch(clearAuthError());
    }
  };
}

export const Signin = connect(mapStateToProps, mapDispatchToProps)(SigninView);
