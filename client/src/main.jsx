import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './index.css';
import Landing from './components/Landing.jsx';
import Viewer from './components/Viewer.jsx';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/r/:owner/:name" element={<Viewer />} />
    </Routes>
  </BrowserRouter>
);
