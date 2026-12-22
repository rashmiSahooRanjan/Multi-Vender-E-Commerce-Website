import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  BarChart3,
  Box,
  FileText,
  LayoutDashboard,
  Package,
  PlusCircle,
  RotateCcw,
  Store,
  Truck,
  UserCircle2,
  Users,
  Wallet,
} from 'lucide-react';
import { MainLayout, PortalLayout } from './components/Layout';
import { RealtimeBridge } from './components/RealtimeBridge';
import { HomePage } from './pages/HomePage';
import { AuthPage } from './pages/AuthPage';
import { SearchPage } from './pages/SearchPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage, CheckoutPage } from './pages/CartCheckoutPages';
import { AIStudioPage } from './pages/AIStudioPage';
import { AIAssistantPage, ComparePage } from './pages/AIAssistantAndComparePages';
import {
  NotificationsPage,
  OrderDetailPage,
  OrdersPage,
  ProfilePage,
  SupportPage,
  WishlistPage,
} from './pages/OrdersAndAccountPages';
import { ProfilePreviewPage } from './pages/ProfilePreviewPage';
import {
  CommunityPage,
  GiftFinderPage,
  StoreDetailPage,
  StoresPage,
} from './pages/CommunityAndStorePages';
import {
  SellerCreateProductPage,
  SellerDashboardPage,
  SellerFinancePage,
  SellerOrdersPage,
  SellerProductDetailPage,
  SellerProductsPage,
  SellerReturnsPage,
} from './pages/SellerPortal';
import { DeliveryDashboardPage } from './pages/DeliveryPortal';
import {
  AdminCustomersPage,
  AdminDashboardPage,
  AdminDeliveryPage,
  AdminOrdersAndLogsPage,
  AdminSellersPage,
} from './pages/AdminPortal';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
});

const SELLER_LINKS = [
  { to: '/seller/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/seller/products', label: 'Products', icon: Box },
  { to: '/seller/products/create', label: 'Add with AI', icon: PlusCircle },
  { to: '/seller/orders', label: 'Orders', icon: Package },
  { to: '/seller/returns', label: 'Returns & Refunds', icon: RotateCcw },
  { to: '/seller/finance', label: 'Finance & Payouts', icon: Wallet },
  { to: '/seller/profile', label: 'Profile Preview', icon: UserCircle2 },
];

const DELIVERY_LINKS = [
  { to: '/delivery/dashboard', label: 'Jobs & Earnings', icon: Truck },
  { to: '/delivery/profile', label: 'Profile Preview', icon: UserCircle2 },
];

const ADMIN_LINKS = [
  { to: '/admin/dashboard', label: 'Executive Dashboard', icon: BarChart3 },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/sellers', label: 'Seller Approvals', icon: Store },
  { to: '/admin/delivery-partners', label: 'Delivery Partners', icon: Truck },
  { to: '/admin/orders', label: 'Orders & Audit Logs', icon: FileText },
  { to: '/admin/profile', label: 'Profile Preview', icon: UserCircle2 },
];

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RealtimeBridge />
      <BrowserRouter>
        <Routes>
          {/* Customer / Public Storefront */}
          <Route element={<MainLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/category/:slug" element={<SearchPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/stores" element={<StoresPage />} />
            <Route path="/store/:slug" element={<StoreDetailPage />} />
            <Route path="/ai-studio" element={<AIStudioPage />} />
            <Route path="/ai-assistant" element={<AIAssistantPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/orders/:id" element={<OrderDetailPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/preview" element={<ProfilePreviewPage backTo="/profile" />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/support" element={<SupportPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/gift-finder" element={<GiftFinderPage />} />
          </Route>

          {/* Seller Business Portal */}
          <Route
            path="/seller"
            element={
              <PortalLayout
                title="Seller Business Hub"
                subtitle="Manage catalog, AI listings, stock, multi-vendor suborders & settlements"
                accentLabel="Seller Portal"
                links={SELLER_LINKS}
              />
            }
          >
            <Route index element={<Navigate to="/seller/dashboard" replace />} />
            <Route path="dashboard" element={<SellerDashboardPage />} />
            <Route path="products" element={<SellerProductsPage />} />
            <Route path="products/create" element={<SellerCreateProductPage />} />
            <Route path="products/:id" element={<SellerProductDetailPage />} />
            <Route path="orders" element={<SellerOrdersPage />} />
            <Route path="returns" element={<SellerReturnsPage />} />
            <Route path="finance" element={<SellerFinancePage />} />
            <Route path="profile" element={<ProfilePreviewPage />} />
          </Route>

          {/* Delivery Partner Portal */}
          <Route
            path="/delivery"
            element={
              <PortalLayout
                title="Delivery Partner Console"
                subtitle="Mobile-first job queue, pickups, OTP verification & earnings"
                accentLabel="Delivery App"
                links={DELIVERY_LINKS}
              />
            }
          >
            <Route index element={<Navigate to="/delivery/dashboard" replace />} />
            <Route path="dashboard" element={<DeliveryDashboardPage />} />
            <Route path="profile" element={<ProfilePreviewPage />} />
          </Route>

          {/* Admin Control Center */}
          <Route
            path="/admin"
            element={
              <PortalLayout
                title="Admin Control Center"
                subtitle="Centralized marketplace governance, GMV, approvals & audit logs"
                accentLabel="Super Admin"
                links={ADMIN_LINKS}
              />
            }
          >
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="sellers" element={<AdminSellersPage />} />
            <Route path="delivery-partners" element={<AdminDeliveryPage />} />
            <Route path="orders" element={<AdminOrdersAndLogsPage />} />
            <Route path="profile" element={<ProfilePreviewPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
