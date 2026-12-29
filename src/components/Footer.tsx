import React from 'react';
import { Link } from 'react-router-dom';
import { ALLOWED_CATEGORIES } from '../data/productsData';

const Footer: React.FC = () => (
    <footer className="site-footer">
        <div className="container-xl">
            <div className="row g-4">
                <div className="col-lg-4">
                    <h2>RBOTICS Innovations</h2>
                    <p>Robotics components and engineering services from Vizianagaram, Andhra Pradesh.</p>
                    <a href="tel:+919951256658">+91 99512 56658</a><br />
                    <a href="mailto:santosh@rbotics.in">santosh@rbotics.in</a>
                </div>
                <div className="col-sm-7 col-lg-5">
                    <h2>Shop</h2>
                    {ALLOWED_CATEGORIES.slice(0, 6).map(c => <div key={c}><Link to={`/products?category=${encodeURIComponent(c)}`}>{c}</Link></div>)}
                </div>
                <div className="col-sm-5 col-lg-3">
                    <h2>Help</h2>
                    <div><Link to="/orders">Track your order</Link></div>
                    <div><Link to="/#contact">Contact us</Link></div>
                    <div><Link to="/#services">Services</Link></div>
                    <div><Link to="/#about">About us</Link></div>
                </div>
            </div>
            <hr style={{ borderColor: '#3b5660' }} />
            <p className="mb-0 small">&copy; {new Date().getFullYear()} Rbotics Innovations. All rights reserved.</p>
        </div>
    </footer>
);

export default Footer;
