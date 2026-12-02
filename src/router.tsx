import { createHashRouter, Navigate } from 'react-router';
import { SignInPage } from './features/auth/SignInPage';
import { RequirePatient } from './features/auth/RequirePatient';
import { GoShell } from './ui/GoShell';
import { HomePage } from './features/home/HomePage';
import { VisitsPage } from './features/visits/VisitsPage';
import { MePage } from './features/me/MePage';
import { RequestVisitPage } from './features/requests/RequestVisitPage';
import { ExercisesPage } from './features/exercises/ExercisesPage';
import { ProgressPage } from './features/progress/ProgressPage';
import { AccountPage } from './features/account/AccountPage';
import { InvoicePage } from './features/account/InvoicePage';

// Hash routes (#/visits) because GitHub Pages can't rewrite deep links to index.html.
export const router = createHashRouter([
  { path: '/sign-in', element: <SignInPage /> },
  {
    element: (
      <RequirePatient>
        <GoShell />
      </RequirePatient>
    ),
    children: [
      { path: '/', element: <HomePage /> },
      { path: 'exercises', element: <ExercisesPage /> },
      { path: 'progress', element: <ProgressPage /> },
      { path: 'visits', element: <VisitsPage /> },
      { path: 'me', element: <MePage /> },
      { path: 'account', element: <AccountPage /> },
      { path: 'account/:id', element: <InvoicePage /> },
      { path: 'request', element: <RequestVisitPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
