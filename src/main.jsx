import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'

class AppErrorBoundary extends React.Component {
  state = { hasError: false, errorMessage: '' }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || 'An unexpected application error occurred.' }
  }

  componentDidCatch(error, info) {
    console.error('The application failed to render.', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#060B19] px-4 text-center text-slate-100">
          <section className="max-w-md rounded-2xl border border-slate-700 bg-slate-900/90 p-8 shadow-2xl shadow-black/50 backdrop-blur-xl">
            <h1 className="text-2xl font-bold text-white">Ibis Mobility & Fleet Services could not load</h1>
            <p className="mt-3 text-slate-300">Something went wrong while opening the application. Reload the page to try again.</p>
            {this.state.errorMessage && (
              <pre role="alert" className="mt-4 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-rose-400/30 bg-rose-950/40 p-3 text-left text-sm text-rose-200">
                {this.state.errorMessage}
              </pre>
            )}
            <button className="mt-6 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 py-3 font-bold tracking-wide text-slate-950 shadow-lg shadow-amber-500/25" onClick={() => window.location.reload()}>
              Reload application
            </button>
          </section>
        </main>
      )
    }

    return this.props.children
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AppErrorBoundary>
  </React.StrictMode>
)
