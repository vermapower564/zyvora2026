'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag,
  Search,
  User,
  Menu,
  X,
  Shield,
  Store,
  ArrowLeft,
  ArrowRight,
  LogOut,
} from 'lucide-react';
import { ZyvoraLogo } from '../branding/zyvora-logo';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../hooks/useCart';
import { useUIStore } from '../../store/ui-store';
import { UserRole } from '../../constants/roles';

export const Header: React.FC = () => {
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    workspace,
    authorizedWorkspaces,
    isSeller,
    isAdmin,
    refreshSession,
    logout,
    switchRole,
  } = useAuth();
  const { itemCount } = useCart();
  const {
    toggleCartDrawer,
    isMobileMenuOpen,
    openMobileMenu,
    closeMobileMenu,
    addToast,
  } = useUIStore();
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      closeMobileMenu();
    }
  };

  const handleWorkspaceSwitch = async (targetRole: UserRole | string, targetPath: string) => {
    const ok = await switchRole(targetRole);
    if (!ok) {
      addToast('You are not authorized for that workspace.', 'error');
      return;
    }
    router.push(targetPath);
    closeMobileMenu();
  };

  const handleLogout = async () => {
    await logout();
    addToast('Signed out securely.', 'info');
    router.push('/');
    closeMobileMenu();
  };

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-white/80 dark:bg-zinc-950/80 border-b border-zinc-200/80 dark:border-zinc-800/80 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-4">
          {/* Back & Forward Controls + Brand Logo */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1 bg-zinc-100 dark:bg-zinc-900 p-1 rounded-xl border border-zinc-200 dark:border-zinc-800">
              <button
                onClick={() => window.history.back()}
                className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                title="Go Back"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => window.history.forward()}
                className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                title="Go Forward"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <ZyvoraLogo theme="dark" variant="full" />
          </div>

          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="hidden md:flex flex-1 max-w-md relative">
            <input
              type="text"
              placeholder="Search products, brands, luxury items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 rounded-full text-sm bg-zinc-100 dark:bg-zinc-900 border border-transparent focus:border-zinc-300 dark:focus:border-zinc-700 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none transition-all"
            />
            <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2" />
          </form>

          {/* Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-zinc-600 dark:text-zinc-300">
            <Link href="/products" className="hover:text-zinc-900 dark:hover:text-white transition-colors">
              Products
            </Link>
            <Link href="/categories" className="hover:text-zinc-900 dark:hover:text-white transition-colors">
              Categories
            </Link>
            <Link
              href={isSeller || isAdmin ? '/seller/dashboard' : '/seller/login'}
              className="flex items-center gap-1.5 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              <Store className="w-4 h-4" />
              Seller Portal
            </Link>
            {isAdmin && (
              <Link href="/admin/dashboard" className="flex items-center gap-1.5 hover:text-zinc-900 dark:hover:text-white transition-colors">
                <Shield className="w-4 h-4 text-amber-500" />
                Admin
              </Link>
            )}
          </nav>

          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            {/* Authorized Role Workspace Switcher */}
            {isAuthenticated && authorizedWorkspaces.length > 1 && (
              <div className="hidden xl:flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 rounded-full text-xs font-semibold text-zinc-600 dark:text-zinc-300 border border-zinc-200/80 dark:border-zinc-800">
                {authorizedWorkspaces.includes('CUSTOMER') && (
                  <button
                    onClick={() => handleWorkspaceSwitch(UserRole.CUSTOMER, '/customer/account')}
                    className={`px-3 py-1 rounded-full transition-all ${
                      workspace === UserRole.CUSTOMER
                        ? 'bg-amber-400 text-zinc-950 font-bold shadow-sm'
                        : 'hover:text-white'
                    }`}
                  >
                    Customer
                  </button>
                )}
                {authorizedWorkspaces.includes('SELLER') && (
                  <button
                    onClick={() => handleWorkspaceSwitch(UserRole.SELLER, '/seller/dashboard')}
                    className={`px-3 py-1 rounded-full transition-all ${
                      workspace === UserRole.SELLER
                        ? 'bg-amber-400 text-zinc-950 font-bold shadow-sm'
                        : 'hover:text-white'
                    }`}
                  >
                    Seller
                  </button>
                )}
                {authorizedWorkspaces.includes('ADMIN') && (
                  <button
                    onClick={() => handleWorkspaceSwitch(UserRole.ADMIN, '/admin/dashboard')}
                    className={`px-3 py-1 rounded-full transition-all ${
                      workspace === UserRole.ADMIN
                        ? 'bg-amber-400 text-zinc-950 font-bold shadow-sm'
                        : 'hover:text-white'
                    }`}
                  >
                    Admin
                  </button>
                )}
              </div>
            )}

            {/* Account Icon / Guest Auth Links */}
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link
                  href={isAdmin ? '/admin/dashboard' : isSeller ? '/seller/dashboard' : '/customer/account'}
                  className="flex items-center gap-2 p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
                  title={user?.name}
                >
                  {user?.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-8 h-8 rounded-full object-cover border border-amber-400"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-amber-400 text-zinc-950 flex items-center justify-center font-black text-xs">
                      {user?.name?.charAt(0) || 'U'}
                    </div>
                  )}
                </Link>
                <button
                  onClick={handleLogout}
                  className="hidden sm:flex p-2 rounded-full text-zinc-400 hover:text-rose-400 hover:bg-zinc-900 transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/customer/login"
                  className="px-3 py-1.5 rounded-full text-xs font-bold text-zinc-200 hover:text-white hover:bg-zinc-900 transition-colors flex items-center gap-1.5"
                >
                  <User className="w-4 h-4" />
                  <span className="hidden sm:inline">Sign In</span>
                </Link>
                <Link
                  href="/customer/register"
                  className="hidden sm:inline-flex px-3.5 py-1.5 rounded-full text-xs font-bold bg-amber-400 text-zinc-950 hover:bg-amber-300 transition-colors"
                >
                  Register
                </Link>
              </div>
            )}

            {/* Cart Button */}
            <button
              onClick={toggleCartDrawer}
              className="relative p-2.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 transition-opacity"
              aria-label="Open Cart"
            >
              <ShoppingBag className="w-5 h-5" />
              {itemCount > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 text-white text-[11px] font-black flex items-center justify-center border-2 border-white dark:border-zinc-950">
                  {itemCount}
                </span>
              )}
            </button>

            {/* Mobile Menu Toggle */}
            <button
              onClick={() => (isMobileMenuOpen ? closeMobileMenu() : openMobileMenu())}
              className="lg:hidden p-2 rounded-xl text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              aria-label="Toggle Menu"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-zinc-800 bg-zinc-950 px-4 py-4 space-y-4">
          <form onSubmit={handleSearchSubmit} className="relative">
            <input
              type="text"
              placeholder="Search products, brands..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm bg-zinc-900 border border-zinc-800 text-white placeholder-zinc-400 focus:outline-none"
            />
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          </form>

          <nav className="flex flex-col gap-2 text-sm font-semibold text-zinc-300">
            <Link href="/products" onClick={closeMobileMenu} className="p-2 rounded-lg hover:bg-zinc-900">
              Products
            </Link>
            <Link href="/categories" onClick={closeMobileMenu} className="p-2 rounded-lg hover:bg-zinc-900">
              Categories
            </Link>
            <Link href="/seller/login" onClick={closeMobileMenu} className="p-2 rounded-lg hover:bg-zinc-900">
              Seller Portal
            </Link>
            <Link href="/contact" onClick={closeMobileMenu} className="p-2 rounded-lg hover:bg-zinc-900">
              Contact Us
            </Link>
            {!isAuthenticated ? (
              <div className="flex gap-2 pt-2 border-t border-zinc-800">
                <Link
                  href="/customer/login"
                  onClick={closeMobileMenu}
                  className="flex-1 text-center py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-white"
                >
                  Sign In
                </Link>
                <Link
                  href="/customer/register"
                  onClick={closeMobileMenu}
                  className="flex-1 text-center py-2 rounded-xl bg-amber-400 text-zinc-950 font-bold"
                >
                  Register
                </Link>
              </div>
            ) : (
              <button
                onClick={handleLogout}
                className="text-left p-2 rounded-lg text-rose-400 hover:bg-zinc-900"
              >
                Sign Out ({user?.name})
              </button>
            )}
          </nav>
        </div>
      )}
    </header>
  );
};
