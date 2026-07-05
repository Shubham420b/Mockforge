import { Route, Routes } from 'react-router';

import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthPage } from './pages/AuthPage';
import { MockDetailPage } from './pages/MockDetailPage';
import { MocksListPage } from './pages/MocksListPage';
import { NewMockPage } from './pages/NewMockPage';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<MocksListPage />} />
          <Route path="/mocks/new" element={<NewMockPage />} />
          <Route path="/mocks/:id" element={<MockDetailPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
