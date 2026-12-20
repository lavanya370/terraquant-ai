import { AuthProvider } from './hooks/useAuth.jsx';
import { LocationProvider } from './hooks/useLocation.jsx';
import { WorkspaceDataProvider } from './hooks/useWorkspaceData.jsx';
import AppRoutes from './routes/AppRoutes.jsx';

export default function App() {
  return (
    <AuthProvider>
      <LocationProvider>
        <WorkspaceDataProvider>
          <AppRoutes />
        </WorkspaceDataProvider>
      </LocationProvider>
    </AuthProvider>
  );
}
