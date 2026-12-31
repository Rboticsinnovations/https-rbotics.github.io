import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import './index.css';
import { lazy, Suspense, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import About from './components/About';
import CartPage from './components/CartPage';
import ChatWidget from './components/ChatWidget';
import Contact from './components/Contact';
import Footer from './components/Footer';
import Header from './components/Header';
import Hero from './components/Hero';
import HomeShop from './components/HomeShop';
import LoginPage from './components/LoginPage';
import OfferStrip from './components/OfferStrip';
import OrderDetail from './components/OrderDetail';
import OrdersPage from './components/OrdersPage';
import ProductDetail from './components/ProductDetail';
import Products from './components/Products';
import { BackToTopButton, ScrollManager } from './components/ScrollManager';
import Services from './components/Services';
import { EmptyState } from './components/ui';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ShopProvider } from './context/ShopContext';
import { PUBLIC_PAGES } from './data/servicesData';
import { usePageMeta } from './hooks/usePageMeta';

const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard')); // customers never download it

function PublicMeta({ path }: { path: string }) {
  const meta = PUBLIC_PAGES.find(p => p.path === path)!;
  usePageMeta(meta.title, meta.description, path);
  return null;
}

function AppContent() {
  const { isLoggedIn, isStaff } = useAuth();
  const [showLogin, setShowLogin] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const requestLogin = () => setShowLogin(true);

  const signInFirst = (
    <div className="page"><div className="container-xl"><div className="panel">
      <EmptyState icon="fa-lock" title="Please sign in to see this page">
        <button type="button" className="btn btn-primary mt-3" onClick={requestLogin}>Sign in</button>
      </EmptyState>
    </div></div></div>
  );

  const login = showLogin && !isLoggedIn && <LoginPage onClose={() => setShowLogin(false)} onSuccess={() => setShowLogin(false)} />;

  if (pathname.startsWith('/admin') && isStaff) {
    return (
      <Suspense fallback={<p className="p-5 muted">Loading dashboard…</p>}>
        <AdminDashboard onExit={() => navigate('/')} />
      </Suspense>
    );
  }

  return (
    <div className="d-flex flex-column min-vh-100">
      <ScrollManager />
      <Header onLoginClick={requestLogin} />
      <main className="flex-grow-1">
        <Routes>
          <Route path="/" element={<><PublicMeta path="/" /><OfferStrip /><Hero /><HomeShop /><Services /><About /><Contact /></>} />
          <Route path="/products" element={<><PublicMeta path="/products" /><Products /></>} />
          <Route path="/products/:sku" element={<ProductDetail />} />
          <Route path="/cart" element={<CartPage onRequestLogin={requestLogin} />} />
          <Route path="/orders" element={isLoggedIn ? <OrdersPage /> : signInFirst} />
          <Route path="/orders/:id" element={isLoggedIn ? <OrderDetail /> : signInFirst} />
          <Route path="/admin" element={isLoggedIn ? <Navigate to="/" replace /> : signInFirst} />
          {/* Unknown URLs go to the home page */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <BackToTopButton />
      <ChatWidget onRequestLogin={requestLogin} />
      {login}
    </div>
  );
}

function App() {
  return (
    <Router>
      {/* Respect the OS "reduce motion" setting for every framer-motion animation */}
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <ShopProvider>
            <AppContent />
          </ShopProvider>
        </AuthProvider>
      </MotionConfig>
    </Router>
  );
}

export default App;
