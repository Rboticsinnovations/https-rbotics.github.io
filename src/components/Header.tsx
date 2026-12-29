import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import logo from '../assets/rbotics-logo-removebg.png';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/useShop';
import { ALLOWED_CATEGORIES } from '../data/productsData';
import HeaderSearch from './HeaderSearch';

const Header: React.FC<{ onLoginClick: () => void }> = ({ onLoginClick }) => {
    const { isLoggedIn, isStaff, currentUser, logout } = useAuth();
    const { cartCount, unread, setChatOpen } = useShop();
    const [menuOpen, setMenuOpen] = useState(false);
    const navigate = useNavigate();
    const close = () => setMenuOpen(false);

    const signOut = async () => {
        close();
        setChatOpen(false);
        await logout();
        navigate('/');
    };

    return (
        <header className="site-header">
            <div className="container-xl">
                <div className="header-main">
                    <Link to="/" onClick={close}><img src={logo} alt="RBOTICS Innovations" className="brand-logo" /></Link>
                    <div className="header-search d-none d-lg-block"><HeaderSearch /></div>

                    <div className="header-actions">
                        {isLoggedIn ? (
                            <>
                                {isStaff ? (
                                    <Link to="/admin" className="header-action"><i className="fas fa-chart-line"></i><span>Dashboard</span></Link>
                                ) : (
                                    <>
                                        <button type="button" className="header-action" onClick={() => setChatOpen(true)} aria-label={`Messages, ${unread} unread`}>
                                            <i className="fas fa-bell"></i><span className="d-none d-sm-inline">Messages</span>
                                            {unread > 0 && <span className="count">{unread}</span>}
                                        </button>
                                        <Link to="/orders" className="header-action d-none d-sm-flex"><i className="fas fa-box"></i><span>Orders</span></Link>
                                    </>
                                )}
                                <div className="dropdown d-none d-lg-block">
                                    <button type="button" className="header-action" data-bs-toggle="dropdown" aria-expanded="false">
                                        <i className="fas fa-user-circle"></i>
                                        <span className="text-truncate" style={{ maxWidth: 90 }}>{currentUser?.name?.split(' ')[0] || 'Account'}</span>
                                    </button>
                                    <ul className="dropdown-menu dropdown-menu-end">
                                        <li className="px-3 py-1 small muted">{currentUser?.email || currentUser?.mobile}</li>
                                        <li><button type="button" className="dropdown-item" onClick={signOut}><i className="fas fa-sign-out-alt me-2"></i>Sign out</button></li>
                                    </ul>
                                </div>
                            </>
                        ) : (
                            <button type="button" className="header-action" onClick={onLoginClick}><i className="fas fa-user"></i><span>Sign in</span></button>
                        )}
                        {!isStaff && (
                            <Link to="/cart" className="header-action" onClick={close} aria-label={`Cart, ${cartCount} items`}>
                                <i className="fas fa-shopping-cart"></i><span className="d-none d-sm-inline">Cart</span>
                                {cartCount > 0 && <span className="count">{cartCount}</span>}
                            </Link>
                        )}
                        <button type="button" className="header-action d-lg-none" onClick={() => setMenuOpen(o => !o)} aria-expanded={menuOpen} aria-label="Menu">
                            <i className={`fas ${menuOpen ? 'fa-times' : 'fa-bars'}`}></i>
                        </button>
                    </div>
                </div>
                <div className="d-lg-none pb-2"><HeaderSearch onDone={close} /></div>

                {menuOpen && (
                    <nav className="mobile-menu d-lg-none" aria-label="Menu">
                        <Link to="/products" onClick={close}><i className="fas fa-store"></i>All products</Link>
                        {isLoggedIn && !isStaff && <Link to="/orders" onClick={close}><i className="fas fa-box"></i>My orders</Link>}
                        <Link to="/#services" onClick={close}><i className="fas fa-cogs"></i>Services</Link>
                        <Link to="/#about" onClick={close}><i className="fas fa-info-circle"></i>About us</Link>
                        <Link to="/#contact" onClick={close}><i className="fas fa-envelope"></i>Contact</Link>
                        {isLoggedIn && <button type="button" onClick={signOut}><i className="fas fa-sign-out-alt"></i>Sign out</button>}
                    </nav>
                )}
            </div>

            <nav className="header-nav d-none d-lg-block" aria-label="Main">
                <div className="container-xl">
                    <div className="dropdown">
                        <button type="button" data-bs-toggle="dropdown" aria-expanded="false"><i className="fas fa-bars me-2"></i>Shop by category</button>
                        <ul className="dropdown-menu">
                            {ALLOWED_CATEGORIES.map(c => (
                                <li key={c}><Link className="dropdown-item" to={`/products?category=${encodeURIComponent(c)}`}>{c}</Link></li>
                            ))}
                        </ul>
                    </div>
                    <NavLink to="/products">All products</NavLink>
                    <Link to="/#services">Services</Link>
                    <Link to="/#about">About us</Link>
                    <Link to="/#contact">Contact</Link>
                </div>
            </nav>
        </header>
    );
};

export default Header;
