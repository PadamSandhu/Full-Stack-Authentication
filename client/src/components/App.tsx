import * as React from 'react';
import { Redirect, Route, Switch } from 'react-router-dom';
import { Signin } from './auth/Signin';
import { Signout } from './auth/Signout';
import { Signup } from './auth/Signup';
import { Feature } from './Feature';
import { Header } from './Header';
import { Welcome } from './Welcome';

export const App: React.SFC = () => (
  <div>
    <Header />
    <main className="main-container">
      <Switch>
        <Route path="/" exact={true} component={Welcome} />
        <Route path="/signup" component={Signup} />
        <Route path="/signin" component={Signin} />
        <Route path="/feature" component={Feature} />
        <Route path="/signout" component={Signout} />
        <Redirect to="/" />
      </Switch>
    </main>
  </div>
);
