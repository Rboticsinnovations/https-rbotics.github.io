import React from 'react';
import { Link } from 'react-router-dom';
import heroBg from '../assets/backgroung-img.jpeg';

const Hero: React.FC = () => (
    <section id="home" className="hero" style={{ backgroundImage: `linear-gradient(90deg, rgba(9,28,35,.92) 0%, rgba(9,28,35,.72) 45%, rgba(9,28,35,.12) 100%), url(${heroBg})` }}>
        <div className="container-xl">
            <div className="hero-inner">
                <h1>Explore more. Build smarter. Move anywhere.</h1>
                <p>Battery packs, drone parts, sensors and boards, plus 3D printing, machining and PCB design from our workshop in Vizianagaram.</p>
                <div className="d-flex flex-wrap gap-2">
                    <Link to="/products" className="btn btn-buy btn-lg">Shop products</Link>
                    <Link to="/#services" className="btn btn-outline-light btn-lg">See our services</Link>
                </div>
            </div>
        </div>
    </section>
);

export default Hero;
