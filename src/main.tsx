import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// MediaPipe/TFLite WASM routes benign C++ glog INFO messages (e.g. XNNPACK CPU delegate)
// through Emscripten stderr -> console.error. Downgrade strictly matching INFO lines to console.info
// so real runtime errors remain visible while informational logs aren't reported as failures.
const originalConsoleError = console.error.bind(console);
console.error = (...args: unknown[]) => {
  const first = typeof args[0] === 'string' ? args[0] : '';
  if (
    /^INFO:\s*Created TensorFlow Lite/i.test(first) ||
    /^WARNING:\s*All log messages before absl::InitializeLog/i.test(first)
  ) {
    console.info(...args);
    return;
  }
  originalConsoleError(...args);
};

createRoot(document.getElementById('root')!).render(<App />);
