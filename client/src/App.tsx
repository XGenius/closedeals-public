import { Switch, Route, Redirect } from "wouter";
import { Toaster } from "./components/ui/toaster";
import ProtectedRoute from "./components/ProtectedRoute";
import MinimalLayout from "./components/MinimalLayout";

// Public pages
import Landing from "./pages/Landing";
import SignIn from "./pages/SignIn";
import SignUp from "./pages/SignUp";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import AuthCallback from "./pages/AuthCallback";
import AuthStart from "./pages/AuthStart";
import Integrations from "./pages/integrations/Integrations";
import IntegrationDetail from "./pages/integrations/IntegrationDetail";
import NotFound from "./pages/not-found";

// App pages (minimal v3)
import McpConnection from "./pages/app/McpConnection";
import AppSettings from "./pages/app/AppSettings";


function AppRoute({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
        <MinimalLayout>{children}</MinimalLayout>
    </ProtectedRoute>
  );
}

function App() {
  return (
    <>
      <Switch>
        {/* Public routes */}
        <Route path="/" component={Landing} />
        <Route path="/landing" component={Landing} />
        <Route path="/signin" component={SignIn} />
        <Route path="/signup" component={SignUp} />
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/reset-password" component={ResetPassword} />
        <Route path="/auth/start" component={AuthStart} />
        <Route path="/auth/callback" component={AuthCallback} />
        <Route path="/integrations" component={Integrations} />
        <Route path="/integrations/:slug" component={IntegrationDetail} />

        {/* App routes (protected, wrapped in MinimalLayout) */}
        <Route path="/settings">
          <AppRoute><AppSettings /></AppRoute>
        </Route>
        <Route path="/settings/:tab">
          <AppRoute><AppSettings /></AppRoute>
        </Route>
        <Route path="/connectors">
          <AppRoute><McpConnection /></AppRoute>
        </Route>
        {/* Old paths, kept so existing links and emails keep working */}
        <Route path="/claude">
          <Redirect to="/connectors" replace />
        </Route>
        <Route path="/cowork">
          <Redirect to="/connectors" replace />
        </Route>
        {/* Legacy redirect */}
        <Route path="/mcp">
          <AppRoute><McpConnection /></AppRoute>
        </Route>

        {/* Default app route -> settings */}
        <Route path="/app">
          <AppRoute><AppSettings /></AppRoute>
        </Route>

        {/* 404 */}
        <Route component={NotFound} />
      </Switch>
      <Toaster />
    </>
  );
}

export default App;
