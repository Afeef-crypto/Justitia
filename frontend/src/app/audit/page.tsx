'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const questions = [
  { id: 'use_case', label: 'What is the objective of this AI system?', placeholder: 'e.g. Predict patient readmission risk' },
  { id: 'domain', label: 'Which domain does this fall under?', placeholder: 'e.g. Healthcare, Hiring, Finance' },
  { id: 'target_population', label: 'Who is the target population?', placeholder: 'e.g. Adult patients in urban India' },
  { id: 'sampling_plan', label: 'Describe your data collection/sampling plan.', placeholder: 'e.g. Random sample from 5 city hospitals' },
  { id: 'ground_truth', label: 'How is "ground truth" defined?', placeholder: 'e.g. Re-admission within 30 days' },
];

export default function AuditPage() {
  const [step, setStep] = useState(0);
  const [formData, setFormData] = useState({
    use_case: '',
    domain: '',
    target_population: '',
    sampling_plan: '',
    ground_truth: '',
  });
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleNext = () => {
    if (step < questions.length - 1) {
      setStep(step + 1);
    } else {
      handleSubmit();
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      // For demo, we just simulate a delay and redirect
      // In real app, we POST to backend
      setTimeout(() => {
        router.push('/results');
      }, 2000);
    } catch (error) {
      console.error(error);
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0A0A0B] text-white p-6 flex flex-col items-center">
      <div className="w-full max-w-2xl mt-20">
        <div className="flex justify-between mb-8">
          {questions.map((_, i) => (
            <div 
              key={i} 
              className={`h-1 flex-1 mx-1 rounded-full transition-all ${i <= step ? 'bg-[#00D1FF]' : 'bg-white/10'}`}
            ></div>
          ))}
        </div>

        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-10 shadow-2xl">
          <h2 className="text-sm uppercase tracking-widest text-[#00D1FF] mb-2">Step {step + 1} of {questions.length}</h2>
          <label className="text-2xl font-semibold mb-6 block">
            {questions[step].label}
          </label>
          
          <textarea
            className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:border-[#00D1FF] transition-all h-32 resize-none"
            placeholder={questions[step].placeholder}
            value={formData[questions[step].id as keyof typeof formData]}
            onChange={(e) => setFormData({ ...formData, [questions[step].id]: e.target.value })}
          />

          <div className="flex justify-between mt-10">
            <button 
              onClick={() => setStep(Math.max(0, step - 1))}
              disabled={step === 0}
              className="px-6 py-2 rounded-full border border-white/10 text-gray-400 hover:bg-white/5 disabled:opacity-0 transition-all"
            >
              Back
            </button>
            <button 
              onClick={handleNext}
              className="px-8 py-2 bg-[#00D1FF] text-black font-bold rounded-full hover:bg-[#00D1FF]/80 transition-all"
            >
              {loading ? 'Processing...' : step === questions.length - 1 ? 'Generate Charter' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
