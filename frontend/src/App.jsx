import { useState } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import ParticleBackground from './components/ParticleBackground';

function App() {
  const [activeModal, setActiveModal] = useState(null);

  return (
    <Router>
      <div className={`min-h-screen flex flex-col bg-surface-50 text-text-900 relative selection:bg-primary/20 selection:text-primary-dark ${activeModal ? 'overflow-hidden' : ''}`}>
        <ParticleBackground />

        <div className="relative z-10 flex flex-col min-h-screen">
          <Navbar isModalOpen={!!activeModal} />
          <main className="flex-1 w-full relative">
            <Routes>
              <Route path="/" element={<Home isModalOpen={!!activeModal} />} />
              <Route path="/dashboard" element={<Dashboard isModalOpen={!!activeModal} />} />
            </Routes>
          </main>
          <Footer activeModal={activeModal} setActiveModal={setActiveModal} />
        </div>
      </div>
    </Router>
  );
}

export default App;
