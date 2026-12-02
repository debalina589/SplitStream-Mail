import React from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import ForbiddenPage from '../pages/errors/ForbiddenPage';

export default function RoleRoute({ roles }) {
  const { user } = useAuth();
  return roles.includes(user?.role) ? <Outlet /> : <ForbiddenPage />;
}

