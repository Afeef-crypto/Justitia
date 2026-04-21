import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0A0A0B] text-white flex flex-col items-center justify-center p-6 overflow-hidden">
      {/* Background Pulse Effect */}
      <div className="absolute inset-0 z-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#00D1FF]/5 rounded-full blur-[120px] animate-pulse"></div>
      </div>

      <div className="relative z-10 text-center max-w-4xl">
        <h1 className="text-6xl md:text-8xl font-bold tracking-tight mb-4 text-[#00D1FF] drop-shadow-[0_0_15px_rgba(0,209,255,0.3)]">
          FairLens
        </h1>
        <p className="text-xl md:text-2xl text-gray-400 mb-8 font-light">
          Pre-Design Bias Prevention & Fairness Arbitration System
        </p>
        
        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-8 mb-12 shadow-2xl">
          <p className="text-lg text-gray-300 leading-relaxed italic">
            "Why does bias exist in datasets? Because it was baked into decisions before the data was ever collected."
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-6 justify-center">
          <Link 
            href="/audit"
            className="px-8 py-4 bg-[#00D1FF] text-black font-bold rounded-full hover:bg-[#00D1FF]/80 transition-all hover:scale-105 shadow-[0_0_20px_rgba(0,209,255,0.4)]"
          >
            Start Bias Audit
          </Link>
          <Link 
            href="/docs"
            className="px-8 py-4 bg-white/5 border border-white/20 text-white font-bold rounded-full hover:bg-white/10 transition-all"
          >
            Read the Charter
          </Link>
        </div>

        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-8 text-left">
          <div className="p-6 bg-white/5 border border-white/10 rounded-xl">
            <h3 className="text-[#00D1FF] font-bold mb-2">Simulate Bias</h3>
            <p className="text-sm text-gray-400">Monte Carlo modeling of demographic outcomes before data collection.</p>
          </div>
          <div className="p-6 bg-white/5 border border-white/10 rounded-xl">
            <h3 className="text-[#00D1FF] font-bold mb-2">Multi-Agent Arbitration</h3>
            <p className="text-sm text-gray-400">Regulator, Scientist, and Community agents clash to find hidden risks.</p>
          </div>
          <div className="p-6 bg-white/5 border border-white/10 rounded-xl">
            <h3 className="text-[#00D1FF] font-bold mb-2">CI/CD Gatekeeper</h3>
            <p className="text-sm text-gray-400">Automated dataset design blocking via GitHub Actions.</p>
          </div>
        </div>
      </div>

      <footer className="absolute bottom-8 text-gray-500 text-sm">
        Google Solutions Challenge 2026 · CloveCI · MJCET, Hyderabad
      </footer>
    </main>
  );
}
