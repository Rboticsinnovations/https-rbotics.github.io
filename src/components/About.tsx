import React from 'react';

const REASONS = ['Custom tailored solutions', 'Cutting-edge technology', 'End-to-end manufacturing', 'Expert engineering support'];

const About: React.FC = () => (
    <section id="about" className="section alt">
        <div className="container-xl">
            <div className="row g-4 align-items-center">
                <div className="col-lg-7">
                    <h2 className="mb-3">About us</h2>
                    <p>
                        Rbotics Innovations started with a vision to revolutionize the robotics industry by making advanced technology accessible and adaptable. Our journey began with a small team of passionate engineers and has arrived at a leading hub for robotic solutions.
                    </p>
                    <p>
                        We specialize in creating custom robotic platforms that serve a wide range of industries, from underwater exploration to aerial surveillance. Our commitment to quality and innovation drives everything we do.
                    </p>
                    <p className="mb-0 fw-bold" style={{ color: 'var(--teal)' }}>"Innovating the deep &amp; sky" is not just our motto, it's our promise.</p>
                </div>
                <div className="col-lg-5">
                    <div className="panel" style={{ background: 'var(--bg)' }}>
                        <h3 className="h5 mb-3">Why choose us?</h3>
                        <ul className="list-unstyled mb-0 d-grid gap-2">
                            {REASONS.map(r => <li key={r}><i className="fas fa-check-circle me-2" style={{ color: 'var(--green)' }} aria-hidden="true"></i>{r}</li>)}
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    </section>
);

export default About;
