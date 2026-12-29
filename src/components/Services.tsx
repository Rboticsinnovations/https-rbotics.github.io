import React from 'react';
import { SERVICES } from '../data/servicesData';

const Services: React.FC = () => (
    <section id="services" className="section">
        <div className="container-xl">
            <h2>Our services</h2>
            {/* Visible summary of every service: this text is what search engines match against */}
            <p className="muted mt-2 mb-4" style={{ maxWidth: 760 }}>
                RBOTICS Innovations in Vizianagaram, Andhra Pradesh offers <strong>3D printing services</strong>,{' '}
                <strong>CNC machining &amp; custom fabrication</strong>, <strong>custom carbon fiber products</strong>,{' '}
                <strong>PCB designing</strong>, <strong>design assistance</strong> and{' '}
                <strong>custom Li-ion battery packs</strong> for robotics, drones and engineering projects.
            </p>
            <div className="row g-3">
                {SERVICES.map(s => (
                    <div className="col-md-6 col-lg-4" key={s.id} id={s.id}>
                        <div className="panel h-100 d-flex gap-3">
                            <span className="icon-box"><i className={`fas ${s.icon}`} aria-hidden="true"></i></span>
                            <div>
                                <h3 className="h6 mb-1">{s.name}</h3>
                                <p className="mb-0 small muted">{s.summary}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    </section>
);

export default Services;
