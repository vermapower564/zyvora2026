import { useAuthStore } from '../store/auth-store';
import { UserRole } from '../constants/roles';

export function useAuth() {
  const {
    user,
    token,
    isAuthenticated,
    workspace,
    authorizedWorkspaces,
    setUser,
    refreshSession,
    logout,
    switchRole,
  } = useAuthStore();

  const isCustomer = user?.role === UserRole.CUSTOMER;
  const isSeller = user?.role === UserRole.SELLER;
  const isAdmin = user?.role === UserRole.ADMIN || user?.role === 'SUPER_ADMIN';
  const isEmployee = user?.role === UserRole.EMPLOYEE || user?.role === UserRole.HR;

  return {
    user,
    token,
    isAuthenticated,
    workspace,
    authorizedWorkspaces,
    isCustomer,
    isSeller,
    isAdmin,
    isEmployee,
    setUser,
    refreshSession,
    logout,
    switchRole,
  };
}
